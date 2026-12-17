#!/usr/bin/env python3
"""Extract corpus mentions and audit historical place matches using a private local index."""
import argparse
from collections import Counter, defaultdict
import hashlib
import json
from math import asin, cos, radians, sin, sqrt
from pathlib import Path
import re
import shutil
import sqlite3
from struct import unpack_from
from subprocess import run
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
GAZ = DATA / 'gazetteer'
ADMIN = {'县', '縣', '郡', '州', '国', '國', '侯国', '侯國', '公国', '公國', '王国', '王國', '道', '军', '軍', '府', '邑'}
GEOGRAPHIC = re.compile(r'(?:至於|至于|屯於|屯于|軍於|軍于|居於|居于|在於|在于|在|於|于|至|屯|駐|治|過|自|由|出|入|據|攻|守|圍|徙|封|逕|渡)(?P<name>[\u3400-\u9fff]{1,3}?[縣郡州國山河水江關津渡湖澤島谷嶺口陂城聚亭鄉])(?=[、，。；]|人也|人，|太守|刺史|相[，。]|令[，。])')
NON_NAME = re.compile(r'[於于者之數千萬一二三四五六七八九屬攻擊入出屯遷為爲取奪諸]|^(?:軍|兵|賊|魏武|太祖|將軍|今|其|此|故|是|從|保|還|沒|東有|西有|北有|南有|不(?!(?:彌|耐|韋)))')
LEAD = re.compile(r'(?:在|於|于|至|出|入|自|由|屯|軍|军|駐|驻|次|據|据|過|过|守|攻|圍|围|治|徙|領|领|牧|封|走|還|还|逕|径|渡|居|會|会|鎮|鎮守|赴|拒|擊|击|討|讨|臨|临|據守|属|屬)$')
TAIL = re.compile(r'^(?:人[也，。]|太守|刺史|都尉|令[，。；]|相[，。；]|之戰|之战|城[，。；]|侯[，。；]|界|境)')
STOP = set('天下 中國 中原 中國 南方 北方 四海 海內 關中 關外 諸郡 郡國 郡县 本郡 故縣 其縣 山河 下城 州郡 縣城 大國 小國 都城 鄉里 河口 王國 下國 上國 都國 太守 中國人 郡縣 本國 此國 古國 二郡 三郡 數郡 諸州 京師 將軍 海外 海中'.split())
SPECIAL = {
    '沛國': ['沛国'], '衞國': ['卫国', '衛國'], '發干': ['发干', '發幹', '發干縣', '發幹縣'],
    '兖州': ['兗州'], '譙': ['谯县', '譙縣'], '黎陽': ['黎阳县', '黎陽縣'],
}


def load(path):
    return json.loads(path.read_text(encoding='utf-8'))


def dump(path, data):
    temp = path.with_suffix('.tmp')
    temp.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n', encoding='utf-8')
    temp.replace(path)


def dbf_rows(path):
    with ZipFile(path) as archive:
        with archive.open(next(name for name in archive.namelist() if name.lower().endswith('.dbf'))) as dbf:
            header = dbf.read(32)
            count, head, size = unpack_from('<IHH', header, 4)
            fields = dbf.read(head - 32)
            columns = [(fields[i:i + 11].split(b'\0')[0].decode(), fields[i + 16])
                       for i in range(0, len(fields) - 1, 32)]
            for _ in range(count):
                record = dbf.read(size)
                if not record or record[:1] == b'*':
                    continue
                values = {}
                offset = 1
                for name, width in columns:
                    values[name] = record[offset:offset + width].decode('utf-8').strip()
                    offset += width
                yield values


def convert(values, direction, executable):
    values = list(dict.fromkeys(values))
    if not values:
        return {}
    output = run([executable, '-x', direction], input='\n'.join(values), encoding='utf-8',
                 capture_output=True, check=True).stdout.splitlines()
    return dict(zip(values, output, strict=True))


def build_local(connection, layers):
    def coordinate(value):
        return float(value) if re.fullmatch(r'-?\d+(?:\.\d+)?', value) else None

    with connection:
        connection.executescript('''
          DROP TABLE IF EXISTS gaz;
          CREATE TABLE gaz (
            id TEXT, layer TEXT, name TEXT, traditional TEXT, kind TEXT,
            first INTEGER, last INTEGER, lat REAL, lon REAL, modern TEXT, changes TEXT
          );
          CREATE INDEX gaz_names ON gaz (name, first, last);
          CREATE INDEX gaz_traditional ON gaz (traditional, first, last);
        ''')
        for layer, path in layers:
            connection.executemany('INSERT INTO gaz VALUES (?,?,?,?,?,?,?,?,?,?,?)', (
                (row['SYS_ID'], layer, row['NAME_CH'], row['NAME_FT'], row['TYPE_CH'],
                 int(row['BEG_YR']), int(row['END_YR']), coordinate(row['Y_COOR']), coordinate(row['X_COOR']),
                 row['PRES_LOC'], ' / '.join(filter(None, (row['BEG_CHG_TY'], row['END_CHG_TY']))))
                for row in dbf_rows(path) if row['BEG_YR'] and row['END_YR']
            ))


def place_forms(name, kind):
    yield name
    if kind in ADMIN and len(name) > len(kind) and name.endswith(kind) and kind not in {'郡', '州', '国', '國'}:
        yield name[:-len(kind)]


def overlaps(row, first, last):
    return row['first'] <= last and row['last'] >= first


def reference_distance(row, anchor):
    first, second = radians(row['lat']), radians(anchor['lat'])
    longitude = radians(row['lon'] - anchor['lon'])
    distance = sin((first - second) / 2) ** 2 + cos(first) * cos(second) * sin(longitude / 2) ** 2
    return 12742 * asin(sqrt(distance))


def match_case(case, variants, parent_links):
    names = {case['name'], *case.get('aliases', [])}
    # Aliases and temporal parent links are documented in the public review file.
    year, end = case['year'], case.get('end', case['year'])
    candidates = list({(row['layer'], row['id'], row['first']): row
                       for name in names for row in variants.get(name, [])}.values())
    timed = [row for row in candidates if overlaps(row, year, end)]
    typed = [row for row in timed if row['kind'] in case['types'] and row['layer'] == case['layer']]
    context = set(case.get('context', []))
    supported = []
    for row in typed:
        if row['first'] > year or row['last'] < end:
            continue
        place = row['name']
        links = [link for link in parent_links if link['place'] == place and
                 link['first'] <= year <= end <= link['last'] and link['parent'] in context]
        modern = case.get('modernContains')
        anchor = case.get('regionalReference')
        nearby = anchor and row['lat'] is not None and row['lon'] is not None and reference_distance(row, anchor) <= 40
        if (links or nearby) and (not modern or modern in row['modern']):
            supported.append(row)
    # Partial date overlaps are retained as alternatives alongside a full interval.
    status = 'matched' if len(supported) == 1 and (len(typed) == 1 or case.get('modernContains') or case.get('regionalReference')) else 'candidate' if timed else 'unresolved'
    return {'name':case['name'],'year':year,**({'end':end} if end != year else {}),
            **({'eventId':case['eventId']} if 'eventId' in case else {}),
            'status':status,'namesakes':len(candidates),
            'validAtYear':len(timed),'typed':len(typed),'supported':len(supported),
            'results':[dict(row) for row in (supported or typed or timed)]}


def extract(rows, legacy, editorial, executable):
    dictionary = set(editorial['lexicon'])
    for place in legacy:
        dictionary.update([place['ancientName'], *place['aliases']])
    manual = {row['name']: row['aliases'] for row in editorial['places']}
    for name, aliases in manual.items():
        dictionary.update([name, *aliases])
    dictionary.update(form for row in rows if overlaps(row, -350, 500)
                      for form in place_forms(row['traditional'] or row['name'], {
                          '县':'縣','侯国':'侯國','公国':'公國','王国':'王國',
                      }.get(row['kind'], row['kind'])))
    traditional = convert(dictionary, 'Hans-Hant', executable)
    forms = {x for x in set(traditional) | set(traditional.values())
             if len(x) >= 2 and re.fullmatch(r'[\u3400-\u9fff]+', x) and x not in STOP}
    matcher = re.compile('|'.join(map(re.escape, sorted(forms, key=lambda v: (-len(v), v)))))
    explicit = set(traditional.values()) & set(editorial['lexicon'])
    explicit.update(form for name, aliases in manual.items() for form in [name, *aliases])
    explicit.update(form for name, aliases in SPECIAL.items() for form in [name, *aliases])
    mentions = defaultdict(dict)
    seed_forms = set(convert(editorial['lexicon'], 'Hans-Hant', executable).values())
    for file in sorted((DATA / 'sgz/corpus').glob('[0-9][0-9].json')):
        for paragraph in load(file)['paragraphs']:
            passages = [(paragraph['id'], paragraph['body']), *((note['id'], note['text']) for note in paragraph['notes'])]
            for ref, value in passages:
                for hit in matcher.finditer(value):
                    term = hit.group()
                    before, after = value[max(0, hit.start() - 7):hit.start()], value[hit.end():hit.end() + 8]
                    # Reject a short match inside a longer administrative name.
                    if after[:1] in ('郡', '州', '國', '国', '縣', '县') and term[-1] not in '郡州國国縣县':
                        continue
                    if term in explicit or term in seed_forms or term[-1] in '縣郡州國' or LEAD.search(before) or TAIL.search(after):
                        mentions[term].setdefault(ref, []).append(hit.start())
                for hit in GEOGRAPHIC.finditer(value):
                    term = hit.group('name')
                    if len(term) < 2 or term in STOP or NON_NAME.search(term):
                        continue
                    pos = hit.start('name')
                    offsets = mentions[term].setdefault(ref, [])
                    if pos not in offsets:
                        offsets.append(pos)
    simple = convert(mentions, 'Hant-Hans', executable)
    alias_to_name = {}
    for term, aliases in {**SPECIAL, **manual}.items():
        for value in [term, *aliases]:
            alias_to_name[value] = term
    alias_simple = {**alias_to_name, **{n: alias_to_name[v] for v, n in convert(alias_to_name, 'Hant-Hans', executable).items()}}
    grouped = {}
    simple_forms = set(simple.values())
    for term, passages in sorted(mentions.items()):
        simple_name = simple[term]
        if simple_name.endswith('县') and simple_name[:-1] in simple_forms:
            simple_name = simple_name[:-1]
        name = alias_to_name.get(term) or alias_simple.get(simple_name) or simple_name
        if name in STOP:
            continue
        current = grouped.setdefault(name, {'name':name, 'forms':set(), 'body':{}, 'annotation':{}})
        current['forms'].update([term, simple[term]])
        for ref, offsets in passages.items():
            layer = 'annotation' if '-n' in ref else 'body'
            current[layer].setdefault(ref, set()).update((term, offset) for offset in offsets)
    return grouped


def public_index(grouped, editorial, legacy):
    reviewed = {item['name']:item['id'] for item in editorial['places']}
    reviewed.update({place['ancientName']:place['id'] for place in legacy})
    entries = []
    for name, item in sorted(grouped.items()):
        refs = {layer: sorted(item[layer]) for layer in ('body','annotation')}
        entries.append({'id':'sgz-name-' + hashlib.sha256(name.encode()).hexdigest()[:14],
                        'name':name,'forms':sorted(item['forms'] - {name}),'placeId':reviewed.get(name),
                        'bodyCount':len(refs['body']),'annotationCount':len(refs['annotation']),
                        'bodyRefs':refs['body'],'annotationRefs':refs['annotation']})
    return entries


def event_cases(legacy):
    # The baseline supplied named county evidence and separately authored regional
    # anchors. Limit automated promotion to those reviewed historical county sites.
    legacy_places = {place['id']: place for place in legacy if place['anchor'] and place.get('countyTimeReviewed')}
    cases = []
    for event in load(DATA / 'events/three-kingdoms.json'):
        place = legacy_places.get(event['placeId'])
        if not place or not event['citations'] or event['geography']['precision'] not in {'regional','approximate','exact'}:
            continue
        name = place['ancientName']
        cases.append({'name':name,'aliases':[name + '县', *place['aliases']],
                      'layer':'county','types':['县'], 'year':event['time']['startYear'],
                      'end':event['time']['endYear'], 'regionalReference':place['anchor'],'eventId':event['id']})
    return cases


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--county', type=Path)
    parser.add_argument('--prefecture', type=Path)
    parser.add_argument('--research-dir', type=Path)
    parser.add_argument('--uconv', default=shutil.which('uconv') or '/opt/homebrew/opt/icu4c/bin/uconv')
    parser.add_argument('--write-public', action='store_true', help='Write only names and references independently attested in corpus')
    args = parser.parse_args()
    if args.research_dir is None or ROOT in (args.research_dir.resolve(), *args.research_dir.resolve().parents):
        parser.error('--research-dir must be outside the repository')
    args.research_dir.mkdir(parents=True, exist_ok=True)
    editorial = load(GAZ / 'review.json')
    legacy = load(DATA / 'places/three-kingdoms.json')
    database = args.research_dir / 'gazetteer.sqlite'
    if not database.exists() and not args.county:
        for candidate in sorted(args.research_dir.glob('*.sqlite')):
            with sqlite3.connect(candidate.resolve().as_uri() + '?mode=ro', uri=True) as db:
                if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='gaz'").fetchone():
                    database = candidate
                    break
        else:
            parser.error('No existing gazetteer index. Supply both input layers to build it.')
    with sqlite3.connect(database) as connection:
        connection.row_factory = sqlite3.Row
        if args.county or args.prefecture:
            if not args.county or not args.prefecture:
                parser.error('--county and --prefecture must be provided together')
            build_local(connection, [('county', args.county), ('prefecture', args.prefecture)])
        rows = connection.execute('SELECT * FROM gaz').fetchall()
        variants = defaultdict(list)
        traditional_to_simple = convert([row['traditional'] for row in rows if row['traditional']], 'Hant-Hans', args.uconv)
        for row in rows:
            names = {row['name'], row['traditional'], traditional_to_simple.get(row['traditional'], row['name'])}
            for name in {form for name in names for form in place_forms(name, row['kind']) if form}:
                variants[name].append(row)
        grouped = extract(rows, legacy, editorial, args.uconv)
        entries = public_index(grouped, editorial, legacy)
        samples = [match_case(case, variants, editorial['parents']) for case in editorial['cases']]
        automated = [match_case(case, variants, editorial['parents']) for case in event_cases(legacy)]
        # Unqualified terms remain candidates even if only one database item intersects the study period.
        dispositions = {}
        for item in entries:
            options = {row['id']:dict(row) for name in [item['name'], *item['forms']]
                       for row in variants.get(name, []) if overlaps(row, 150, 290)}
            dispositions[item['name']] = {'status':'candidate' if options else 'unresolved', 'options':list(options.values())}
        for case in [*samples, *automated]:
            row = dispositions.get(case['name'])
            if row and (case['status'] == 'matched' or row['status'] != 'matched' and case['status'] == 'candidate'):
                row['status'] = case['status']
        rates = Counter(row['status'] for row in dispositions.values())
        totals = {'volumes':65,'databaseRows':len(rows),'names':len(entries),
                  **{name:rates[name] for name in ('matched','candidate','unresolved')},
                  'matchRate':round(rates['matched'] / len(entries) * 100, 2)}
        dump(args.research_dir / 'diagnostics.json', {'totals':totals,'cases':samples,'eventChecks':automated,'dispositions':dispositions})
        if args.write_public:
            for item in entries:
                item['matchStatus'] = dispositions[item['name']]['status']
            dump(GAZ / 'mentions.json', entries)
            summary = [{key:value for key,value in case.items() if key != 'results'} for case in samples]
            queue = [{'id':item['id'],'name':item['name'],'status':item['matchStatus']}
                     for item in entries if item['matchStatus'] != 'matched']
            dump(GAZ / 'pending.json', queue)
            dump(GAZ / 'coverage.json', {'totals':totals,'cases':summary,'automatedEventChecks':dict(Counter(
                case['status'] for case in automated))})
        print(json.dumps(totals, ensure_ascii=False))


if __name__ == '__main__':
    main()
