import {byId, element, icon} from '../utils/dom.js';
import {dateText, isLiterary} from '../utils/catalog.js';
import {personHref} from '../utils/links.js';
import {openComparison} from './comparison.js';
import {referenceList} from './references.js';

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

function renderEvent(content, event, related, choose, catalog) {
  heading(content, event.place.ancientName, event.title);
  const meta = element('div','detail-meta');
  const time = element('span','',TIME_KINDS[event.time.kind] + ' · ');
  time.append(element('time','',dateText(event.time)));
  meta.append(element('span',`badge${isLiterary(event) ? ' literary' : ''}`,event.sourceType),
    time, element('span','',event.category));
  content.append(meta, element('p','detail-summary',event.summary));
  if (event.detail !== event.summary) content.append(element('p','',event.detail));
  if (isLiterary(event)) content.append(element('p','','本条属于小说叙述，年代为阅读索引。'));
  const personLinks = element('div','detail-people');
  for (const person of event.people) {
    const link = element('a','',person.name);
    link.href = personHref(person.id);
    personLinks.append(link);
  }
  content.append(personLinks);

  const geography = section(PRECISION[event.geography.precision]);
  geography.append(element('p','',event.geography.note));
  placeDetails(geography, catalog, event.place);
  const sources = section('史料与出处');
  sources.append(referenceList(event.references), element('p','review',`考证状态 · ${event.reviewStatus}`));
  for (const account of event.accounts) {
    const alternative = element('details');
    alternative.append(element('summary','','史料异说'), element('p','',account.description), referenceList(account.references));
    sources.append(alternative);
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
    renderEvent(content, data, shown.filter(item => item.placeId === data.placeId && item.id !== data.id), choose, catalog);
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
    content.append(element('p','',data.geographyStatus));
    if (!data.anchor) content.append(element('p','', '此地坐标待考。'));
    placeDetails(content, catalog, data);
  }
  if (visible.length) {
    content.append(...eventButtons(visible, choose));
  } else {
    const hasRecords = catalog.events.some(matches);
    content.append(element('p','',hasRecords ? '当前筛选范围内暂无记录。' : '此位置暂无已收录的历史记录。'));
  }
}
