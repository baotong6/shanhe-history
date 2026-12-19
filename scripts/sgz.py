#!/usr/bin/env python3
"""《三国志》编辑台：接续、分段阅读、本机查询与校验。"""
import argparse
from collections import defaultdict
from importlib import import_module
import json
from pathlib import Path
import sqlite3
import subprocess
import sys

audit = import_module('audit-sgz')
ROOT, DATA = audit.ROOT, audit.DATA
# Disposable, ignored by Git. All indexed material is public project data.
CACHE = ROOT / '.sgz-query.sqlite'
INPUTS = [
    'events/three-kingdoms', 'people/three-kingdoms', 'places/three-kingdoms',
    'relationships/three-kingdoms', 'sources/three-kingdoms', 'sgz/events',
    'sgz/profiles', 'gazetteer/review', 'gazetteer/administrative', 'gazetteer/mentions',
]


def build_index(db):
    # Use the audit ledger's identities and event associations, including legacy records.
    facts, _, _ = audit.read_catalog()
    names = defaultdict(set)
    for row in audit.load('people/three-kingdoms') + audit.load('sgz/profiles'):
        key = row.get('personId', row['id'])
        db.execute('INSERT OR REPLACE INTO entity VALUES(?,?,?,?)', ('person', key, row['name'],
                   row.get('sectionId', '旧人物档案')))
        names['person', key].update(filter(None, [key, row['id'], row['name'],
                                                   row.get('courtesyName'), *row.get('aliases', [])]))
    review = audit.load('gazetteer/review')
    sites = (audit.load('places/three-kingdoms') + review['places']
             + audit.load('gazetteer/administrative')['places'])
    for row in sites:
        db.execute('INSERT OR REPLACE INTO entity VALUES(?,?,?,?)', ('place', row['id'],
                   row.get('name') or row['ancientName'], row.get('kind') or row.get('region') or '历史地点'))
        names['place', row['id']].update(filter(None, [row['id'], row.get('name'), row.get('ancientName'),
                                                        row.get('originalName'), *row.get('aliases', [])]))
    for row in audit.load('gazetteer/mentions'):
        key = row['placeId'] or row['id']
        db.execute('INSERT OR IGNORE INTO entity VALUES(?,?,?,?)', ('place', key, row['name'], '语料提及线索'))
        names['place', key].update([row['name'], *row['forms']])
    db.executemany('INSERT INTO alias VALUES(?,?,?)',
                   ((kind, key, name) for (kind, key), values in names.items() for name in values))
    library = audit.load('sources/three-kingdoms')
    works = {r['id']: r['title'] for r in library['works']}
    docs = {r['id']: f"{r['id']} {works[r['workId']]} {r['label']}" for r in library['documents']}
    for fid, fact in facts.items():
        event = fact['event']
        db.execute('INSERT INTO fact VALUES(?,?,?,?,?)', (fid, event['id'], event['title'],
                   event['time']['startYear'], event['time']['endYear']))
        fields = {k: set() for k in ('person', 'place', 'source')}
        for key in fact['actors']:
            fields['person'].update(names['person', key] or [key])
        for key in fact['sites']:
            fields['place'].update(names['place', key] or [key])
        for w in fact['witnesses']:
            fields['person'].update(p['name'] for p in w['participants'])
            fields['place'].update(p['name'] for p in w['locations'])
            c = w['citation']
            addr = c.get('annotationId', c['paragraphId'])
            layer = '裴注 ' + c['citedWork'] if c.get('annotationId') else '陈寿正文'
            fields['source'].add(f"三国志 卷{c['volume']} {c['sectionId']} {addr} {layer} {c['quote']}")
        for record in [event, *event.get('accounts', [])]:
            for c in record.get('citations', []):
                fields['source'].add(f"{docs[c['sourceId']]} {c['locator']}")
        db.executemany('INSERT INTO term VALUES(?,?,?)',
                       ((fid, field, value) for field, values in fields.items() for value in values))


def signature():
    paths = [DATA / (key + '.json') for key in INPUTS] + [Path(__file__), Path(audit.__file__)]
    return json.dumps([(s.st_size, s.st_mtime_ns) for s in (path.stat() for path in paths)])


def ensure_index(db):
    # Readers see either the old complete index or the new one. A failed refresh rolls back.
    db.execute('BEGIN IMMEDIATE')
    db.execute('CREATE TABLE IF NOT EXISTS stamp (value TEXT)')
    version = signature()
    if db.execute('SELECT value FROM stamp').fetchone() != (version,):
        for table in ('fact', 'term', 'entity', 'alias'):
            db.execute(f'DROP TABLE IF EXISTS {table}')
        db.execute('CREATE TABLE fact (fid TEXT PRIMARY KEY, id TEXT, title TEXT, start INTEGER, end INTEGER)')
        db.execute('CREATE TABLE term (fid TEXT, field TEXT, value TEXT, PRIMARY KEY(fid,field,value))')
        db.execute('CREATE TABLE entity (kind TEXT, id TEXT, name TEXT, context TEXT, PRIMARY KEY(kind,id))')
        db.execute('CREATE TABLE alias (kind TEXT, id TEXT, name TEXT, PRIMARY KEY(kind,id,name))')
        build_index(db)
        if signature() != version:
            raise ValueError('索引来源在读取期间发生变动，请重试查询')
        db.execute('DELETE FROM stamp')
        db.execute('INSERT INTO stamp VALUES(?)', (version,))
    db.commit()


def find(args):
    where, params = [], []
    if args.text:
        where.append('(instr(title,?) OR fid=? OR id=?)')
        params.extend([args.text, args.text, args.text])
    if args.year is not None:
        if args.year == 0:
            raise ValueError('公元纪年无 0 年')
        where.append('start<=? AND end>=?')
        params.extend([args.year, args.year])
    for field in ('person', 'place', 'source'):
        value = getattr(args, field)
        if value:
            # Stable IDs match exactly, so person-1 cannot also select person-10.
            exact_id = field != 'source' and value.isascii()
            match = 'value=?' if exact_id else 'instr(value,?)'
            where.append(f'EXISTS (SELECT 1 FROM term t WHERE t.fid=f.fid AND field=? AND {match})')
            params.extend([field, value])
    if not where or args.limit < 1 or args.offset < 0:
        raise ValueError('find 至少需要一个筛选条件，limit 应为正数，offset 应非负')
    with sqlite3.connect(CACHE, timeout=30) as db:
        ensure_index(db)
        query = ' FROM fact f WHERE ' + ' AND '.join(where)
        total = db.execute('SELECT count(*)' + query, params).fetchone()[0]
        print(f'命中 {total} 条 · 跳过 {args.offset} · 最多显示 {args.limit} 条')
        for fid, key, title, start, end in db.execute(
                'SELECT fid,id,title,start,end' + query + ' ORDER BY start IS NULL,start,fid LIMIT ? OFFSET ?',
                [*params, args.limit, args.offset]):
            year = '未系年' if start is None else str(start) if start == end else f'{start}–{end}'
            print(f'{fid}\t{key}\t{title}\t{year}')
            row = db.execute("SELECT value FROM term WHERE fid=? AND field='source' AND instr(value,?) "
                             "ORDER BY value LIMIT 1", (fid, args.source or '')).fetchone()
            if row:
                print('  ' + row[0])


def entities(args):
    if not args.name or args.limit < 1 or args.offset < 0:
        raise ValueError('名称不能为空，limit 应为正数，offset 应非负')
    kind = 'person' if args.cmd == 'people' else 'place'
    with sqlite3.connect(CACHE, timeout=30) as db:
        ensure_index(db)
        query = (' FROM entity e WHERE kind=? AND (instr(e.id,?) OR EXISTS '
                 '(SELECT 1 FROM alias a WHERE a.kind=e.kind AND a.id=e.id AND instr(a.name,?)))')
        params = [kind, args.name, args.name]
        total = db.execute('SELECT count(*)' + query, params).fetchone()[0]
        print(f'命中 {total} 项 · 跳过 {args.offset} · 最多显示 {args.limit} 项')
        for row in db.execute('SELECT id,name,context' + query + ' ORDER BY name!=?,name,id LIMIT ? OFFSET ?',
                              [*params, args.name, args.limit, args.offset]):
            print('\t'.join(row))


def read(args):
    if not 1 <= args.volume <= 65:
        raise ValueError('卷号须在 1–65 之间')
    volume = audit.load(f'sgz/corpus/{args.volume:02}')
    last = args.end if args.end is not None else args.start
    if not 1 <= args.start <= last <= len(volume['paragraphs']):
        raise ValueError(f"本卷段号为 1–{len(volume['paragraphs'])}")
    print(f"卷{args.volume} {volume['title']} · 修订 {volume['source']['revision']}")
    for p in volume['paragraphs'][args.start-1:last]:
        print(f"{p['id']} 正文\n{p['body'] or '（空正文）'}")
        for n in p['notes']:
            print(f"{n['id']} 裴注\n{n['text']}")


def run_check(script, *flags):
    executable = sys.executable if script.endswith('.py') else 'node'
    command = [executable, 'scripts/' + script, *flags]
    result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True)
    if result.returncode:
        details = result.stdout.strip()
        if script.endswith('.js') and details:
            try:
                report = json.loads(details)
                details = '\n'.join(str(error) for field in ('problems','candidates','issues','duplicateCandidates')
                                    for error in report.get(field, [])) or details
            except ValueError:
                pass
        raise ValueError('\n'.join(filter(None, [' '.join(command), details, result.stderr.strip()])))


def check(write):
    run_check('validate-data.js')
    run_check('build-sgz-events.py', *([] if write else ['--check']))
    run_check('validate-sgz.js', '--write' if write else '--check')
    if write:
        run_check('audit-sgz.py')
    run_check('audit-sgz.py', '--check')
    run_check('publish-atlas.js', *([] if write else ['--check']))
    print('通过：数据格式、ID、引用、关联、生成数据及精读台账。')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='cmd', required=True)
    commands.add_parser('next', help='显示接续段注与本卷剩余任务')
    reading = commands.add_parser('read', help='按闭区间读取整段正文与全部裴注')
    reading.add_argument('volume', type=int)
    reading.add_argument('start', type=int)
    reading.add_argument('end', type=int, nargs='?')
    search = commands.add_parser('find', help='交叉检索史事，支持稳定编号、人物别名及出处')
    search.add_argument('text', nargs='?', help='标题关键词、完整 F 编号或稳定事件 ID')
    for field in ('person', 'place', 'source'):
        search.add_argument('--' + field)
    search.add_argument('--year', type=int)
    search.add_argument('--limit', type=int, default=10)
    search.add_argument('--offset', type=int, default=0)
    for name, help_text in [('people', '人物名、字、别名或 ID'), ('places', '古地名、别名或 ID')]:
        entity = commands.add_parser(name, help=help_text)
        entity.add_argument('name')
        entity.add_argument('--limit', type=int, default=10)
        entity.add_argument('--offset', type=int, default=0)
    validate = commands.add_parser('check', help='校验源数据、派生表与台账；默认只读')
    validate.add_argument('--write', action='store_true', help='由编辑底稿重建派生数据并更新进度')
    args = parser.parse_args()
    if args.cmd == 'find':
        find(args)
    elif args.cmd in ('people', 'places'):
        entities(args)
    elif args.cmd == 'read':
        read(args)
    elif args.cmd == 'check':
        check(args.write)
    else:
        print(json.dumps(audit.load('sgz/audit/resume')['next'], ensure_ascii=False))


if __name__ == '__main__':
    try:
        main()
    except (OSError, ValueError, sqlite3.Error) as error:
        sys.exit(str(error))
