import {feedbackButton} from './feedback.js';
import {archiveIndex,archiveHref,factionText,warMapHref,dateRange} from '../utils/wars.js';
import {recordWarLinks} from './war-links.js';
import {battlesForPlace,battleSeries,battleName,battleOptions} from '../map/battle.js';
import {byId, element, icon} from '../utils/dom.js';
import {dateText, isLiterary} from '../utils/date.js';
import {personHref} from '../utils/links.js';
import {openComparison} from './comparison.js';
import {referenceList} from './references.js';
import {geographyRole} from '../utils/sgz.js';
import {gazetteerReference, placeHref} from '../utils/gazetteer.js';
import {placeTitle} from '../search/index.js';
import {intervalLabel} from '../utils/local-places.js';
import {novelDate, novelChapter} from '../utils/novel-format.js';

const PRECISION = {regional:'区域定位', approximate:'近似点位', exact:'经考证点位', literary:'文学关联区域', unknown:'位置待考'};
const TIME_KINDS = {event:'发生', duration:'持续', activity:'活动'};

function heading(content, name, title) {
  const panelTitle=byId('detail-title'), panelLocation=byId('detail-location');
  if(panelTitle&&panelLocation){
    panelLocation.replaceChildren(icon('pin'),element('span','',name));
    panelTitle.textContent=title;
  } else {
    const location=element('div','detail-place');
    location.append(icon('pin'),element('span','',name));
    content.append(location,element('h2','',title));
  }
}

function section(title) {
  const block = element('section','detail-section');
  block.append(element('h3','',title));
  return block;
}

function eventButtons(events, choose, novel=false) {
  return events.map(event => {
    const button = element('button','detail-event');
    button.type = 'button';
    button.append(element('span','',event.title), element('time','',novel?novelDate(event):dateText(event.time)));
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
      referenceList(place.evidence.map(item => item.reference ?? catalog.resolveCitation({...item, locator:item.method}))));
    geography.append(evidence);
  }
}

function placeLink(place, text, choosePlace) {
  if(choosePlace){
    const button=element('button','text-button',text??place.ancientName);
    button.type='button';button.onclick=()=>choosePlace(place);return button;
  }
  const link = element('a','',text ?? place.ancientName);
  link.href = placeHref(place.id);
  return link;
}

function renderAdministrative(content,place,catalog,choosePlace){
  const a=place.administration;
  if(!a)return;
  const block=section('东汉区划基准');
  block.append(element('p','',`${a.kind} · ${a.baseline.label}`),element('p','profile-muted',a.baseline.note));
  const lookup=id=>catalog.gazetteer.places.get(id);
  const parent=lookup(a.parentId), seat=lookup(a.seatId);
  if(parent)block.append(element('p','','上级辖区（基准）'),placeLink(parent,null,choosePlace));
  if(seat)block.append(element('p','','治所（基准）'),placeLink(seat,null,choosePlace));
  if(a.childIds.length){
    const details=element('details'), list=element('ul','reference-list');
    details.append(element('summary','',`已收录下级单位 ${a.childIds.length} 个${a.partialCoverage?'（部分覆盖）':''}`),list);
    for(const id of a.childIds){const item=element('li');item.append(placeLink(lookup(id),null,choosePlace));list.append(item);}
    block.append(details);
  }
  for(const change of a.changes){
    const detail=element('details');
    detail.append(element('summary','',`${change.year} 年 · 区划变更`),
      element('p','',`${lookup(change.fromParentId).ancientName} → ${lookup(change.toParentId).ancientName}`),
      element('p','',change.placeIds.map(id=>lookup(id).ancientName).join('、')),
      element('p','profile-muted',change.note),
      referenceList([gazetteerReference(change.reference.paragraphId,change.reference.locator)]));
    block.append(detail);
  }
  block.append(referenceList([a.source]));
  content.append(block);
}
function renderPrivatePlace(content,place,catalog,choosePlace){
  const c=place.localPlace;
  heading(content,'本地导入地名',place.ancientName);
  content.append(element('p','',`${c.feature_type||'类型待核'} · ${intervalLabel(c.startYear,c.endYear)}`),
    element('p','profile-muted',`来源记录 ID：${c.sys_id} · ${c.layer==='county'?'县级数据层':'郡级数据层'}`),
    element('p','',place.geographyStatus));
  if(c.traditional_name&&c.traditional_name!==place.ancientName)content.append(element('p','',`原始繁体：${c.traditional_name}`));
  if(c.modern_location)content.append(element('p','',`今址（来源记录）：${c.modern_location}`));
  const geo=section('坐标考证');
  const fmt=p=>p?`${p.lat.toFixed(5)}° N，${p.lon.toFixed(5)}° E`:'缺失';
  geo.append(element('p','',`DBF 属性：${fmt(c.attribute)}`),element('p','',`SHP 几何：${fmt(c.shape)}`),
    element('p','',c.differenceKm!==null?`两套坐标相差 ${c.differenceKm.toFixed(3)} km`:'无法比较两套坐标'),
    element('p','profile-muted','1 km 为初筛阈值。坐标一致亦不表示古址、郡界已经考证。历史辖属须另行核证。'));
  content.append(geo);
  const forms=new Set([place.ancientName,...place.aliases]);
  const siblings=catalog.importedPlaces.filter(p=>p.id!==place.id&&p.ancientName===place.ancientName);
  const publicMatches=[...catalog.places,...catalog.gazetteer.indexedNames].filter(p=>[p.ancientName,...p.aliases].some(n=>forms.has(n)));
  if(siblings.length||publicMatches.length) {
    const related=section('同名与文献线索（待消歧）');
    related.append(element('p','profile-muted','同名或别名相符不等于同一历史地理实体；未自动合并史事。'));
    const list=element('ul','reference-list');
    for(const p of [...siblings,...publicMatches]){
      const item=element('li');item.append(placeLink(p,p.localPlace?`${p.ancientName} · ${intervalLabel(p.localPlace.startYear,p.localPlace.endYear)}`:
        `${p.ancientName} · 公开档案／原文线索`,choosePlace));list.append(item);
    }
    related.append(list);content.append(related);
  }

}
function renderGazetteer(content, place, catalog, choose, choosePlace) {
  renderAdministrative(content,place,catalog,choosePlace);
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
  const children = catalog.places.filter(p=>p.parentPlaceId===place.id);
  const parent = catalog.gazetteer.places.get(place.parentPlaceId);
  if(parent) {
    const group=section('所属地点');
    group.append(placeLink(parent,placeTitle(parent),choosePlace));
    content.append(group);
  }
  if(children.length) {
    const group=section(`子地点（${children.length}）`);
    const list=element('div','scene-place-list');
    for(const child of children) {
      const button=placeLink(child,child.sceneName??child.ancientName,choosePlace);
      button.classList.add('scene-place-link');
      list.append(button);
    }
    group.append(list);content.append(group);
  }
  const records = [...new Map([place,...children].flatMap(p=>[...(catalog.gazetteer.recordsByPlace.get(p.id)?.entries()??[])])).values()]
    .filter(row => !catalog.chapterLimit || row.event.chapter <= catalog.chapterLimit);
  if (!records.length) {
    content.append(element('p','','此地点暂无已关联的历史事件或文学记录。'));
    return;
  }
  const persons = new Map(records.filter(row => catalog.world === 'shaosong' || !isLiterary(row.event))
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
    events.append(...eventButtons([row.event],choose,catalog.world==='shaosong'));
    if(children.length||catalog.world!=='shaosong')events.append(element('p','profile-muted',children.length ? (row.event.place.sceneName??'主地点') : [...row.roles].map(geographyRole).join(' · ')));
  }
  content.append(events);
}

function renderEvent(content, event, related, choose, catalog, showBattle) {
  const novel=catalog.world==='shaosong';
  heading(content, event.place.ancientName, event.title);
  const meta = element('div','detail-meta');
  const time = element('span','',novel?'':TIME_KINDS[event.time.kind] + ' · ');
  time.append(element('time','',novel?novelDate(event):dateText(event.time)));
  if(!novel)meta.append(element('span',`badge${isLiterary(event) ? ' literary' : ''}`,event.sourceType));
  meta.append(time,element('span','',event.category));
  if(novel)meta.append(element('span','',novelChapter(event,catalog)));
  content.append(meta, element('p','detail-summary',event.summary));
  if (!novel && event.time.original && !['day','month'].includes(event.time.precision)) {
    content.append(element('p','',event.time.original));
  }
  if(novel){
    const matches=archiveIndex(catalog).forEvent(event.id);
    if(matches.length){
      const archive=section('所属战争与战役');
      archive.append(recordWarLinks(matches,catalog.chapterLimit));
      content.append(archive);
    }
  }
  if (event.detail && event.detail !== event.summary) {
    const more=element('details','detail-section');
    more.append(element('summary','','阅读全文'),element('p','',event.detail));
    content.append(more);
  }
  if (!novel && isLiterary(event)) content.append(element('p','','本条属于小说叙述，年代为阅读索引。'));
  if (event.schematic) {
    const d = event.schematic, block = section(novel?'局部战场':d.title);
    block.classList.add('battle-entry');
    const open=element('button','filter battle-entry-button');
    open.type='button';
    open.setAttribute('aria-label','进入共享战场 · 阅读剧情演变');
    open.append(element('strong','battle-entry-label','进入共享战场'),
      element('span','battle-entry-hint','阅读剧情演变'));
    open.onclick=()=>showBattle?.(event);
    if(d.note&&!novel) block.append(element('p','profile-muted',d.note)); if(showBattle && event.place.anchor) block.append(open);content.append(block);
  } else if(showBattle) {
    const maps=battleOptions(event);
    if(maps.length){
      const block=section('战事地图');
      block.classList.add('battle-entry');
      for(const scene of maps){
        const open=element('button','filter battle-entry-button',`进入${battleName(scene)}`);
        open.type='button';
        open.onclick=()=>showBattle(scene);
        block.append(open);
      }
      content.append(block);
    }
  }
  const personLinks = element('div','detail-people');
  for (const {person,roles} of event.participations) {
    const link = element('a','',person.name);
    link.href = personHref(person.id);
    if (roles?.length) link.append(element('small','participant-role',` · ${roles.join('、')}`));
    personLinks.append(link);
  }
  content.append(personLinks);
  if (!novel && event.unresolvedPeople?.length) content.append(element('p','',`待建关联 · ${event.unresolvedPeople.map(person => person.name).join('、')}`));

  if(novel){
    if(event.place.parentPlaceId){
      const parent=catalog.gazetteer.places.get(event.place.parentPlaceId);
      if(parent){
        const parentSection=section('所属地点');
        parentSection.append(placeLink(parent,placeTitle(parent)));
        content.append(parentSection);
      }
    }
    if(related.length){
      const more=section('此地其他事件');
      more.append(...eventButtons(related,choose,true));content.append(more);
    }
    return;
  }
  const geography = section(event.place.parentPlaceId ? '剧情地点 · 示意' : PRECISION[event.geography.precision]);
  geography.append(element('p','',event.place.parentPlaceId?event.geography.note.replace(/\s*小说空间示意。$/,''):event.geography.note));
  if(event.place.parentPlaceId) {
    const parent=catalog.gazetteer.places.get(event.place.parentPlaceId);
    if(parent) geography.append(placeLink(parent,`所属地点 · ${placeTitle(parent)}`));
  }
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
  const sourceDetails=element('details','detail-section source-disclosure');
  sourceDetails.append(element('summary','','史料与出处'),...Array.from(sources.children).slice(1));
  content.append(geography,sourceDetails);
  const comparisons = catalog.parallels.get(event.id);
  if (comparisons?.length) {
    const compareSection = section('正史与演义对读');
    for (const pair of comparisons) {
      const other = isLiterary(event) ? pair.historical : pair.literary;
      const button = element('button','detail-event compare-link',other.title);
      button.type = 'button';
      button.append(icon('book'));
      button.onclick = async () => {
        if(catalog.hydrate)await catalog.hydrate('event',other);
        openComparison(pair);
      };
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

export function renderDetail(selection, catalog, shown, choose, choosePlace, showBattle) {
  const panel = byId('detail');
  panel.hidden = !selection;
  const content = byId('detail-content');
  const novel=catalog.world==='shaosong';
  content.replaceChildren();
  if (!selection) return;
  const {kind, data} = selection;
  const feedbackKind={event:'event',person:'person',ancient:'place',war:'war'}[kind];
  if(feedbackKind && !data.localPlace){
    const literary=kind==='event'&&(novel||isLiterary(data));
    content.append(feedbackButton({kind:feedbackKind,id:data.id,
      name:kind==='ancient'?placeTitle(data):data.title??data.name,world:catalog.config?.id,
      type:literary?'literary':undefined,chapter:novel&&kind==='event'?novelChapter(data,catalog):undefined}));
  }
  if(kind==='war'){
    const limit=catalog.chapterLimit;
    const visible=events=>events.filter(event=>!limit||event.chapter<=limit);
    heading(content,'战争专题',data.name);
    content.append(element('p','profile-muted',dateRange(visible(data.events))),
      element('p','detail-summary',data.summary??data.objectives));
    const goals=section('战略目标');
    goals.append(element('p','',data.objectives));content.append(goals);
    const factions=section('参战势力');
    factions.append(element('p','',factionText(data.factions)));content.append(factions);
    const maps=section('战事地图');maps.classList.add('battle-entry');
    const index=archiveIndex(catalog);
    if(visible(index.maps.get(data.mapId)?.events??[]).length){
      const mapLink=element('a','battle-entry-button',`进入${data.name} · 战略总图`);
      mapLink.href=warMapHref(data.mapId,{war:data.id,limit});maps.append(mapLink);
    }
    const link=element('a','profile-link','阅读完整战争档案');
    link.href=archiveHref(data.id,null,limit);maps.append(link);content.append(maps);
    const campaigns=section('相关战役');
    for(const campaign of data.campaigns.filter(c=>visible(c.events).length)){
      const entry=element('a','profile-link',campaign.name);
      entry.href=archiveHref(data.id,campaign.id,limit);campaigns.append(entry);
    }
    if(campaigns.children.length>1)content.append(campaigns);
    return;
  }
  if(kind==='ancient'&&data.localPlace){renderPrivatePlace(content,data,catalog,choosePlace);return;}
  if (kind === 'event') {
    const nearby = data.placeId ? shown.filter(item => item.placeId === data.placeId && item.id !== data.id) : [];
    renderEvent(content, data, nearby, choose, catalog, showBattle);
    return;
  }

  if (kind === 'modern' || kind === 'point') {
    heading(content, '现代地图', data.name ?? '所选位置');
    content.append(element('p','',`${data.lat.toFixed(3)}° 纬度 · ${data.lon.toFixed(3)}° 经度`));
    const matches = event => data.historicalPlaceIds?.includes(event.placeId);
    const nearby = shown.filter(matches);
    if (nearby.length) {
      const related = section('此区域的关联记录');
      related.append(...eventButtons(nearby, choose,novel));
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
  heading(content, kind === 'person' ? '人物' : data.parentPlaceId ? '子地点' : data.groupName ? '主地点' : novel?'地点':'历史地点',
    kind === 'cluster' ? `${data.length} 处历史地点` : data.name ?? placeTitle(data));
  if (kind === 'person') {
    const link = element('a','profile-link','查看人物档案与活动地图 ↗');
    link.href = personHref(data.id);
    content.append(link);
  }
  if (kind === 'ancient') {
    const battleEvents=battlesForPlace(shown,data.id);
    if(battleEvents.length && showBattle){const block=section('局部战场');block.classList.add('battle-entry');for(const battleEvent of battleEvents){const open=element('button','filter battle-entry-button',`进入${battleName(battleEvent)} · ${battleSeries(shown,battleEvent).length} 个节点`);open.type='button';open.onclick=()=>showBattle(battleEvent);block.append(open);}content.append(block);}
    if(!novel){
    if (data.gazetteer) content.append(element('p','',data.gazetteer.kind));
    if (data.gazetteer?.anchor) content.append(element('p','',`${data.gazetteer.anchor.label}，古代地理实体确址待考。`));
    if (data.geographyStatus) content.append(element('p','',data.geographyStatus));
    if (!data.anchor) content.append(element('p','', '此地坐标待考。'));
    placeDetails(content, catalog, data);
    }
    renderGazetteer(content,data,catalog,choose,choosePlace);
    return;
  }
  if (kind === 'cluster') {
    const list = element('ul','reference-list');
    for (const place of data) {
      const row = element('li');
      row.append(placeLink(place,null,choosePlace));
      list.append(row);
    }
    content.append(list);
  }
  if (visible.length) {
    content.append(...eventButtons(visible, choose,novel));
  } else {
    const hasRecords = catalog.events.some(matches);
    content.append(element('p','',hasRecords ? '当前筛选范围内暂无记录。' : '此位置暂无已收录的历史记录。'));
  }
}
