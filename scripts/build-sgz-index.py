#!/usr/bin/env python3
"""Build profiles and provisional mention queues from curated section assignments."""
import argparse
from collections import Counter, defaultdict
import json
from pathlib import Path
import re
import shutil
import subprocess

PROJECT = Path(__file__).resolve().parents[1]


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def save(path, value):
    temp = path.with_suffix('.tmp')
    temp.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    temp.replace(path)


def normalized_lines(values, executable):
    # U+2028 remains inside individual records; newline remains the line delimiter.
    buffer = '\n'.join(value.replace('\n','\u2028') for value in values)
    simplified = subprocess.run([executable,'-x','Traditional-Simplified'],input=buffer,
                                 capture_output=True,text=True,check=True).stdout.split('\n')
    if len(simplified) != len(values):
        raise ValueError('Unexpected ICU normalization output')
    return simplified


def matched_fields(text, name, heading):
    stem = name
    if heading and heading != name:
        stem = name + '|' + heading.replace(' ','')
    # A narrow opener grammar avoids treating ancestors or offices as modern hometown facts.
    pattern = r'^(?:' + re.escape(name) + r'|' + re.escape(heading.replace(' ','')) + r')'
    prefix = re.match(pattern, text.replace(' ','')) if heading else re.match('^'+re.escape(stem),text)
    suffix = text.replace(' ','')[prefix.end():] if prefix else ''
    style = re.search(r'^(?:[,，][^。；，]{1,14})?[,，]?字([\u3400-\u9fff]{1,4})[，。；]',suffix)
    native = re.match(r'^(?:[,，]?字[\u3400-\u9fff]{1,4}[，])?[，]?([\u3400-\u9fff]{2,17})人(?:也)?[，。；]',suffix)
    if native and any(term in native[1] for term in ('子也','不知','時稱','时称','慕','举','詐','自云')):
        native = None
    return (style[1] if style else None, native[1] if native else None)


def build(project, executable):
    root = project/'data'/'sgz'
    roster = read(root/'roster.json')
    volumes = read(root/'manifest.json')['volumes']
    legacy = read(project/'data'/'people'/'three-kingdoms.json')
    all_units = []
    chronology = {}
    sections = {}
    headings = {}
    for entry in volumes:
        volume = read(root/'corpus'/f"{entry['number']:02}.json")
        chronology[entry['number']] = volume
        for section in volume['sections']:
            headings[section['id']] = section['title']
        for para in volume['paragraphs']:
            if para['body']:
                all_units.append((para['id'],para['body'],'body'))
                sections.setdefault(para['sectionId'],[]).append(para)
            for note in para['notes']:
                all_units.append((note['id'],note['text'],'annotation'))
    units = normalized_lines([unit[1] for unit in all_units],executable)
    simplified = {unit[0]:text for unit,text in zip(all_units,units)}
    name_index = defaultdict(set)
    profiles = []
    by_legacy = {r['legacyId']:r for r in roster if 'legacyId' in r}

    overrides = {
        '曹操':('孟德','沛國譙'),
        '曹丕':('子桓',None),
        '曹叡':('元仲',None),
        '曹芳':('蘭卿',None),
        '曹髦':('彥士',None),
        '曹奐':('景明',None),
        '劉備':('玄德','涿郡涿縣'),
        '刘备':('玄德','涿郡涿縣'),
        '刘禅':('公嗣',None),
        '孙资':(None,'太原'),
    }
    for row in roster:
        bodies = sections.get(row['sectionId'],[])
        if row.get('opening'):
            bodies = [para for para in bodies if row['opening'] in para['body']]
        if not bodies:
            raise ValueError(f"Missing body paragraph for {row['id']}")
        opener = bodies[0]
        ident = row.get('legacyId') or row['id']
        style,native = matched_fields(simplified[opener['id']],row['name'],row['name'])
        style,native = overrides.get(row['name'],(style,native))
        # Shared or non-eponymous heading names stay linked to the subsection only.
        explicit = (style,native) if len([r for r in roster if r['sectionId']==row['sectionId']]) == 1 or row['name']=='孙资' else (None,None)
        section_title = headings[row['sectionId']]
        profiles.append({**row,'personId':ident,'sectionTitle':section_title,'openingParagraphId':opener['id'],
                         'courtesyName':explicit[0],'nativePlace':explicit[1],
                         'personalNameRecorded':row['volume'] not in (5,50) and row['name'] not in ('甘皇后','穆皇后','敬哀皇后','张皇后')})
        name_index[row['name']].add(ident)
    for row in legacy:
        names = [row['name'], *row['aliases']]
        for name in names:
            name_index[name].add(row['id'])

    # Category candidates from recognizable strings. They are not used to merge identities.
    names = [name for name,owners in name_index.items() if 2 <= len(name) <= 5 and name not in ('先主','后主')]
    pattern = re.compile('|'.join(re.escape(name) for name in sorted(names,key=lambda n:(-len(n),n))))
    mentioned = {'body':defaultdict(set),'annotation':defaultdict(set)}
    name_signatures = {'body':defaultdict(set),'annotation':defaultdict(set)}
    surnames = '赵钱孙李周吴郑王冯陈褚卫蒋沈韩杨朱秦尤许何吕张孔曹严华金魏陶姜谢邹喻苏潘葛奚范彭郎鲁韦昌俞任袁柳史唐费薛雷贺倪汤滕殷罗毕郝邬安常乐于傅皮齐伍余顾孟黄萧尹姚邵汪祁毛狄米贝戴宋庞纪董杜阮蓝闵席季麻强贾路江童颜郭梅盛林刁钟徐邱骆高夏蔡田樊胡霍虞万车卢莫房裘胡解应宗丁宣贲邓单洪包诸左石崔吉龚程裴陆陆邢'
    signature = re.compile(r'(?:^|[。；，])((?:诸葛|司马|公孙|夏侯|太史|钟离|毌丘|仲长|高堂|濮阳|[' + surnames +
                           r'])[\u3400-\u9fff]{1,2})字[\u3400-\u9fff]{1,4}[，。]')
    for (ref,_,layer),text in zip(all_units,units):
        for token in pattern.findall(text):
            for person_id in name_index[token]:
                mentioned[layer][person_id].add(ref)
        for match in signature.finditer(text):
            if match[1] not in name_index:
                name_signatures[layer][match[1]].add(ref)
    primary_ids = {p['personId'] for p in profiles if p['category'] != '附传'}
    own_bios = {p['personId'] for p in profiles}
    body_queue = [{'label':name,'references':sorted(refs),'status':'正文候选，待消歧'}
                  for name,refs in sorted(name_signatures['body'].items())]
    note_queue = [{'label':name,'references':sorted(refs),'status':'注中候选，待核正文与同名'}
                  for name,refs in sorted(name_signatures['annotation'].items()) if name not in name_signatures['body']]
    for uid,refs in sorted(mentioned['body'].items()):
        if uid not in own_bios:
            body_queue.append({'personId':uid,'references':sorted(refs),'status':'正文同名线索，待核定'})
    for uid,refs in sorted(mentioned['annotation'].items()):
        if uid not in own_bios and uid not in mentioned['body']:
            note_queue.append({'personId':uid,'references':sorted(refs),'status':'注中同名线索，待核定'})
    audit = []
    for row in legacy:
        uid = row['id']
        record = by_legacy.get(uid)
        audit.append({'personId':uid,'name':row['name'],
                     'status':'传主或附传已核定' if record else '保留旧档案，正文或注中线索待核',
                     **({'biographyId':record['id']} if record else {
                         'bodyCandidates':sorted(mentioned['body'].get(uid,[])),
                         'annotationCandidates':sorted(mentioned['annotation'].get(uid,[]))
                     })})
    save(root/'profiles.json',profiles)
    save(root/'mention-queue.json',{'body':body_queue,'annotationOnlyCandidates':note_queue})
    save(root/'legacy-reconciliation.json',audit)
    print(f'{len(primary_ids)} primary profiles; {len(profiles)} all biographies; {len(by_legacy)} reconciled; '
          f'{len(body_queue)} body candidates, {len(note_queue)} annotation-only candidates')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--uconv',default=shutil.which('uconv') or '/opt/homebrew/opt/icu4c/bin/uconv',
                        help='ICU uconv executable for names and mention lookups')
    parser.add_argument('--project',type=Path,default=PROJECT)
    args = parser.parse_args()
    build(args.project,args.uconv)
