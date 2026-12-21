import {paragraphHref} from './sgz.js';
import {addAdministrative} from './administrative.js';

const base = new URL('../../data/gazetteer/', import.meta.url);

export const placeHref = id => `./?place=${encodeURIComponent(id)}`;

export function gazetteerReference(paragraphId, label) {
  const volume = Number(paragraphId.slice(5,7));
  return {label:label ?? `《三国志》卷${volume} · ${paragraphId.includes('-n') ? '裴注' : '正文'}`,
    locator:paragraphId,url:paragraphHref(volume,paragraphId),internal:true};
}

export function addGazetteer(catalog, review, mentions, coverage) {
  const places = new Map(catalog.places.map(place => [place.id, place]));
  const reviewed = [];
  for (const entry of review.places) {
    const existing = places.get(entry.id);
    const place = existing ?? {id:entry.id, ancientName:entry.name, aliases:[], region:entry.region, evidence:[], candidates:[],
      geographyStatus:'',anchor:entry.anchor,precision:entry.precision};
    place.aliases = [...new Set([...place.aliases, ...entry.aliases])];
    place.gazetteer = {...entry, records:[], sources:entry.references.map(ref => ref.paragraphId ?
      gazetteerReference(ref.paragraphId, ref.locator) : {...review.sources[ref.source], locator:ref.locator})};
    if (!existing) {
      catalog.places.push(place);
      places.set(place.id, place);
    }
    reviewed.push(place);
  }

  const recordsByPlace = new Map();
  const linksByEvent = new Map();
  function addLink(event, place, role) {
    if (!linksByEvent.has(event.id)) linksByEvent.set(event.id, []);
    const links = linksByEvent.get(event.id);
    if (!links.some(link => link.place.id === place.id && link.role === role)) links.push({place,role});
  }
  function associate(id, event, role) {
    const place = places.get(id);
    if (!place || !event) return;
    if (event.kind === 'historical' && role !== '地图关联地点') addLink(event, place, role);
    if (!recordsByPlace.has(id)) recordsByPlace.set(id, new Map());
    const records = recordsByPlace.get(id);
    if (!records.has(event.id)) records.set(event.id,{event, roles:new Set()});
    records.get(event.id).roles.add(role);
  }
  for (const event of catalog.records) {
    if (event.placeId) associate(event.placeId, event, '地图关联地点');
    for (const witness of event.originalEvidence ?? []) {
      for (const location of witness.locations) {
        if (location.placeId) associate(location.placeId, event, location.role);
      }
    }
  }
  for (const link of review.eventLinks) {
    const event = catalog.eventIndex.get(link.eventId);
    const place = places.get(link.placeId);
    associate(link.placeId, event, link.role);
    if (link.map) {
      if (event.kind === 'historical' && event.placeId && event.placeId !== place.id) {
        const previous = places.get(event.placeId);
        if (previous) addLink(event, previous, '地图关联地点');
      }
      event.placeId = place.id;
      event.place = place;
      event.geography = {
        precision:place.precision,
        note:place.anchor ? `${link.role} · ${place.gazetteer.anchor?.label ?? '区域参照'}。古代事件确址待考。` :
          `${link.role} · 历史地点已关联，坐标待考。`,
      };
    }
    addLink(event, place, link.role);
  }

  const indexedNames = [];
  for (const entry of mentions) {
    const place = places.get(entry.placeId);
    if (place) {
      place.aliases = [...new Set([...place.aliases, ...entry.forms])];
      place.mentions = entry;
    } else {
      const candidate = {id:entry.id, ancientName:entry.name, aliases:entry.forms, candidates:[], evidence:[],
        geographyStatus:'《三国志》地名提及线索，待核原文语义、同名地点和坐标。',anchor:null, mentions:entry};
      indexedNames.push(candidate);
      places.set(candidate.id, candidate);
    }
  }
  for (const place of reviewed) place.gazetteer.records = [...(recordsByPlace.get(place.id)?.values() ?? [])];
  catalog.gazetteer = {places, reviewed, indexedNames, recordsByPlace, linksByEvent, coverage};
  return catalog;
}

export async function loadGazetteer(catalog) {
  const [review, mentions, coverage, administrative] = await Promise.all(['review','mentions','coverage','administrative'].map(async key => {
    const response = await fetch(new URL(key + '.json',base),{cache:'no-cache'});
    if (!response.ok) throw new Error(`Gazetteer ${key} HTTP ${response.status}`);
    return response.json();
  }));
  return addAdministrative(addGazetteer(catalog, review, mentions, coverage),administrative);
}
