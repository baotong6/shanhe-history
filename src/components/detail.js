import {byId, element, icon} from '../utils/dom.js';
import {dateText, isLiterary} from '../utils/catalog.js';
import {personHref} from '../utils/links.js';
import {openComparison} from './comparison.js';
import {referenceList} from './references.js';
import {geographyRole} from '../utils/sgz.js';
import {gazetteerReference, placeHref} from '../utils/gazetteer.js';

const PRECISION = {regional:'区域定位', approximate:'近似点位', exact:'经考证点位', literary:'文学关联区域', unknown:'位置待考'};
const TIME_KINDS = {event:'发生', duration:'持续', activity:'活动'};

function heading(content, name, title) {
  const location = element('div','detail-place');
  location.append(icon('pin'), element('span','',name));
  content.append(location, element('h2','',title));
}

function section(title) {
  const block = element('section','detail-section');
  block.append(element('h3','',title));
  return block;
}

function eventButtons(events, choose) {
  return events.map(event => {
    const button = element('button','detail-event');
    button.type = 'button';
    button.append(element('span','',event.title), element('time','',dateText(event.time)));
    button.onclick = () => choose(event);
    return button;
  });
}

function placeDetails(geography, catalog, place) {
  if (place.candidates.length) {
    const disclosure = element('details');
    const list = element('ul');
    disclosure.append(element('summary','',place.candidates.length > 1 ? `现代参照与候选（${place.candidates.length}）` : place.candidates[0].name), list);
    for (const candidate of place.candidates) list.append(element('li','',`${candidate.name} · ${candidate.note}`));
    geography.append(disclosure);
  }
  if (place.evidence.length) {
    const evidence = element('details');
    evidence.append(element('summary','','地理核对依据'),
      referenceList(place.evidence.map(item => catalog.resolveCitation({...item, locator:item.method}))));
    geography.append(evidence);
  }
}

function placeLink(place, text) {
  const link = element('a','',text ?? place.ancientName);
  link.href = placeHref(place.id);
  return link;
}

function renderGazetteer(content, place, catalog, choose) {
  const gaz = place.gazetteer;
  if (gaz) {
    const history = section('历史沿革');
    for (const paragraph of gaz.history) history.append(element('p','',paragraph));
    history.append(referenceList(gaz.sources));
    content.append(history);
    if (gaz.modern.length) {
      const comparison = section('古今地名对照');
      comparison.append(referenceList(gaz.modern.map(item => ({label:item.name,url:item.url,locator:item.note}))));
      content.append(comparison);
    }
  }
  if (place.mentions) {
    const mention = place.mentions;
    const block = section('《三国志》地名提及');
    const disclosure = element('details');
    disclosure.append(element('summary','',`正文 ${mention.bodyCount} 段 · 裴注 ${mention.annotationCount} 段`),
      element('p','','按字形检出的提及，可能包含同名或异代地点。'));
    disclosure.append(referenceList([...mention.bodyRefs,...mention.annotationRefs].map(ref => gazetteerReference(ref))));
    block.append(disclosure);
    content.append(block);
  }
  const records = [...(catalog.gazetteer.recordsByPlace.get(place.id)?.values() ?? [])];
  if (!records.length) {
    content.append(element('p','','此地点暂无已关联的历史事件或文学记录。'));
    return;
  }
  const persons = new Map(records.filter(row => !isLiterary(row.event))
    .flatMap(row => row.event.people.map(person => [person.id,person])));
  if (persons.size) {
    const people = section('相关人物');
    const links = element('div','detail-people');
    for (const person of persons.values()) {
      const link = element('a','',person.name);
      link.href = personHref(person.id);
      links.append(link);
    }
    people.append(links);
    content.append(people);
  }
  const events = section(`全部关联记录（${records.length}）`);
  for (const row of records) {
    events.append(...eventButtons([row.event],choose),
      element('p','profile-muted',[...row.roles].map(geographyRole).join(' · ')));
  }
  content.append(events);
}

function renderEvent(content, event, related, choose, catalog) {
  heading(content, event.place.ancientName, event.title);
  const meta = element('div','detail-meta');
  const time = element('span','',TIME_KINDS[event.time.kind] + ' · ');
  time.append(element('time','',dateText(event.time)));
  meta.append(element('span',`badge${isLiterary(event) ? ' literary' : ''}`,event.sourceType),
    time, element('span','',event.category));
  content.append(meta, element('p','detail-summary',event.summary));
  if (event.time.original && !['day','month'].includes(event.time.precision)) {
    content.append(element('p','',event.time.original));
  }
  if (event.detail !== event.summary) content.append(element('p','',event.detail));
  if (isLiterary(event)) content.append(element('p','','本条属于小说叙述，年代为阅读索引。'));
  const personLinks = element('div','detail-people');
  for (const {person,roles} of event.participations) {
    const link = element('a','',person.name);
    link.href = personHref(person.id);
    if (roles?.length) link.append(element('small','participant-role',` · ${roles.join('、')}`));
    personLinks.append(link);
  }
  content.append(personLinks);
  if (event.unresolvedPeople?.length) content.append(element('p','',`待建关联 · ${event.unresolvedPeople.map(person => person.name).join('、')}`));

  const geography = section(PRECISION[event.geography.precision]);
  geography.append(element('p','',event.geography.note));
  placeDetails(geography, catalog, event.place);
  const gazetteerLinks = catalog.gazetteer.linksByEvent.get(event.id) ?? [];
  if (event.place.gazetteer && !gazetteerLinks.some(({place}) => place.id === event.placeId)) {
    geography.append(placeLink(event.place, `查看地名 · ${event.place.ancientName}`));
  }
  if (gazetteerLinks.length) {
    const links = element('ul');
    for (const {place,role} of gazetteerLinks) {
      const row = element('li');
      row.append(placeLink(place,`${role} · ${place.ancientName}`));
      links.append(row);
    }
    geography.append(links);
  }
  const locations = [...new Map((event.originalEvidence ?? []).flatMap(item => item.locations)
    .map(location => [`${location.role}|${location.name}`,location])).values()];
  if (locations.length) {
    const sourcePlaces = element('details');
    const list = element('ul');
    sourcePlaces.append(element('summary','','原文地名与地点角色'),list);
    for (const location of locations) list.append(element('li','',
      `${geographyRole(location.role)} · ${location.name}${location.precision === 'unknown' ? '（坐标待考）' : '（区域参照）'}`));
    geography.append(sourcePlaces);
  }
  const sources = section('史料与出处');
  sources.append(referenceList(event.references), element('p','review',`考证状态 · ${event.reviewStatus}`));
  for (const account of event.accounts) {
    const alternative = element('details');
    alternative.append(element('summary','','史料异说'), element('p','',account.description), referenceList(account.references));
    sources.append(alternative);
  }
  if (event.originalEvidence?.length) {
    const passages = element('details');
    passages.append(element('summary','','《三国志》段落与整理摘要'));
    for (const item of event.originalEvidence) {
      passages.append(referenceList([item.reference]),element('p','',item.summary));
    }
    sources.append(passages);
  }
  content.append(geography, sources);
  const comparisons = catalog.parallels.get(event.id);
  if (comparisons?.length) {
    const compareSection = section('正史与演义对读');
    for (const pair of comparisons) {
      const other = isLiterary(event) ? pair.historical : pair.literary;
      const button = element('button','detail-event compare-link',other.title);
      button.type = 'button';
      button.append(icon('book'));
      button.onclick = () => openComparison(pair);
      compareSection.append(button);
    }
    content.append(compareSection);
  }
  if (related.length) {
    const more = section('此地的其他记录');
    more.append(...eventButtons(related, choose));
    content.append(more);
  }
}

export function renderDetail(selection, catalog, shown, choose) {
  const panel = byId('detail');
  panel.hidden = !selection;
  const content = byId('detail-content');
  content.replaceChildren();
  if (!selection) return;
  const {kind, data} = selection;
  if (kind === 'event') {
    const nearby = data.placeId ? shown.filter(item => item.placeId === data.placeId && item.id !== data.id) : [];
    renderEvent(content, data, nearby, choose, catalog);
    return;
  }

  if (kind === 'modern' || kind === 'point') {
    heading(content, '现代地图', data.name ?? '所选位置');
    content.append(element('p','',`${data.lat.toFixed(3)}° 纬度 · ${data.lon.toFixed(3)}° 经度`));
    const matches = event => data.historicalPlaceIds?.includes(event.placeId);
    const nearby = shown.filter(matches);
    if (nearby.length) {
      const related = section('此区域的关联记录');
      related.append(...eventButtons(nearby, choose));
      content.append(related);
    } else {
      content.append(element('p','',catalog.events.some(matches) ? '当前筛选范围内暂无记录。' : '此位置暂无已收录的历史记录。'));
    }
    return;
  }

  const matches = kind === 'person' ? event => event.personIds.includes(data.id) :
    kind === 'cluster' ? event => data.some(place => place.id === event.placeId) :
    event => event.placeId === data.id;
  const visible = shown.filter(matches);
  heading(content, kind === 'person' ? '历史人物' : '历史地点',
    kind === 'cluster' ? `${data.length} 处历史地点` : data.name ?? data.ancientName);
  if (kind === 'person') {
    const link = element('a','profile-link','查看人物档案与活动地图 ↗');
    link.href = personHref(data.id);
    content.append(link);
  }
  if (kind === 'ancient') {
    if (data.gazetteer) content.append(element('p','',data.gazetteer.kind));
    if (data.gazetteer?.anchor) content.append(element('p','',`${data.gazetteer.anchor.label}，古代地理实体确址待考。`));
    if (data.geographyStatus) content.append(element('p','',data.geographyStatus));
    if (!data.anchor) content.append(element('p','', '此地坐标待考。'));
    placeDetails(content, catalog, data);
    renderGazetteer(content,data,catalog,choose);
    return;
  }
  if (kind === 'cluster') {
    const list = element('ul','reference-list');
    for (const place of data) {
      const row = element('li');
      row.append(placeLink(place));
      list.append(row);
    }
    content.append(list);
  }
  if (visible.length) {
    content.append(...eventButtons(visible, choose));
  } else {
    const hasRecords = catalog.events.some(matches);
    content.append(element('p','',hasRecords ? '当前筛选范围内暂无记录。' : '此位置暂无已收录的历史记录。'));
  }
}
