#!/usr/bin/env python3
"""Read-only Three Kingdoms geography audit. Findings are review leads, not edits."""
import argparse
import collections
import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def audit(root, volumes, person):
    def load(path):
        return json.loads((root / path).read_text(encoding='utf-8'))
    base = 'data/atlas/three-kingdoms/'
    events = {e['id']: e for e in load(base + 'index-events.json')}
    people = {p['id']: p for p in load(base + 'index-people.json')}
    places = {p['id']: p for p in load(base + 'index-places.json')}
    ctx = load(base + 'context.json')
    links = {e: {p for p, _ in rows} for e, rows in ctx['links']}
    reverse = {p: {e for e, _ in rows} for p, rows in ctx['associations']}
    dated = set(ctx['dated'])
    evidence = collections.defaultdict(list)
    for path in sorted((root / base).glob('events-*.json')):
        for eid, detail in json.loads(path.read_text(encoding='utf-8')).items():
            evidence[eid].extend(detail.get('originalEvidence', []))
    findings = []
    selected = {}
    def add(kind, eid=None, place=None, detail=None, refs=(), vs=(), ids=()):
        if eid:
            vs, ids = selected[eid]
        if volumes and not set(vs).intersection(volumes):
            return
        if person and not set(ids).intersection(person):
            return
        findings.append(dict(kind=kind, eventId=eid, place=place, detail=detail,
                             volumes=sorted(set(vs)), personIds=sorted(set(ids)), refs=sorted(set(refs))))
    def valid(pid):
        a = places.get(pid, {}).get('anchor')
        return isinstance(a, dict) and all(type(a.get(k)) in (int, float) and math.isfinite(a[k]) and abs(a[k]) <= bound for k, bound in [('lat',90),('lon',180)])
    covered = collections.defaultdict(set)
    for eid, e in events.items():
        if e.get('kind') != 'historical':
            continue
        ev = evidence[eid]
        vs = {x.get('citation', {}).get('volume') for x in ev} - {None}
        ids = set(e.get('personIds', []))
        if volumes and not vs.intersection(volumes) or person and not ids.intersection(person):
            continue
        selected[eid] = (vs, ids)
        refs = {x.get('citation', {}).get('annotationId') or x.get('citation', {}).get('paragraphId') for x in ev} - {None}
        primary = e.get('placeId')
        associated = links.get(eid, set()) | ({primary} if primary else set())
        visible = {p for p in associated if valid(p)}
        if not primary:
            add('no_primary_place', eid, detail='主地点为空；不一定需要现场坐标', refs=refs)
        if ids and not visible:
            add('no_person_map_point', eid, refs=refs)
        if eid not in dated:
            add('outside_dated_index', eid, detail='年代索引之外；全生涯地图仍应包含有坐标的关联地点', refs=refs)
        if not all(type(e.get('time', {}).get(k)) is int for k in ('startYear','endYear')):
            add('unknown_year', eid, refs=refs)
        for p in sorted(associated):
            if p not in places:
                add('missing_place_id', eid, p, refs=refs)
            elif not valid(p):
                add('missing_coordinate', eid, p, refs=refs)
            if eid not in reverse.get(p, set()):
                add('missing_reverse_link', eid, p, refs=refs)
        for x in ev:
            c = x.get('citation', {})
            ref = c.get('annotationId') or c.get('paragraphId')
            for loc in x.get('locations', []):
                name, pid = loc.get('name'), loc.get('placeId')
                if ref and name:
                    covered[ref].add(name)
                if not pid:
                    add('unresolved_location', eid, name, loc.get('role'), [ref] if ref else [])
                elif pid not in associated:
                    add('evidence_not_in_map_index', eid, pid, name, [ref] if ref else [])
    for p, eids in reverse.items():
        for eid in sorted(eids.intersection(selected)):
            if p not in links.get(eid, set()) and p != events[eid].get('placeId'):
                add('reverse_only_link', eid, p)
    names = collections.defaultdict(set)
    for p, row in places.items():
        if row.get('ancientName'):
            names[row['ancientName']].add(p)
    used = {p for eid in selected for p in links.get(eid,set()) | ({events[eid]['placeId']} if events[eid].get('placeId') else set())}
    for name, ids in sorted(names.items()):
        if len(ids)>1 and ids.intersection(used):
            findings.append(dict(kind='same_name_review', eventId=None, place=name, detail=sorted(ids), volumes=[], personIds=[], refs=[]))
    # Existing corpus-derived gazetteer candidates, not a fresh NLP extraction.
    ref_events = collections.defaultdict(set)
    for eid in selected:
        for x in evidence[eid]:
            c=x.get('citation',{}); ref=c.get('annotationId') or c.get('paragraphId')
            if ref: ref_events[ref].add(eid)
    for m in load('data/gazetteer/mentions.json'):
        forms = {m['name'], *m.get('forms',[])}
        for ref in m.get('bodyRefs',[]) + m.get('annotationRefs',[]):
            match=re.match(r'sgz-v(\d+)-',ref)
            if not match: continue
            v=int(match.group(1))
            if volumes and v not in volumes: continue
            ids={p for eid in ref_events[ref] for p in selected[eid][1]}
            if not forms.intersection(covered[ref]):
                add('source_mention_review', place=m['name'], detail='原文地名索引候选，未见同段史事地点；可能无需录入', refs=[ref], vs=[v], ids=ids)
    by_volume=collections.defaultdict(collections.Counter)
    by_person=collections.defaultdict(collections.Counter)
    for f in findings:
        for v in f['volumes']: by_volume[v][f['kind']]+=1
        for p in f['personIds']: by_person[p][f['kind']]+=1
    return dict(events_checked=len(selected), summary=dict(collections.Counter(f['kind'] for f in findings)), by_volume=dict(by_volume), by_person={p:{'name':people.get(p,{}).get('name',p),'counts':dict(c)} for p,c in by_person.items()}, findings=findings)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root',type=Path,default=ROOT)
    parser.add_argument('--volumes',nargs='+',type=int,default=[])
    parser.add_argument('--person',help='人物姓名或 ID（精确匹配）')
    parser.add_argument('--out',type=Path,help='完整 JSON 报告路径')
    args=parser.parse_args()
    ids=set()
    if args.person:
        rows=json.loads((args.root/'data/atlas/three-kingdoms/index-people.json').read_text(encoding='utf-8'))
        ids={p['id'] for p in rows if args.person in [p['id'],p['name'],*p.get('aliases',[])]}
        if not ids: parser.error('人物未找到')
    report=audit(args.root,set(args.volumes),ids)
    print('史事检查数:',report['events_checked'])
    for k,v in sorted(report['summary'].items()): print(f'{k}: {v}')
    if args.out:
        args.out.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        print('报告:',args.out)


if __name__=='__main__':
    main()
