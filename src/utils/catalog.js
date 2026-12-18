import {isShaosong, novelInput} from './novel.js';
import {addGazetteer} from './gazetteer.js';
import {addSgz, readSgz} from './sgz.js';
import {loadGazetteer} from './gazetteer.js';

export const SOURCE_TYPES = [
  '正史', '其他历史文献', '地方志', '野史与笔记', '文学演义', '民间传说',
];

export const DATASETS = {
  events: 'events/three-kingdoms',
  places: 'places/three-kingdoms',
  modern: 'geography/modern-places',
  people: 'people/three-kingdoms',
  periods: 'dynasties/periods',
  polities: 'dynasties/polities',
  sources: 'sources/three-kingdoms',
  literature: 'literature/three-kingdoms',
  relationships: 'relationships/three-kingdoms',
};

export const isLiterary = event => event.kind === 'literary';

export function yearText(year) {
  return year < 0 ? `前${-year}` : String(year);
}

export function dateText({startYear, endYear, precision, original, inferredWindow}) {
  if (startYear === null) return precision === 'sequence' ? '仅知先后' : '年代未详';
  if (['day','month'].includes(precision)) return `${yearText(startYear)} 年 · ${original}`;
  const start = yearText(startYear);
  if (inferredWindow && startYear !== endYear) return `${start}—${yearText(endYear)} 年间某时（推定）`;
  if (startYear !== endYear) return `${start}—${yearText(endYear)} 年`;
  return precision === 'approximate' ? `约 ${start} 年` : `${start} 年`;
}

const byId = items => new Map(items.map(item => [item.id, item]));

function groupBy(items, getKey) {
  const groups = new Map();
  for (const item of items) {
    const key = getKey(item);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return groups;
}

export function createCatalog({events, places, modern, people, periods, polities, sources, literature, relationships}) {
  const placeIndex = byId(places);
  const personIndex = byId(people);
  const periodIndex = byId(periods);
  const polityIndex = byId(polities);
  const works = byId(sources.works);
  const documents = byId(sources.documents);
  function resolveCitation(citation) {
    const document = documents.get(citation.sourceId);
    const work = works.get(document.workId);
    return {
      ...citation, url:document.url, workTitle:work.title, sourceType:work.kind,
      label:`《${work.title}》${document.label}`,
    };
  }
  const participantsBySubject = groupBy(relationships.participations, edge => edge.subjectId);
  function resolveEvent(event, kind) {
    const participations = (participantsBySubject.get(event.id) ?? []).map(edge => ({
      ...edge, person:personIndex.get(edge.personId),
    }));
    const references = event.citations.map(resolveCitation);
    return {
      ...event, kind, participations, references,
      sourceType:references[0].sourceType,
      place:placeIndex.get(event.placeId),
      period:periodIndex.get(event.periodId),
      people:participations.map(edge => edge.person),
      personIds:participations.map(edge => edge.personId),
      polities:event.polityIds.map(id => polityIndex.get(id)),
      accounts:event.accounts?.map(account => ({...account, references:account.citations.map(resolveCitation)})) ?? [],
    };
  }

  const historicalEvents = events.map(event => resolveEvent(event, 'historical'));
  const stories = literature.stories.map(story => resolveEvent(story, 'literary'));
  const records = [...historicalEvents, ...stories].sort((a,b) => a.time.startYear - b.time.startYear);
  const eventIndex = byId(records);
  const eventsByPerson = new Map();
  for (const event of records) {
    for (const person of event.people) {
      if (!eventsByPerson.has(person.id)) eventsByPerson.set(person.id, []);
      eventsByPerson.get(person.id).push(event);
    }
  }
  const parallels = new Map();
  for (const pair of literature.parallels) {
    const comparison = {...pair, historical:eventIndex.get(pair.historicalEventId),
      literary:eventIndex.get(pair.storyId), references:(pair.citations ?? []).map(resolveCitation)};
    for (const key of [pair.historicalEventId, pair.storyId]) {
      if (!parallels.has(key)) parallels.set(key, []);
      parallels.get(key).push(comparison);
    }
  }
  return {
    places, modern, people, periods, polities, historicalEvents, stories, events:records, eventIndex, personIndex, parallels,
    eventsByPerson,
    relationships:relationships.relationships.map(edge => ({
      ...edge, references:edge.citations.map(resolveCitation),
    })),
    chapters:literature.chapters.map(chapter => ({...chapter, reference:resolveCitation(chapter)})),
    resolveCitation,
  };
}

export async function loadCatalog({forceWorld}={}) {
  if (forceWorld==='shaosong'||isShaosong(new URLSearchParams(globalThis.location?.search ?? ''))) {
    const response = await fetch(new URL('../../data/novels/shaosong/project.json', import.meta.url));
    if (!response.ok) throw Error('绍宋数据加载失败');
    const project = await response.json();
    const catalog = createCatalog(novelInput(project));
    // Keep retired person deep links working without duplicating profiles,
    // trajectories, search results or participation records.
    for(const [oldId,id] of Object.entries(project.personRedirects??{})){
      const person=catalog.personIndex.get(id);
      if(person&&!catalog.personIndex.has(oldId))catalog.personIndex.set(oldId,person);
    }
    catalog.world = 'shaosong'; catalog.records = catalog.events;
    catalog.sgz = {profilesByPerson:new Map(),facts:{events:[]}};
    catalog.importedPlaces = [];
    return addGazetteer(catalog,{places:[],eventLinks:[]},[],{});
  }
  const datasets = Promise.all(Object.entries(DATASETS).map(async ([key, file]) => {
    const response = await fetch(new URL(`../../data/${file}.json`, import.meta.url),{cache:"no-cache"});
    if (!response.ok) throw new Error(`${file} HTTP ${response.status}`);
    return [key, await response.json()];
  }));
  const sourceFiles = Promise.all(
    ['manifest','profiles','events','profile-evidence','section-review','relationships'].map(readSgz));
  const [entries, source] = await Promise.all([datasets,sourceFiles]);
  return loadGazetteer(addSgz(createCatalog(Object.fromEntries(entries)), ...source));
}
