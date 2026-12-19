import {placeSubtitle} from '../utils/local-places.js';
const normalize = value => String(value??'').normalize('NFKC').toLowerCase().replace(/\s+/g, '');

function matchScore(fields, query) {
  let best = 0;
  for (const field of fields) {
    const text = normalize(field);
    if (text === query) return 3;
    if (text.startsWith(query)) best = Math.max(best, 2);
    else if (text.includes(query)) best = Math.max(best, 1);
  }
  return best;
}

export const placeTitle = place => place.parentPlaceId ? (place.sceneName ?? place.ancientName) : (place.groupName ?? place.ancientName);

// Use explicit parent IDs, never infer relationships from names or distance.
export function groupPlaceRows(places, allPlaces = places) {
  const index = new Map(allPlaces.map(place => [place.id, place]));
  const groups = new Map();
  for (const place of places) {
    const parent = index.get(place.parentPlaceId) ?? place;
    if (!groups.has(parent.id)) groups.set(parent.id,{parent, children:[]});
    if (place.id !== parent.id) groups.get(parent.id).children.push(place);
  }
  return [...groups.values()];
}

export function searchCatalog(catalog, text, ancientOnly = false) {
  const query = normalize(text);
  if (!query) return [];
  const results = [];
  function add(kind, data, title, subtitle, fields) {
    const score = matchScore(fields, query);
    if (score) results.push({kind, data, title, subtitle, score});
  }
  const places = [...catalog.places,...(catalog.importedPlaces??[]),...(catalog.gazetteer?.indexedNames??[])];
  for (const {parent,children} of groupPlaceRows(places)) {
    const parentScore = matchScore(placeFields(parent),query);
    const matches = children.map(data=>({data,score:matchScore(placeFields(data),query)}));
    const included = matches.filter(item=>parentScore || item.score).sort((a,b)=>b.score-a.score);
    const score = Math.max(parentScore,...included.map(item=>item.score));
    if (!score) continue;
    const sub = parent.mentions && !catalog.places.includes(parent) ? '原文提及 · 待核' :
      catalog.world==='shaosong'&&!parent.localPlace ? '' : placeSubtitle(parent);
    const result = {kind:'ancient',data:parent,title:placeTitle(parent),
      subtitle:children.length ? `${children.length} 处子地点` : sub, score};
    if(children.length) {
      result.isParent=true;
      result.children=included.map(({data,score})=>({kind:'ancient',data,title:data.sceneName??data.ancientName,
        subtitle:catalog.world==='shaosong'||data.anchor?'':'位置待考',score,isChild:true,parentId:parent.id}));
      // Enter goes to an exact child match, except when the parent itself matches.
      result.preferredChild = parentScore===3 ? null : result.children.find(item=>item.score===3);
    }
    results.push(result);
  }
  if (!ancientOnly) {
    for (const place of catalog.modern) add('modern', place, place.name, '现代地图定位', [place.name, ...place.aliases]);
    for (const person of catalog.people) add('person', person, person.name, catalog.world === 'shaosong' ? '《绍宋》人物档案' : '相关历史记录', [person.name, ...person.aliases]);
    for (const event of catalog.records ?? catalog.events) {
      if (catalog.chapterLimit && event.chapter > catalog.chapterLimit) continue;
      add('event', event, event.title, event.place.ancientName, [event.title, event.summary, event.detail,catalog.textIndex?.get(event.id)]);
    }
  }
  // Limit top-level hits, not child rows: a city must not lose scenes to the 12-hit cap.
  return results.sort((a,b) => b.score - a.score).slice(0,12)
    .flatMap(result=>[result,...(result.children??[])]);
}
export function placeFields(place) {
  return [place.ancientName,place.groupName,place.sceneName,...(place.aliases??[]),...(place.candidates??[]).map(x=>x.name),
    ...(place.gazetteer?.modern??[]).map(x=>x.name),place.localPlace?.modern_location??''];
}
export function matchesPlaceQuery(place,text,parent) {
  return !normalize(text)||matchScore([...placeFields(place),...(parent?placeFields(parent):[])],normalize(text))>0;
}
