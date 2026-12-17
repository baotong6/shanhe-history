#!/usr/bin/env python3
"""Compile reviewed reading entries against the pinned body text."""
from collections import defaultdict
import json
from pathlib import Path
import re
import sys

PROJECT = Path(__file__).resolve().parents[1]
DATA = PROJECT/'data'
SGZ = DATA/'sgz'


def load(path):
    return json.loads(path.read_text(encoding='utf-8'))


def chinese_digit(number):
    if number < 11:
        return '元二三四五六七八九十'[number-1]
    a,b = divmod(number,10)
    units = '一二三四五六七八九'
    return (units[a-1] if a>1 else '') + '十' + (units[b-1] if b else '')


def time_value(value, eras):
    if value.startswith(('U:','S:')):
        return {'precision':'unknown' if value[0]=='U' else 'sequence',
                'startYear':None,'endYear':None,'original':value[2:]}
    if value.startswith(('R:', 'I:')):
        years, _, original = value[2:].partition('/')
        first,last = map(int,years.split('-'))
        if first>last:
            raise ValueError('Reversed date range')
        return {**({'inferredWindow':True} if value.startswith('I:') else {}),'precision':'range','startYear':first,'endYear':last,'original':original or years}
    if value.startswith('A:'):
        y,label = value[2:].split('/',1)
        return {'precision':'approximate','startYear':int(y),'endYear':int(y),'original':label}
    state,name,num,*detail = value.split('/')
    era = eras[state,name]
    ordinal = int(num)
    year = era['startYear'] + ordinal - 1
    if ordinal < 1 or year > era['endYear']:
        raise ValueError(f'Era year out of bounds: {value}')
    detail = detail[0] if detail else ''
    month = re.search(r'[闰閏]?(?:十[一二]?|[正二三四五六七八九])月',detail)
    day = re.search(r'(?:[甲乙丙丁戊己庚辛壬癸][子丑寅卯辰巳午未申酉戌亥]|初[一二三四五六七八九十])',detail)
    return {
        'precision':'day' if day else 'month' if month else 'exact',
        'startYear':year,'endYear':year,'polityId':state,'era':name,'eraYear':ordinal,
        'original':name+chinese_digit(ordinal)+'年'+detail,
        **({'month':month[0]} if month else {}),
        **({'day':day[0]} if day else {})
    }


def main():
    people = defaultdict(set)
    for person in load(DATA/'people'/'three-kingdoms.json'):
        people[person['name']].add(person['id'])
    for profile in load(SGZ/'profiles.json'):
        people[profile['name']].add(profile['personId'])
    places = {p['id']:p for p in load(DATA/'places'/'three-kingdoms.json')}
    legacy_events = {e['id'] for e in load(DATA/'events'/'three-kingdoms.json')}
    eras = {(era['polityId'],era['name']):era for era in load(SGZ/'eras.json')}
    volumes = {}
    extracted = {}
    links = defaultdict(list)
    errors = []

    for line_number,line in enumerate((SGZ/'reading.psv').read_text(encoding='utf-8').splitlines(),1):
        if not line.strip() or line.startswith('#'):
            continue
        try:
            ref,key,category,title,date,person_roles,location_roles,quote,summary,*flags = line.split('|')
            if flags and flags != ['史料存异']:
                raise ValueError('Unknown evidence flag')
            address, sep, cited_work = ref.partition("@")
            parts = list(map(int,address.split(".")))
            if len(parts) not in (2,3) or any(n < 1 for n in parts):
                raise ValueError(f"Invalid source address {ref}")
            volume,paragraph = parts[:2]
            if (len(parts) == 3) != bool(sep and cited_work.strip()):
                raise ValueError("Annotation requires an explicit cited work")
            if volume not in volumes:
                volumes[volume] = load(SGZ/'corpus'/f'{volume:02}.json')
            index = volumes[volume]
            para = index['paragraphs'][paragraph-1]
            note = para['notes'][parts[2]-1] if len(parts) == 3 else None
            if not quote or quote not in (note['text'] if note else para['body']):
                raise ValueError(f'Quote not in {para["id"]}: {quote}')
            time = time_value(date,eras)
            participants = []
            for value in person_roles.split(';'):
                name,role = value.split('@')
                ids = people[name]
                if len(ids)>1:
                    raise ValueError(f'Ambiguous name {name}')
                participants.append({'name':name,'personId':next(iter(ids),None),'role':role.rstrip('!'),
                                     'presence':'attested' if role.endswith('!') else 'unspecified'})
            locations = []
            for value in filter(None,location_roles.split(';')):
                kind,name,*ids = value.split('@')
                place_id = ids[0] if ids else None
                place = places[place_id] if place_id else None
                locations.append({'name':name,'role':kind,'placeId':place_id,
                                  'precision':'historical-region' if place and place['anchor'] else 'unknown'})
            witness = {'volume':volume,'paragraphId':para['id'],'sectionId':para['sectionId'],
                       'layer':'annotation' if note else 'body','quote':quote}
            if note:
                witness.update(annotationId=note['id'], citedWork=cited_work.strip())
            core = {'time':time,'participants':participants,'locations':locations,'citation':witness,'summary':summary}
            if flags:
                core['variantAccount'] = True
            if key.startswith('='):
                prior = key[1:]
                if prior not in legacy_events and prior not in extracted:
                    raise ValueError(f'Unknown existing event {prior}')
                links[prior].append(core)
            else:
                event_id = 'sgz-'+key
                if event_id in extracted:
                    raise ValueError(f'Repeated event ID {event_id}')
                mapped = [p for p in locations if p['role']=='现场' and p['precision']!='unknown']
                sites = [p for p in locations if p['role']=='现场']
                if not sites:
                    sites = [p for p in locations if p['role']=='到达']
                    mapped = [p for p in sites if p['precision']!='unknown']
                # The described act may be an appointment, policy, or passage through several places.
                place_id = mapped[0]['placeId'] if len(mapped)==len(sites)==1 else None
                extracted[event_id] = {'id':event_id,'category':category,'title':title,
                              'placeId':place_id,'sourceOrder':volume*1000000 + paragraph*100 + line_number,
                              'reviewStatus':'原文定位，待专题复核',**core}
        except (ValueError,KeyError,IndexError) as e:
            errors.append(f'Line {line_number} {line.split("|")[:2]}: {e}')
    if errors:
        sys.exit('\n'.join(errors))
    for event_id in extracted.keys() & links.keys():
        extra = links.pop(event_id)
        record = extracted[event_id]
        record['supportingEvidence'] = extra
        if record['time']['startYear'] is None:
            dated = [item['time'] for item in extra if item['time']['startYear'] is not None]
            if dated and all(value == dated[0] for value in dated):
                record['primaryTime'] = record['time']
                record['time'] = dated[0]
    output = json.dumps({'events':list(extracted.values()),'existingEvidence':links},ensure_ascii=False,indent=2)+'\n'
    if sys.argv[1:] == ['--check']:
        if output.encode() != (SGZ/'events.json').read_bytes():
            sys.exit('events.json 与 reading.psv 不一致，请运行 python3 scripts/sgz.py check --write')
    elif not sys.argv[1:]:
        from tempfile import NamedTemporaryFile
        with NamedTemporaryFile(dir=SGZ, delete=False) as temp:
            temp.write(output.encode())
        path = Path(temp.name)
        path.chmod(0o644)
        path.replace(SGZ/'events.json')
    else:
        sys.exit('用法：build-sgz-events.py [--check]')
    print(f'{len(extracted)} new events; {len(links)} existing events enriched; '
          f'{sum(len(items) for items in links.values())} existing source links')

if __name__ == '__main__':
    main()
