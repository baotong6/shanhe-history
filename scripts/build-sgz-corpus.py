#!/usr/bin/env python3
"""Extract the pinned Wikisource edition into paragraph-addressable JSON.

Install beautifulsoup4 in a Python environment. Input cache files use 01.html
through 65.html. --fetch fills missing editions; default mode is offline.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
import re
import time
from urllib.parse import quote, urlparse, parse_qs
from urllib.request import Request, urlopen

from bs4 import BeautifulSoup, Comment, NavigableString

PROJECT = Path(__file__).resolve().parents[1]
WEB = 'https://zh.wikisource.org'
TITLES = (
    '武帝紀 文帝紀 明帝紀 三少帝紀 后妃傳 董二袁劉傳 呂布張邈臧洪傳 二公孫陶四張傳 諸夏侯曹傳 荀彧荀攸賈詡傳 '
    '袁張涼國田王邴管傳 崔毛徐何邢鮑司馬傳 鍾繇華歆王朗傳 程郭董劉蔣劉傳 劉司馬梁張溫賈傳 任蘇杜鄭倉傳 張樂于張徐傳 '
    '二李臧文呂許典二龐閻傳 任城陳蕭王傳 武文世王公傳 王衛二劉傅傳 桓二陳徐衛盧傳 和常楊杜趙裴傳 韓崔高孫王傳 '
    '辛毗楊阜高堂隆傳 滿田牽郭傳 徐胡二王傳 王毌丘諸葛鄧鍾傳 方技傳 烏丸鮮卑東夷傳 '
    '劉二牧傳 先主傳 後主傳 二主妃子傳 諸葛亮傳 關張馬黃趙傳 龐統法正傳 許麋孫簡伊秦傳 董劉馬陳董呂傳 '
    '劉彭廖李劉魏楊傳 霍王向張楊費傳 杜周杜許孟來尹李譙郤傳 黃李呂馬王張傳 蔣琬費禕姜維傳 鄧張宗楊傳 '
    '孫破虜討逆傳 吳主傳 三嗣主傳 劉繇太史慈士燮傳 妃嬪傳 宗室傳 張顧諸葛步傳 張嚴程闞薛傳 周瑜魯肅呂蒙傳 '
    '十二虎臣傳 朱治朱然呂範朱桓傳 虞陸張駱陸吾朱傳 陸遜傳 吳主五子傳 賀全呂周鍾離傳 潘濬陸凱傳 是儀胡綜傳 '
    '吳範劉惇趙達傳 諸葛滕二孫濮陽傳 王樓賀韋華傳'
).split()
SKIP = ('script, style, #headerContainer, .ws-header, .sistersitebox, .licenseContainer, '
        '.mw-editsection, .reflist, .ws-noexport, .noprint, #toc, sup.reference, .ws-summary')


def save_json(path, value):
    contents = json.dumps(value, ensure_ascii=False, indent=2) + '\n'
    if path.exists() and path.read_text(encoding='utf-8') == contents:
        return
    temp = path.with_suffix(path.suffix + '.tmp')
    temp.write_text(contents, encoding='utf-8')
    temp.replace(path)


def edition(soup):
    footer = soup.select_one('.printfooter a[href*="oldid="]')
    match = re.search(r'"wgRevisionId":(\d+)', str(soup))
    if footer:
        url = footer['href']
        values = parse_qs(urlparse(url).query)
        return int(values['oldid'][0]), url
    if not match:
        raise ValueError('Missing Wikisource revision identifier')
    revision = int(match[1])
    return revision, f'{WEB}/wiki/Special:PermanentLink/{revision}'


def tidy(text):
    return re.sub(r'\s+',' ',text.replace('\u200b','')).strip()


def runs(node, in_note):
    """Group the transcription into consecutive text and traditional notes."""
    chunks = []
    def add(layer, text):
        if chunks and chunks[-1][0] == layer:
            chunks[-1][1] += text
        else:
            chunks.append([layer,text])
    def walk(child):
        nonlocal in_note
        if isinstance(child, Comment):
            return
        if isinstance(child,NavigableString):
            add('annotation' if in_note else 'body',str(child))
            return
        if child.name == 'small':
            text = tidy(child.get_text())
            starts, ends = text.startswith('〈'), text.endswith('〉')
            if starts:
                in_note = True
            if in_note:
                add('annotation',text[int(starts):len(text)-int(ends)])
                if ends:
                    in_note = False
            elif text == '臣':
                add('body',text)
            elif text:
                add('editorial',text)
            return
        for part in child.children:
            walk(part)
    walk(node)
    return [(layer, tidy(text)) for layer,text in chunks if tidy(text)], in_note


def parse_volume(raw, number):
    soup = BeautifulSoup(raw.decode('utf-8'),'html.parser')
    revision, permanent = edition(soup)
    area = soup.select_one('#mw-content-text .mw-parser-output')
    if area is None:
        raise ValueError(f'Volume {number}: article body missing')
    for node in area.select(SKIP):
        node.decompose()
    book, book_index = ('魏書',number) if number <= 30 else ('蜀書',number-30) if number <= 45 else ('吳書',number-45)
    volume_id = f'sgz-v{number:02}'
    intro = {'id':f'{volume_id}-s00','title':TITLES[number-1],'level':0,'anchor':None}
    sections, paragraphs = [intro], []
    current = intro
    excluded = 0
    in_note = False
    for node in area.find_all(['h1','h2','h3','h4','h5','p','dd']):
        if node.find_parent(['table','li']) or node.find_parent(['p','dd']):
            continue
        if node.name.startswith('h'):
            h = node.select_one('.mw-headline') or node
            title = tidy(h.get_text())
            if not title:
                continue
            current = {'id':f'{volume_id}-s{len(sections):02}', 'title':title,
                       'level':int(node.name[1:]),'anchor':h.get('id') or node.get('id')}
            sections.append(current)
            continue
        continuation = in_note
        values, in_note = runs(node, in_note)
        text = ''.join(value for layer,value in values if layer == 'body')
        notes, offset = [], 0
        for layer,value in values:
            if layer == 'body':
                offset += len(value)
            elif layer == 'annotation':
                notes.append({'text':value, 'offset':offset, **({'continuation':True} if continuation else {})})
                continuation = False
            else:
                excluded += 1
        if not text and not notes:
            continue
        pid = f'{volume_id}-p{len(paragraphs)+1:04}'
        paragraphs.append({'id':pid,'sectionId':current['id'],'body':text,'notes':[
            {'id':f'{pid}-n{i:02}',**note} for i,note in enumerate(notes,1)
        ]})
    if in_note:
        raise ValueError(f'Volume {number}: open annotation at end')
    if len(paragraphs) < 5 or not any(p['body'] for p in paragraphs):
        raise ValueError(f'Volume {number}: insufficient extracted text')
    by_section = {section['id']:0 for section in sections}
    for line in paragraphs:
        by_section[line['sectionId']] += 1
    for section in sections:
        section['paragraphCount'] = by_section[section['id']]
    return {
        'id':volume_id,'number':number,'book':book,'bookNumber':book_index,'title':TITLES[number-1],
        'source':{'revision':revision,'url':permanent,'sha256':sha256(raw).hexdigest()},
        'paragraphCount':len(paragraphs),'bodyParagraphCount':sum(bool(p['body']) for p in paragraphs),
        'annotationCount':sum(len(p['notes']) for p in paragraphs),'excludedSmallRuns':excluded,
        'sections':sections,'paragraphs':paragraphs,
    }


def cache_file(cache, number, source, fetch):
    target = cache / f'{number:02}.html'
    if target.exists():
        return target.read_bytes()
    if not fetch:
        raise FileNotFoundError(f'{target} (use --fetch to retrieve missing volumes)')
    title = quote('三國志/卷' + f'{number:02}', safe='/')
    url = quote(source['url'], safe=':/?=&%') if source else f'{WEB}/wiki/{title}'
    request = Request(url, headers={'User-Agent':'ChronoAtlas/0.4 (public domain text indexing; github.com/baotong6/shanhe-history)'})
    with urlopen(request, timeout=35) as response:
        raw = response.read()
    parse_volume(raw, number)
    temp = target.with_suffix('.tmp')
    temp.write_bytes(raw)
    temp.replace(target)
    time.sleep(1)
    return raw


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache',required=True,type=Path)
    parser.add_argument('--output',type=Path,default=PROJECT/'data/sgz')
    parser.add_argument('--fetch',action='store_true')
    args = parser.parse_args()
    args.cache.mkdir(parents=True,exist_ok=True)
    corpus = args.output/'corpus'
    corpus.mkdir(parents=True,exist_ok=True)
    manifest_file = args.output/'manifest.json'
    previous = json.loads(manifest_file.read_text())['volumes'] if manifest_file.exists() else []
    pinned = {row['number']:row['source'] for row in previous}
    volumes = []
    for n in range(1,66):
        raw = cache_file(args.cache,n,pinned.get(n),args.fetch)
        doc = parse_volume(raw,n)
        if n in pinned and doc['source']['revision'] != pinned[n]['revision']:
            raise ValueError(f'Volume {n}: revision mismatch, review section/paragraph IDs before replacing')
        save_json(corpus/f'{n:02}.json',doc)
        volumes.append({k:v for k,v in doc.items() if k != 'paragraphs'})
        print(f"{n:02} oldid={doc['source']['revision']} {doc['paragraphCount']} paragraphs")
    save_json(manifest_file,{
        'id':'sgz-wikisource-zh-v1',
        'title':'三國志（維基文庫點校本）','author':'陳壽','annotator':'裴松之',
        'publisher':'中文維基文庫','sourceUrl':f'{WEB}/wiki/'+quote('三國志'),
        'license':{'ancientText':'公有領域','transcription':'CC BY-SA 4.0','url':'https://creativecommons.org/licenses/by-sa/4.0/',
                   'attribution':'中文維基文庫貢獻者，詳見各卷固定版本及其編輯歷史'},
        'normalization':'保留原字形，分離全文段落與小字夾注，移除站方導航、腳註標號和未識別的小字；保留公開轉錄的標點與校勘括記。',
        'volumes':volumes,
    })


if __name__ == '__main__':
    main()
