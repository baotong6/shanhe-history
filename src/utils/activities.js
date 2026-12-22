import {isLiterary} from './date.js';
import {eventMonthBounds,monthIndex} from '../timeline/model.js';

export function getActivities(events, personId) {
  return events.flatMap(event => {
    if (isLiterary(event) && !event.id.startsWith('shaosong-')) return [];
    const participant = event.participations.find(edge => edge.personId === personId && edge.presence === 'attested');
    const place = participant?.activityPlaceId ? participant.activityPlace : participant?.activityPlace??event.place;
    return participant && place?.anchor ? [{...event,place,placeId:place.id??event.placeId,activityTime:participant.activityTime}] : [];
  });
}

// A richer itinerary for the profile map. Geography markers remain broader
// than actual attested activity. Never use mere mentions or infer an order
// between overlapping historical dates. In the novel, stable event numbers
// describe narrative order even when multiple places occur in one chapter.
export function getPersonItinerary(activities,{novel=false}={}) {
  const valid=activities.filter(e=>Number.isFinite(e.place?.anchor?.lat)&&Number.isFinite(e.place.anchor.lon));
  const placeKey=e=>e.placeId??e.place.id;
  const makeStop=e=>({place:e.place,placeId:placeKey(e),events:[e]});
  const groups=[];
  if(novel){
    const number=e=>Number(e.id.match(/-(\d+)$/)?.[1]);
    const ordered=valid.filter(e=>Number.isInteger(e.chapter)&&Number.isInteger(number(e)))
      .sort((a,b)=>a.chapter-b.chapter||number(a)-number(b));
    for(const event of ordered){
      const previous=groups.at(-1),stop=previous?.stops[0];
      if(stop?.placeId===placeKey(event))stop.events.push(event);
      else groups.push({stops:[makeStop(event)],uncertain:false});
    }
  }else{
    const intervals=valid.flatMap(event=>{
      const time=event.activityTime??event.time;
      if(!Number.isInteger(time.startYear)||!Number.isInteger(time.endYear))return [];
      const [a,b]=eventMonthBounds(time);
      return [{event,start:monthIndex(time.startYear,a),end:monthIndex(time.endYear,b),
        dateUncertain:time.precision==='approximate'||Boolean(time.inferredWindow)||time.startYear!==time.endYear}];
    }).sort((a,b)=>a.start-b.start||a.end-b.end||a.event.id.localeCompare(b.event.id));
    const windows=new Map();
    for(const item of intervals){
      const key=[item.start,item.end,item.dateUncertain].join('/');
      if(!windows.has(key))windows.set(key,{stops:[],start:item.start,end:item.end,dateUncertain:item.dateUncertain});
      const group=windows.get(key);
      const stop=group.stops.find(s=>s.placeId===placeKey(item.event));
      if(stop)stop.events.push(item.event);
      else group.stops.push(makeStop(item.event));
    }
    groups.push(...windows.values());
    for(const group of groups){
      const width=group.end-group.start;
      group.uncertain=group.dateUncertain||group.stops.length>1;
      if(group.uncertain)continue;
      // A year-only record must not flatten all the reliably dated months
      // within that year into a single ambiguous block. Prefer the narrower
      // evidence and keep the broader conflicting window as a listed stop.
      group.uncertain=groups.some(other=>other!==group&&!other.dateUncertain&&
        other.start<=group.end&&other.end>=group.start&&other.end-other.start<=width&&
        other.stops.some(s=>s.placeId!==group.stops[0].placeId));
    }
  }
  const legs=[],lanes=new Map();
  let previous=-1;
  for(let i=0;i<groups.length;i++){
    const b=groups[i];
    if(b.uncertain||b.stops.length!==1)continue;
    if(previous<0){previous=i;continue;}
    const j=previous,a=groups[j];
    // Two compatible records at the same place can overlap. They still do
    // not establish a route to a different overlapping location.
    if(!novel&&a.end>=b.start){
      if(a.stops[0].placeId===b.stops[0].placeId&&b.end>=a.end)previous=i;
      continue;
    }
    previous=i;
    const from=a.stops[0],to=b.stops[0];
    if(from.placeId===to.placeId||from.place.anchor.lat===to.place.anchor.lat&&from.place.anchor.lon===to.place.anchor.lon)continue;
    const ids=[from.placeId,to.placeId].sort(),pair=ids.join('|');
    const occurrence=lanes.get(pair)??0;
    lanes.set(pair,occurrence+1);
    // Opposite/repeated movements take different curved lanes instead of
    // hiding each other. The lane depends on the full itinerary, not playback.
    const lane=(occurrence%2===0?1:-1)*(Math.floor(occurrence/2)+.55)*(from.placeId===ids[0]?1:-1);
    legs.push({from,to,fromIndex:j,toIndex:i,skipped:i-j-1,lane,progress:i/Math.max(1,groups.length-1)});
  }
  return {groups,legs,undated:valid.length-groups.reduce((n,g)=>n+g.stops.reduce((s,p)=>s+p.events.length,0),0)};
}

// Only connect successive, unambiguous year groups. Multiple stops in one year
// and approximate or overlapping periods cannot establish an order for a line.
export function getTrajectory(activities) {
  const years = new Map();
  for (const event of activities) {
    const {startYear, endYear, precision} = event.activityTime ?? event.time;
    if (!Number.isInteger(startYear)) continue;
    if (!years.has(startYear)) years.set(startYear, {year:startYear, latest:startYear, uncertain:false, places:new Map()});
    const group = years.get(startYear);
    group.places.set(event.placeId, event.place);
    group.latest = Math.max(group.latest, endYear);
    group.uncertain ||= precision === 'approximate' || Boolean((event.activityTime ?? event.time).inferredWindow);
  }
  const ordered = [...years.values()].sort((a,b) => a.year - b.year);
  const segments = [];
  for (let index = 1; index < ordered.length; index++) {
    const from = ordered[index - 1];
    const to = ordered[index];
    const [origin] = from.places.values();
    const [destination] = to.places.values();
    if (!from.uncertain && !to.uncertain && from.latest < to.year &&
        from.places.size === 1 && to.places.size === 1 && origin.id !== destination.id) {
      segments.push([origin.anchor, destination.anchor]);
    }
  }
  return segments;
}

// Chapter order is narrative order, not a reconstruction of actual travel.
export function getNovelTrajectory(activities) {
  const chapters = new Map();
  for (const event of activities) {
    if (!Number.isInteger(event.chapter)) continue;
    if (!chapters.has(event.chapter)) chapters.set(event.chapter,new Map());
    chapters.get(event.chapter).set(event.placeId,event.place);
  }
  const groups = [...chapters].sort((a,b)=>a[0]-b[0]);
  const segments = [];
  for (let i=1;i<groups.length;i++) {
    const a=groups[i-1][1], b=groups[i][1];
    if (a.size!==1 || b.size!==1) continue;
    const [from]=a.values(), [to]=b.values();
    if (from.id!==to.id) segments.push([from.anchor,to.anchor]);
  }
  return segments;
}

// Expand a filtered set of records into mapped locations without changing the
// canonical event or asserting that a secondary association is its primary site.
export function associatedMapRecords(catalog, records) {
  const result = [];
  for (const event of records) {
    const places = new Map();
    if (event.place?.anchor) places.set(event.placeId, event.place);
    if (!isLiterary(event)) {
      for (const {place} of catalog.gazetteer.linksByEvent.get(event.id) ?? []) {
        if (place?.anchor) places.set(place.id, place);
      }
    }
    for (const [placeId, place] of places) {
      result.push(placeId === event.placeId ? event : {...event, placeId, place});
    }
  }
  return result;
}

// Person geography is broader than the dated timeline or attested trajectory.
export function personMapRecords(catalog, personId, datedRecords = null) {
  const records = catalog.eventsByPerson.get(personId) ?? [];
  const allowed = datedRecords && new Set(datedRecords.map(event => event.id));
  return associatedMapRecords(catalog, records.filter(event => !isLiterary(event) &&
    (!allowed || !Number.isInteger(event.time.startYear) || !Number.isInteger(event.time.endYear) || allowed.has(event.id))));
}
