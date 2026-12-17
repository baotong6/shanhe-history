#!/usr/bin/env python3
"""Build a reproducible editorial ledger from the published historical corpus."""
import argparse
import csv
import hashlib
import io
import json
import sqlite3
import sys
from tempfile import NamedTemporaryFile
import unicodedata
from collections import Counter, defaultdict
from itertools import combinations
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
AUDIT = DATA / 'sgz/audit'
DEFAULT_DB = Path.home() / '.shanhe-place-index.sqlite'


def load(name):
    return json.loads((DATA / (name + '.json')).read_text(encoding='utf-8'))


def number(event_id):
    # Independent of corpus order, editing, batch size and concurrent allocations.
    return 'F-' + hashlib.sha256(event_id.encode()).hexdigest()[:12].upper()


def normalize(value):
    return unicodedata.normalize('NFKC', value).strip().lower()


def table(header, rows):
    stream = io.StringIO()
    writer = csv.writer(stream, delimiter='\t', lineterminator='\n')
    writer.writerow(header)
    writer.writerows(rows)
    return stream.getvalue()


def editorial(name):
    with (AUDIT / name).open(encoding='utf-8', newline='') as stream:
        return list(csv.DictReader(stream, delimiter='\t'))


def read_catalog():
    compiled = load('sgz/events')
    facts = {}
    cited = defaultdict(set)
    locations = defaultdict(lambda: defaultdict(set))
    actors = defaultdict(set)
    sites = defaultdict(set)
    quotes = defaultdict(set)
    for role in load('relationships/three-kingdoms')['participations']:
        if role['context'] == 'historical':
            actors[role['subjectId']].add(role['personId'])
    for link in load('gazetteer/review')['eventLinks']:
        sites[link['eventId']].add(link['placeId'])
    for event in load('events/three-kingdoms') + compiled['events']:
        key = event['id']
        fid = number(key)
        if fid in facts:
            raise ValueError(f'重复编号 {fid} {key}')
        witnesses = compiled['existingEvidence'].get(key, [])
        if 'citation' in event:
            witnesses = [event, *event.get('supportingEvidence', [])]
        refs = set()
        if event['placeId']:
            sites[key].add(event['placeId'])
        for witness in witnesses:
            citation = witness['citation']
            ref = citation.get('annotationId', citation['paragraphId'])
            refs.add(ref)
            cited[ref].add(fid)
            quotes[key].add(citation['quote'])
            for person in witness['participants']:
                if person['personId']:
                    actors[key].add(person['personId'])
            for place in witness['locations']:
                sites[key].add(place.get('placeId') or place['name'])
                t = witness['time']
                locations[ref][place['name']].add((t['startYear'], t['endYear']))
        facts[fid] = dict(event=event, witnesses=witnesses, refs=refs, actors=actors[key], sites=sites[key], quotes=quotes[key])
    return facts, cited, locations


def duplicate_pairs(facts):
    # Inverted indexes bound comparisons to pairs sharing a concrete clue.
    buckets = defaultdict(list)
    for fid, fact in facts.items():
        buckets['title', normalize(fact['event']['title'])].append(fid)
        for field in ('actors', 'sites', 'quotes'):
            for value in fact[field]:
                buckets[field, value].append(fid)
    pairs = set()
    for ids in buckets.values():
        pairs.update(combinations(sorted(ids), 2))
    for a, b in sorted(pairs):
        left, right = facts[a], facts[b]
        x, y = left['event'], right['event']
        years = [e['time']['startYear'] for e in (x, y)]
        ends = [e['time']['endYear'] for e in (x, y)]
        overlap = None not in years + ends and max(years) <= min(ends)
        people = left['actors'] & right['actors']
        shared_sites = left['sites'] & right['sites']
        common_quotes = left['quotes'] & right['quotes']
        reasons = []
        if normalize(x['title']) == normalize(y['title']):
            reasons.append('同题')
        if any(len(q) >= 5 for q in common_quotes):
            reasons.append('相同原文短语')
        if people and shared_sites and (overlap or None in years and x['category'] == y['category']):
            reasons.extend(['时间相交' if overlap else '年代未详且同类',
                            '人物=' + ','.join(sorted(people)), '地点=' + ','.join(sorted(shared_sites))])
        if reasons:
            yield a, b, x['title'], y['title'], '；'.join(reasons)


def read_units():
    prior = {item['sectionId']: item['status'] for item in load('sgz/section-review')}
    units = {}
    for volume in load('sgz/manifest')['volumes']:
        doc = load(f"sgz/corpus/{volume['number']:02}")
        sections = {s['id']: s['title'] for s in doc['sections']}
        for p in doc['paragraphs']:
            segments = [(p['id'], '正文', p['body'])]
            segments.extend((n['id'], '裴注', n['text']) for n in p['notes'])
            for ref, layer, content in segments:
                units[ref] = (str(doc['source']['revision']), sections[p['sectionId']], layer, content, prior.get(p['sectionId'], '') if layer == '正文' else '')
    return units


def forms_index(locations):
    forms = defaultdict(set)
    for item in load('gazetteer/mentions'):
        name = item['name']
        forms[name].update([name, *item['forms']])
        for ref in item['bodyRefs'] + item['annotationRefs']:
            locations[ref].setdefault(name, set())  # Some mentions have no dated witness.
    return forms


def check_places(ref, db, locations, forms, kind=None, limit=10, offset=0):
    # Private results go to the terminal only. Do not copy records into the atlas.
    uri = db.resolve().as_uri() + '?mode=ro'
    with sqlite3.connect(uri, uri=True) as con:
        for name, periods in sorted(locations[ref].items()):
            aliases = sorted({normalize(v) for v in forms.get(name, {name})})
            query = ('SELECT DISTINCT p.record_key,p.name,p.feature_type,p.start_year,p.end_year,'
                     'p.coordinate_status FROM aliases a JOIN places p USING(record_key) WHERE a.alias IN ('
                     + ','.join('?' for _ in aliases) + ')')
            for start, end in sorted(periods or {(None, None)}, key=str):
                dated = start is not None and end is not None
                sql = query + (' AND p.start_year<=? AND p.end_year>=?' if dated else '')
                params = aliases + ([end, start] if dated else [])
                if kind:
                    sql += ' AND p.feature_type=?'
                    params.append(kind)
                total = con.execute('SELECT COUNT(*) FROM (' + sql + ')', params).fetchone()[0]
                rows = con.execute(sql + ' ORDER BY p.start_year,p.record_key LIMIT ? OFFSET ?',
                                   [*params, limit, offset]).fetchall()
                print(json.dumps(dict(地名=name, 取年=[start, end], 候选数=total, 起始=offset, 候选=rows), ensure_ascii=False))
    if not locations[ref]:
        print('尚无已索引地名，须对照本段原文检查。')


def review_rows(units, cited, locations):
    decisions = {}
    for row in editorial('reviews.tsv'):
        ref = row['段注ID']
        if ref not in units or ref in decisions or not row['依据'].strip():
            raise ValueError(f'无效或重复精读记录 {ref}')
        revision, _, _, content, _ = units[ref]
        if (row['修订'] != revision or not content or row['精读'] not in ('待精读', '精读中', '已精读')
                or row['地名核查'] not in ('待核', '核查中', '已核', '无地名')):
            raise ValueError(f'精读状态或版本无效 {ref}')
        decisions[ref] = row
    if (set(cited) | set(locations)) - units.keys():
        raise ValueError('段注索引含失效地址')
    for ref, (revision, section, layer, content, previous) in units.items():
        row = decisions.get(ref, {})
        default = '待精读' if content else '空正文'
        yield (ref, revision, section, layer, row.get('精读', default),
               row.get('地名核查', '待核' if content else '不适用'), row.get('依据', ''),
               ' '.join(sorted(cited[ref])), '、'.join(sorted(locations[ref])), previous, content)


def resume_status(checklist):
    # Volumes 1–3 predate the segment-level workflow; preserve their distinct status.
    first_volume = 4
    pending = defaultdict(list)
    for address, _, _, _, state, *_ in checklist:
        if state not in ('已精读', '空正文'):
            pending[int(address[5:7])].append(address)
    reviewed = {item['personId'] for item in load('sgz/section-review')}
    missing = defaultdict(list)
    for profile in load('sgz/profiles'):
        if profile['personId'] not in reviewed:
            missing[profile['volume']].append(profile['name'])
    done = []
    next_task = None
    for volume in load('sgz/manifest')['volumes']:
        n = volume['number']
        if n < first_volume:
            continue
        if not pending[n] and not missing[n]:
            done.append(n)
        elif next_task is None:
            next_task = dict(volume=n, title=volume['title'], revision=volume['source']['revision'],
                             nextSegment=next(iter(pending[n]), None), pendingSegments=len(pending[n]),
                             pendingProfiles=missing[n])
    return dict(earlierBodyReview=[1, 2, 3], segmentReviewComplete=done, next=next_task)


def build(check):
    facts, cited, locations = read_catalog()
    forms_index(locations)
    units = read_units()
    decisions = {}
    for row in editorial('pairs.tsv'):
        pair = tuple(sorted([row['编号甲'], row['编号乙']]))
        if (pair in decisions or pair[0] == pair[1] or not set(pair) <= facts.keys()
                or row['结论'] not in ('各自保留','拟合并','存异待考') or not row['依据'].strip()):
            raise ValueError(f'查重结论无效 {pair}')
        decisions[pair] = row
    pairs = {r[:2]:r for r in duplicate_pairs(facts)}
    for a, b in decisions.keys() - pairs.keys():
        pairs[a,b] = (a,b,facts[a]['event']['title'],facts[b]['event']['title'],'人工登记')
    ledger = []
    for fid, f in sorted(facts.items()):
        e = f['event']
        ledger.append((fid, e['id'], e['title'], e['time']['startYear'], e['time']['endYear'], ' '.join(sorted(f['refs']))))
    checklist = list(review_rows(units, cited, locations))
    files = {
        'resume.json': json.dumps(resume_status(checklist), ensure_ascii=False, indent=2) + '\n',
        'reading-progress.json': json.dumps({row[0]: {
            'revision': row[1], 'reading': row[4], 'geography': row[5], 'note': row[6]
        } for row in checklist if row[6]}, ensure_ascii=False, indent=2) + '\n',
        'facts.tsv': table(['史事编号','事件ID','标题','起年','止年','段注ID'], ledger),
        'checklist.tsv': table(['段注ID','修订','篇名','原文层','精读','地名核查','依据','史事编号','地名线索','既有篇级登记','原文'], checklist),
        'duplicates.tsv': table(['编号甲','编号乙','标题甲','标题乙','触发依据','结论','复核依据'],
            [(*r, decisions.get(k, {}).get('结论','待判'), decisions.get(k, {}).get('依据','')) for k,r in sorted(pairs.items())]),
    }
    for name, value in files.items():
        path = AUDIT / name
        if check:
            if not path.exists() or path.read_bytes() != value.encode():
                sys.exit(f'{name} 需运行 python3 scripts/audit-sgz.py 更新')
        else:
            with NamedTemporaryFile(dir=AUDIT, delete=False) as tmp:
                tmp.write(value.encode())
            temp = Path(tmp.name)
            temp.chmod(0o644)
            temp.replace(path)
    print(f'{len(facts)} 条史事，{len(units)} 个段注地址，{len(pairs)} 对查重线索。')
    print(dict(Counter(row[4] for row in checklist)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--check', action='store_true')
    mode.add_argument('--places', metavar='段注ID')
    parser.add_argument('--name', help='单查一个古地名')
    parser.add_argument('--year', type=int, help='单查地名时采用的有据年份')
    parser.add_argument('--db', type=Path, default=DEFAULT_DB)
    parser.add_argument('--type', help='限定 CHGIS 实体类型，如县或侯国')
    parser.add_argument('--limit', type=int, default=10, help='每个地名和年代区间的返回上限')
    parser.add_argument('--offset', type=int, default=0)
    args = parser.parse_args()
    if args.year == 0 or args.year is not None and not args.name:
        parser.error('--year 需配合 --name，纪年跳过零年')
    if args.limit < 1 or args.offset < 0 or args.check and args.name:
        parser.error('分页参数或 --check 与地名查询的组合无效')
    if args.places or args.name:
        if args.places:
            import re
            match = re.fullmatch(r'sgz-v(\d{2})-p\d{4}(?:-n\d{2})?', args.places)
            if not match or not (DATA / f'sgz/corpus/{match[1]}.json').is_file():
                parser.error('未知段注地址')
            paragraphs = load(f'sgz/corpus/{match[1]}')['paragraphs']
            if not any(args.places in (p['id'], *(n['id'] for n in p['notes'])) for p in paragraphs):
                parser.error('未知段注地址')
        if args.name:
            locations = {args.places: {args.name: {(args.year, args.year)}}}
            forms = {args.name: {args.name}}
            for row in load('gazetteer/mentions'):
                names = {row['name'], *row['forms']}
                if args.name in names:
                    forms[args.name].update(names)
        else:
            _, _, locations = read_catalog()
            forms = forms_index(locations)
        try:
            check_places(args.places, args.db, locations, forms, args.type, args.limit, args.offset)
        except sqlite3.Error as error:
            parser.exit(1, f'地名私库 {args.db}: {error}\n')
    else:
        build(args.check)


if __name__ == '__main__':
    main()
