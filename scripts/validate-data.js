import {readFile} from 'node:fs/promises';
import {resolve, sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {DATASETS, SOURCE_TYPES} from '../src/utils/catalog.js';

export async function readDatasets(directory = new URL('../data/', import.meta.url)) {
  return Object.fromEntries(await Promise.all(Object.entries(DATASETS).map(async ([key, file]) => [
    key, JSON.parse(await readFile(new URL(`${file}.json`, directory), 'utf8')),
  ])));
}

const titleKey = text => typeof text === 'string' ? text.normalize('NFKC').replace(/[^\p{L}\p{N}]/gu,'').toLowerCase() : '';

function bigrams(title) {
  return new Set(Array.from({length:Math.max(0,title.length - 1)}, (_,index) => title.slice(index,index+2)));
}

function similarity(left, right) {
  const a = bigrams(left), b = bigrams(right);
  const intersection = [...a].filter(value => b.has(value)).length;
  return intersection / (a.size + b.size - intersection || 1);
}

export function findDuplicates(records) {
  const names = records.map(record => titleKey(record.title));
  const duplicates = [];
  for (let i = 0; i < records.length; i++) {
    for (let j = i + 1; j < records.length; j++) {
      const a = records[i], b = records[j];
      if (!a.time || !b.time || !names[i] || !names[j]) continue;
      if (a.time.startYear > b.time.endYear || b.time.startYear > a.time.endYear) continue;
      if (names[i] === names[j]) {
        duplicates.push({left:a.id, right:b.id, reason:'同时间段标题重复'});
      } else if (a.placeId === b.placeId && similarity(names[i],names[j]) >= .66) {
        duplicates.push({left:a.id, right:b.id, reason:'同地同时段的标题高度相似'});
      }
    }
  }
  return duplicates;
}

const required = value => typeof value === 'string' && value.trim().length > 0;
const year = value => Number.isInteger(value) && value !== 0;
const point = value => value && Number.isFinite(value.lat) && Number.isFinite(value.lon) &&
  Math.abs(value.lat) <= 90 && Math.abs(value.lon) <= 180;

function secureUrl(value) {
  try { return new URL(value).protocol === 'https:'; } catch { return false; }
}

function countBy(items, field) {
  const counts = new Map();
  for (const item of items) {
    const key = field(item);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Object.fromEntries(counts);
}

export function validateData(data) {
  const {events, places, modern, people, periods, polities, sources, literature, relationships} = data;
  const issues = [];
  const require = (check, message) => { if (!check) issues.push(message); };
  const collections = {events, places, modern, people, periods, polities, works:sources?.works,
    documents:sources?.documents, stories:literature?.stories, chapters:literature?.chapters,
    parallels:literature?.parallels, participations:relationships?.participations, personRelationships:relationships?.relationships};
  for (const [name,items] of Object.entries(collections)) require(Array.isArray(items), `${name} 应为数组`);
  if (issues.length) return {issues, duplicateCandidates:[], counts:{}};
  function index(name, records) {
    const result = new Map();
    for (const record of records) {
      require(typeof record.id === 'string' && /^[a-z0-9][a-z0-9-]*$/i.test(record.id), `${name} ID 无效 ${record.id}`);
      require(!result.has(record.id), `${name} ID 重复 ${record.id}`);
      result.set(record.id,record);
    }
    return result;
  }
  const allRecords = [...events,...literature.stories];
  const subjects = index('记录', allRecords);
  const historical = new Set(events.map(event => event.id));
  const stories = new Set(literature.stories.map(story => story.id));
  const locations = index('地点', places);
  const persons = index('人物', people);
  const eras = index('时期', periods);
  const states = index('政权', polities);
  const works = index('作品', sources.works);
  const documents = index('来源', sources.documents);
  index('参与关系', relationships.participations);
  index('人物关系', relationships.relationships);
  index('文学对照', literature.parallels);

  function refs(citations, label, type) {
    require(Array.isArray(citations) && citations.length > 0, `${label} 缺少来源`);
    const seen = new Set();
    for (const citation of Array.isArray(citations) ? citations : []) {
      const document = documents.get(citation.sourceId);
      require(document && required(citation.locator), `${label} 引用无法解析或缺段落 ${citation.sourceId}`);
      const kind = works.get(document?.workId)?.kind;
      if (type === 'historical') require(kind && !['文学演义','民间传说','地理参考'].includes(kind), `${label} 引入非史事证据`);
      if (type === 'literary') require(document?.workId === literature.workId, `${label} 缺对应小说章回`);
      const key = `${citation.sourceId}|${citation.locator}`;
      require(!seen.has(key), `${label} 重复引用 ${citation.sourceId}`);
      seen.add(key);
    }
  }

  for (const work of sources.works) {
    require(required(work.title) && required(work.edition) && secureUrl(work.url), `${work.id} 作品元数据不完整`);
    require([...SOURCE_TYPES,'地理参考'].includes(work.kind), `${work.id} 史料性质无效`);
  }
  for (const document of sources.documents) {
    require(works.has(document.workId) && required(document.label) && secureUrl(document.url), `${document.id} 来源元数据不完整`);
  }
  for (const era of periods) {
    require(required(era.label) && year(era.startYear) && year(era.endYear) && era.startYear <= era.endYear, `${era.id} 时期无效`);
  }
  for (const state of polities) require(required(state.label), `${state.id} 政权缺名称`);

  for (const place of places) {
    require(required(place.ancientName) && required(place.region) && required(place.geographyStatus), `${place.id} 地点字段不完整`);
    require(place.anchor === null ? place.precision === 'unknown' : point(place.anchor) &&
      ['regional','approximate','exact'].includes(place.precision), `${place.id} 锚点或精度不一致`);
    require(Array.isArray(place.aliases) && Array.isArray(place.candidates) && Array.isArray(place.evidence), `${place.id} 地点数组无效`);
    for (const candidate of place.candidates ?? []) {
      require(required(candidate.name) && required(candidate.note), `${place.id} 候选地缺说明`);
      if (candidate.lon !== undefined || candidate.lat !== undefined) require(point(candidate), `${place.id} 候选地坐标无效`);
    }
    for (const evidence of place.evidence ?? []) {
      require(documents.has(evidence.sourceId) && required(evidence.method) && required(evidence.note), `${place.id} 地理核对依据不完整`);
    }
  }
  for (const place of modern) {
    require(point(place) && place.historicalPlaceIds?.every(id => locations.has(id)) !== false, `${place.name} 现代地名索引无效`);
  }
  const personNames = new Set();
  for (const person of people) {
    require(required(person.name) && Array.isArray(person.aliases), `${person.id} 人物字段不完整`);
    require(!personNames.has(person.name) || required(person.disambiguation), `${person.id} 同名人物缺消歧说明`);
    personNames.add(person.name);
    if (person.bio) refs(person.citations,person.id,'historical');
  }

  const attached = new Set();
  const attachedPeople = new Set();
  const edgeKeys = new Set();
  for (const edge of relationships.participations) {
    const key = `${edge.subjectId}|${edge.personId}`;
    require(!edgeKeys.has(key), `${edge.id} 重复参与边`);
    edgeKeys.add(key);
    require(subjects.has(edge.subjectId) && persons.has(edge.personId), `${edge.id} 参与边指向不存在的实体`);
    require(edge.context === (historical.has(edge.subjectId) ? 'historical' : 'literary'), `${edge.id} 参与边跨语境`);
    require(['attested','unspecified'].includes(edge.presence) &&
      (edge.context !== 'literary' || edge.presence === 'unspecified'), `${edge.id} 在地依据无效`);
    attached.add(edge.subjectId);
    attachedPeople.add(edge.personId);
  }
  for (const edge of relationships.relationships) {
    require(persons.has(edge.fromPersonId) && persons.has(edge.toPersonId) &&
      edge.fromPersonId !== edge.toPersonId && required(edge.type), `${edge.id} 人物关系无效`);
    refs(edge.citations,edge.id,'historical');
  }

  const reviews = new Set(['原典定位','史料存异','复核通过','待核查']);
  for (const event of allRecords) {
    const h = historical.has(event.id);
    const place = locations.get(event.placeId);
    require([event.title,event.summary,event.detail,event.category,event.geography?.note].every(required), `${event.id} 条目字段不完整`);
    const {startYear,endYear,precision,kind} = event.time ?? {};
    require(year(startYear) && year(endYear) && startYear <= endYear &&
      ['exact','approximate','range'].includes(precision) && ['event','duration','activity'].includes(kind) &&
      (startYear !== endYear) === (precision === 'range'), `${event.id} 时间字段无效`);
    const era = eras.get(event.periodId);
    require(era && startYear >= era.startYear && startYear <= era.endYear, `${event.id} 起始年与时期不一致`);
    require(place && (h ? place.anchor === null ? event.geography?.precision === 'unknown' :
      ['regional','approximate','exact'].includes(event.geography?.precision) : event.geography?.precision === 'literary'),
      `${event.id} 地点或地理精度不一致`);
    require(attached.has(event.id), `${event.id} 缺参与人物`);
    require(h ? reviews.has(event.reviewStatus) : event.reviewStatus === '文学文本核对', `${event.id} 审核状态无效`);
    require(Array.isArray(event.polityIds) && (h ? event.polityIds.length > 0 && event.polityIds.every(id => states.has(id)) :
      !event.polityIds.length), `${event.id} 政权引用无效`);
    refs(event.citations,event.id,h ? 'historical' : 'literary');
    if (event.reviewStatus === '史料存异') require(event.accounts?.length, `${event.id} 缺结构化异说`);
    for (const account of event.accounts ?? []) {
      require(required(account.description), `${event.id} 异说缺文本`);
      refs(account.citations,event.id+' 异说','historical');
    }
  }
  const chapterIds = new Set();
  for (const [index,chapter] of literature.chapters.entries()) {
    require(chapter.number === index + 1 && documents.get(chapter.sourceId)?.workId === literature.workId &&
      !chapterIds.has(chapter.sourceId), `章回 ${chapter.number} 编号或引用无效`);
    chapterIds.add(chapter.sourceId);
  }
  require(literature.chapters.length === 120, '章回目录应覆盖 120 回');
  for (const pair of literature.parallels) {
    require(historical.has(pair.historicalEventId) && stories.has(pair.storyId) && required(pair.note),
      `${pair.id} 正史和文学对照无效`);
    if (pair.citations) refs(pair.citations,pair.id,'historical');
  }

  const duplicateCandidates = [...findDuplicates(events), ...findDuplicates(literature.stories)];
  const storyChapters = new Set(literature.stories.flatMap(story => story.citations.map(cite => cite.sourceId)));
  const coverage = new Set();
  for (const event of events) {
    if (!event.time) continue;
    for (let y = Math.max(184,event.time.startYear); y <= Math.min(280,event.time.endYear); y++) coverage.add(y);
  }
  return {
    issues, duplicateCandidates,
    counts:{
      historicalEvents:events.length, stories:literature.stories.length, people:people.length, peopleWithBiography:people.filter(p => p.bio).length,
      peopleWithRecords:attachedPeople.size, places:places.length, placesWithAnchor:places.filter(p => p.anchor).length,
      unlocatedPlaces:places.filter(p => !p.anchor).map(p => p.id), geographicalChecks:places.filter(p => p.evidence.length || p.countyTimeReviewed).length,
      primaryCitationWorks:countBy(events,event => documents.get(event.citations?.[0]?.sourceId)?.workId ?? 'missing'),
      historicalWorksUsed:countBy(events.flatMap(event => [...(event.citations ?? []),...(event.accounts ?? []).flatMap(a => a.citations)]),
        citation => documents.get(citation.sourceId)?.workId ?? 'missing'),
      sources:sources.documents.length, chapters:literature.chapters.length, chaptersWithStory:storyChapters.size,
      participations:relationships.participations.length, attestedPresences:relationships.participations.filter(edge => edge.presence === 'attested').length,
      personRelationships:relationships.relationships.length, comparisons:literature.parallels.length,
      annualCoverage:coverage.size, annualWindow:97,
      category:countBy(events,event => event.category), review:countBy(events,event => event.reviewStatus),
      geography:countBy(places,place => place.precision),
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , flag, directory] = process.argv;
  if (flag && (flag !== '--data-dir' || !directory)) {
    throw new Error('用法 node scripts/validate-data.js [--data-dir 路径]');
  }
  const report = validateData(await readDatasets(directory ? pathToFileURL(resolve(directory) + sep) : undefined));
  console.log(JSON.stringify(report,null,2));
  if (report.issues.length || report.duplicateCandidates.length) process.exitCode = 1;
}
