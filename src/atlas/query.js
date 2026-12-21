import {matchesTime} from '../timeline/model.js';
import {hasBattle} from '../map/battle.js';
import {matchesPlaceQuery} from '../search/index.js';
import {validPlaceAtTime,placeLayer} from '../utils/local-places.js';

const militaryCategories=new Set(['战事','军事行动','军事部署']);

export function queryEvents(events,{time,mode,warMaps,through,source,category,polity,person,region,includeAllPersonDates=false}){
  return events.filter(event=>{
    // A full-life historical person view includes undated evidence and records
    // outside the era's timeline bounds; explicit narrowed dates still filter.
    if(!(includeAllPersonDates && person && event.kind==='historical')&&!matchesTime(event,time))return false;
    if(mode==='wars' && !(warMaps?hasBattle(event,{includeArchiveMaps:true}):militaryCategories.has(event.category)))return false;
    return (!through||event.chapter<=through) && (!source||event.kind===source) &&
      (!category||event.category===category) && (!polity||event.polityIds.includes(polity)) &&
      (!person||event.personIds.includes(person)) && (!region||event.place.region===region);
  });
}

export function queryAtlasEvents(catalog,filters){
  const personalHistory = !catalog.world && !catalog.config?.literary && Boolean(filters.person) &&
    ['events','people'].includes(filters.mode);
  const time=filters.time;
  const fullRange=personalHistory && time?.mode==='range' && !time.periodId &&
    time.start<=Math.min(...catalog.periods.map(p=>p.startYear)) &&
    time.end>=Math.max(...catalog.periods.map(p=>p.endYear));
  const records = personalHistory ? (catalog.eventsByPerson.get(filters.person)??[]) : catalog.events;
  return queryEvents(records,{...filters,includeAllPersonDates:fullRange});
}

export function queryPlaces(catalog,{time,text,source,level,status},parents,mentionIds){
  const places=[...catalog.places,...catalog.gazetteer.indexedNames,...catalog.importedPlaces];
  return places.filter(place=>{
    const origin=place.localPlace?'localPlace':mentionIds.has(place.id)?'mentions':'public';
    return validPlaceAtTime(place,time) && matchesPlaceQuery(place,text,parents.get(place.parentPlaceId)) &&
      (!source||source===origin) && (!level||level===placeLayer(place)) &&
      (!status||(status==='mapped')===Boolean(place.anchor));
  }).sort((a,b)=>a.ancientName.localeCompare(b.ancientName,'zh-CN') ||
    (a.localPlace?.startYear??0)-(b.localPlace?.startYear??0));
}
