import {byId, element, icon} from '../utils/dom.js';
import {dateText, isLiterary} from '../utils/catalog.js';

const PRECISION = {regional:'区域定位', approximate:'近似点位', exact:'经考证点位', literary:'文学关联区域'};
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

function renderEvent(content, event, related, choose) {
  heading(content, event.place.ancientName, event.title);
  const meta = element('div','detail-meta');
  const date = element('time','',dateText(event.time));
  const time = element('span','',TIME_KINDS[event.time.kind] + ' · ');
  time.append(date);
  meta.append(element('span',`badge${isLiterary(event) ? ' literary' : ''}`,event.sourceType),
    time, element('span','',event.category));
  content.append(meta, element('p','detail-summary',event.summary));
  if (event.detail !== event.summary) content.append(element('p','',event.detail));
  if (isLiterary(event)) content.append(element('p','','本条记录对应作品或传说中的叙述。'));
  content.append(element('p','',event.people.map(person => person.name).join(' · ')));

  const geography = section(PRECISION[event.geography.precision]);
  geography.append(element('p','',event.geography.note));
  const candidates = event.place.candidates;
  if (candidates.length) {
    const disclosure = element('details');
    const list = element('ul');
    disclosure.append(element('summary','',candidates.length > 1 ? `现代参照与候选（${candidates.length}）` : candidates[0].name), list);
    for (const candidate of candidates) list.append(element('li','',`${candidate.name} · ${candidate.note}`));
    geography.append(disclosure);
  }

  const sources = section('史料与出处');
  sources.append(element('p','',event.primarySource));
  const links = element('ul');
  for (const ref of event.references) {
    const row = element('li');
    const link = element('a','',ref.label + ' ');
    link.href = ref.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.append(icon('arrow'));
    row.append(link);
    links.append(row);
  }
  sources.append(links, element('p','review',event.reviewStatus));
  content.append(geography, sources);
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
    const event = shown.find(record => record.id === data.id);
    if (event) {
      renderEvent(content, event, shown.filter(item => item.placeId === event.placeId && item.id !== event.id), choose);
    } else {
      heading(content, data.place.ancientName, data.title);
      content.append(element('p','','当前筛选范围内暂无这条记录。'));
    }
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
  if (visible.length) {
    content.append(...eventButtons(visible, choose));
  } else {
    const hasRecords = catalog.events.some(matches);
    content.append(element('p','',hasRecords ? '当前筛选范围内暂无记录。' : '此位置暂无已收录的历史记录。'));
  }
}
