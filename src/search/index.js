const normalize = value => value.normalize('NFKC').toLowerCase().replace(/\s+/g, '');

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

export function searchCatalog(catalog, text, ancientOnly = false) {
  const query = normalize(text);
  if (!query) return [];
  const results = [];
  function add(kind, data, title, subtitle, fields) {
    const score = matchScore(fields, query);
    if (score) results.push({kind, data, title, subtitle, score});
  }
  for (const place of catalog.places) {
    add('ancient', place, place.ancientName, place.gazetteer?.kind ?? place.candidates[0]?.name ?? '位置待考', [
      place.ancientName, ...place.aliases, ...place.candidates.map(candidate => candidate.name),
      ...(place.gazetteer?.modern ?? []).map(item => item.name),
    ]);
  }
  if (ancientOnly) {
    for (const place of catalog.gazetteer?.indexedNames ?? []) {
      add('ancient',place,place.ancientName,'原文提及 · 待核',[place.ancientName,...place.aliases]);
    }
    return results.sort((a,b) => b.score - a.score).slice(0,12);
  }
  for (const place of catalog.modern) add('modern', place, place.name, '现代地图定位', [place.name, ...place.aliases]);
  for (const person of catalog.people) add('person', person, person.name, '相关历史记录', [person.name, ...person.aliases]);
  for (const event of catalog.records ?? catalog.events) {
    add('event', event, event.title, event.place.ancientName, [event.title, event.summary, event.detail]);
  }
  return results.sort((a,b) => b.score - a.score).slice(0, 12);
}
