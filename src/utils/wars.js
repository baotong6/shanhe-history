import {wars, campaigns, factionNames} from '../../data/novels/shaosong/wars.js';
import {battleDirectory, sharedGeometry} from '../map/battle.js';
import {novelChapter, novelDate} from './novel-format.js';

const eventId = id=>`shaosong-event-${id}`;
const placeId = id=>`shaosong-${id}`;
const unique = items=>[...new Set(items)];
const byId = items=>new Map(items.map(item=>[item.id,item]));
const indexes = new WeakMap();

export function archiveHref(war, campaign, limit) {
  const params=new URLSearchParams();
  if(war)params.set('war',war);
  if(campaign)params.set('campaign',campaign);
  if(limit)params.set('through',limit);
  return './wars.html'+(params.size?`?${params}`:'');
}

export function warMapHref(map, {war, campaign, limit, embed}={}) {
  const params=new URLSearchParams({world:'shaosong',battle:map});
  if(war)params.set('war',war);
  if(campaign)params.set('campaign',campaign);
  if(limit)params.set('through',limit);
  if(embed)params.set('embed','war-map');
  return `./?${params}`;
}

export function archiveIndex(catalog) {
  if(indexes.has(catalog))return indexes.get(catalog);
  const maps=new Map(battleDirectory(catalog.stories,{includeArchiveMaps:true}).map(map=>[map.key,map]));
  const eventsFor=ids=>(ids??[]).map(id=>catalog.eventIndex.get(eventId(id))).filter(Boolean);
  const saveEvents=events=>[...new Map(events.map(event=>[event.id,catalog.eventIndex.get(event.id)])).values()]
    .sort((a,b)=>a.chapter-b.chapter||a.id.localeCompare(b.id));
  const mapEvents=key=>maps.get(key)?.events??[];
  const rowFor=entry=>{
    const ids=entry.battlefieldIds;
    const battlefields=ids.map(mapId=>maps.get(mapId)).filter(Boolean);
    const events=saveEvents([...eventsFor(entry.eventIds),...mapEvents(entry.mapId),...battlefields.flatMap(b=>b.events)]);
    return {...entry,battlefields,events, warIds:wars.filter(war=>war.campaigns.includes(entry.id)).map(war=>war.id)};
  };
  const campaignIndex=byId(campaigns.map(rowFor));
  const warIndex=byId(wars.map(entry=>{
    const campaigns=entry.campaigns.map(id=>campaignIndex.get(id));
    const topics=(entry.topics??[]).map(key=>maps.get(key)).filter(Boolean);
    const events=saveEvents([...eventsFor(entry.eventIds),...mapEvents(entry.mapId),
      ...campaigns.flatMap(c=>c.events),...topics.flatMap(topic=>topic.events)]);
    const [start,end]=eventsFor(entry.bounds);
    return {...entry,campaigns,events,start,end,topics};
  }));
  function linksFor(entries, match) {
    return entries.flatMap(war=>{
      const matches=war.campaigns.filter(campaign=>match(campaign));
      return matches.length||match(war)?[{war,matches}]:[];
    });
  }
  function mapContext(key, warId, campaignId) {
    const owns=(war)=>war.mapId===key||war.topics.some(map=>map.key===key)||
      war.campaigns.some(c=>c.mapId===key||c.battlefieldIds.includes(key));
    const war=warIndex.get(warId);
    const owner=war&&owns(war)?war:[...warIndex.values()].find(owns);
    const belongs=entry=>entry.mapId===key||entry.battlefieldIds.includes(key);
    const campaign=owner?.campaigns.find(c=>c.id===campaignId&&belongs(c))??owner?.campaigns.find(belongs);
    return {war:owner,campaign};
  }
  const index={wars:warIndex,campaigns:campaignIndex,maps,mapContext,
    forEvent:id=>linksFor([...warIndex.values()],entry=>entry.events.some(event=>event.id===id)),
    forPerson:id=>linksFor([...warIndex.values()],entry=>entry.commanderIds?.includes(id)||entry.events.some(event=>event.personIds.includes(id))),
    place:id=>catalog.gazetteer.places.get(placeId(id)),
  };
  indexes.set(catalog,index);
  return index;
}

export function mapPoint(map) {
  if(!map?.events.length)return null;
  const geometry=sharedGeometry(map.events[0]);
  return geometry?.bounds[0].map((value,i)=>(value+geometry.bounds[1][i])/2);
}

export const factionText = ids=>unique(ids.map(id=>factionNames[id.replace('shaosong-','')]??id)).join('、');

export function coverageText(catalog, events) {
  const first=events[0],last=events.at(-1);
  if(!first)return '';
  const format=event=>novelChapter(event,catalog);
  return first.chapter===last.chapter?format(first):`${format(first)} 至 ${format(last)}`;
}

export function dateRange(events) {
  if(!events.length)return '';
  const ordered=[...events].sort((a,b)=>a.time.startYear-b.time.startYear||a.chapter-b.chapter);
  const [first,last]=[ordered[0],ordered.at(-1)];
  const outset=novelDate(first), conclusion=novelDate(last);
  if(first.time.startYear!==last.time.startYear)return `${first.time.startYear}—${last.time.startYear}年`;
  if(outset===conclusion)return `${first.time.startYear}年 · ${outset}`;
  if(outset.startsWith('建炎')&&conclusion.startsWith('建炎'))return `${outset} 至 ${conclusion}`;
  return `${first.time.startYear}年`;
}

export function mapArchiveNavigation(index,key,{warId,campaignId,limit,embed,withinMap=false,visibleIds}={}) {
  const {war,campaign}=index.mapContext(key,warId,campaignId);
  if(!war)return null;
  const href=(entry)=>archiveHref(war.id,entry?.id,limit);
  const options={war:war.id,limit};
  const canRead=event=>(!limit||event.chapter<=limit)&&(!visibleIds||visibleIds.has(event.id));
  const isAvailable=map=>map?.events.some(canRead);
  const breadcrumbs=[['战争档案',archiveHref(null,null,limit)],[war.name,href()]];
  if(campaign)breadcrumbs.push([campaign.name,href(campaign)]);
  const mapTrail=[];
  if(withinMap&&war.mapId!==key&&isAvailable(index.maps.get(war.mapId)))mapTrail.push([war.name,war.mapId]);
  if(withinMap&&campaign&&campaign.mapId!==key&&isAvailable(index.maps.get(campaign.mapId)))
    mapTrail.push([campaign.name,campaign.mapId]);
  const targets=[];
  if(war.mapId===key){
    for(const entry of war.campaigns){
      if(!entry.events.some(canRead))continue;
      const map=index.maps.get(entry.mapId);
      const target=entry.battlefields.find(isAvailable)??(isAvailable(map)?map:null);
      if(withinMap&&!target)continue;
      const anchor=index.place(entry.focusPlace)?.anchor;
      targets.push({label:entry.name, href:target?warMapHref(target.key,{...options,campaign:entry.id}):href(entry), mapKey:target?.key, point:anchor?[anchor.lat,anchor.lon]:mapPoint(map),
        bounds: map?.events.length ? sharedGeometry(map.events[0])?.bounds : null});
    }
  }else if(campaign?.mapId===key){
    for(const field of campaign.battlefields.filter(isAvailable)){
      targets.push({label:field.name,mapKey:field.key,href:warMapHref(field.key,{...options,campaign:campaign.id}),point:mapPoint(field)});
    }
  }
  return {breadcrumbs,mapTrail,targets,embed,withinMap};
}
