import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createCatalog, dateText, SOURCE_TYPES} from '../src/utils/catalog.js';
import {searchCatalog} from '../src/search/index.js';
import {matchesTime, nearestHandle, nextPlaybackYear} from '../src/timeline/model.js';
import {clusterPoints} from '../src/map/clustering.js';

const paths = {
  events:'events/three-kingdoms',
  places:'geography/historical-places',
  modern:'geography/modern-places',
  people:'people/three-kingdoms',
  periods:'dynasties/periods',
};
const files = Object.fromEntries(await Promise.all(Object.entries(paths).map(async ([key, file]) => [
  key, JSON.parse(await readFile(new URL(`../data/${file}.json`, import.meta.url), 'utf8')),
])));
const catalog = createCatalog(files);

test('retains the original thirteen records and extends coverage through 280', () => {
  const originals = [
    'peach-oath', 'liu-bei-zhuo', 'liu-bei-pingyuan', 'liu-bei-xuzhou', 'battle-xiapi',
    'liu-bei-visits-zhuge', 'three-visits', 'battle-changban', 'borrow-arrows', 'battle-red-cliffs',
    'liu-bei-enthroned', 'sun-quan-e', 'sun-quan-jianye',
  ];
  const ids = new Set(catalog.events.map(event => event.id));
  for (const id of originals) assert.ok(ids.has(id), id);
  assert.equal(Math.min(...catalog.events.map(e => e.time.startYear)), 184);
  assert.equal(Math.max(...catalog.events.map(e => e.time.endYear)), 280);
});

test('catalog has unique, valid references and separates source nature from date and location precision', () => {
  for (const list of [files.events, files.places, files.people, files.periods]) {
    assert.equal(new Set(list.map(item => item.id)).size, list.length);
  }
  for (const event of catalog.events) {
    const {id, time, geography} = event;
    assert.ok(event.place && event.period && event.people.length && event.people.every(Boolean), id);
    assert.ok([event.title, event.summary, event.detail, event.category, event.primarySource, event.reviewStatus, geography.note].every(Boolean), id);
    assert.ok(['regional', 'approximate', 'exact', 'literary'].includes(geography.precision), id);
    assert.ok(Number.isInteger(time.startYear) && Number.isInteger(time.endYear) && time.startYear <= time.endYear, id);
    assert.notEqual(time.startYear, 0, id);
    assert.notEqual(time.endYear, 0, id);
    assert.ok(['event', 'activity', 'duration'].includes(time.kind), id);
    assert.ok(['exact', 'approximate', 'range'].includes(time.precision), id);
    if (time.precision === 'range') assert.ok(time.startYear < time.endYear, id);
    assert.ok(SOURCE_TYPES.includes(event.sourceType), id);
    assert.ok(event.references.length && event.references.every(ref => ref.label && new URL(ref.url).protocol === 'https:'), id);
  }
  assert.ok(catalog.places.some(place => place.candidates.length > 1));
  for (const place of catalog.places) {
    for (const point of [place.anchor, ...place.candidates]) {
      assert.ok(Number.isFinite(point.lat) && Math.abs(point.lat) <= 90);
      assert.ok(Number.isFinite(point.lon) && Math.abs(point.lon) <= 180);
    }
  }
  for (const modern of catalog.modern) {
    assert.ok((modern.historicalPlaceIds ?? []).every(id => catalog.places.some(place => place.id === id)));
  }
});

test('time matching includes sustained activities and uses inclusive bounds', () => {
  const byId = id => catalog.events.find(event => event.id === id);
  const activity = byId('zhuge-hanzhong');
  const battle = byId('battle-red-cliffs');
  const duration = byId('han-court-in-xu');
  assert.equal(matchesTime(activity, {mode:'year',start:234,end:234}), true);
  assert.equal(matchesTime(activity, {mode:'year',start:235,end:235}), false);
  assert.equal(matchesTime(duration, {mode:'range',start:197,end:205}), true);
  assert.equal(matchesTime(battle, {mode:'range',start:208,end:220}), true);
  assert.equal(matchesTime(battle, {mode:'through',start:184,end:207}), false);
  assert.equal(matchesTime(battle, {mode:'through',start:184,end:208}), true);
  assert.equal(matchesTime(battle, {mode:'range',start:184,end:280,periodId:'three-kingdoms'}), false);
  assert.equal(dateText(byId('three-visits').time), '约 207 年');
  assert.equal(dateText(activity.time), '227—234 年');
  assert.equal(nextPlaybackYear(-1), 1);
  assert.equal(nearestHandle(184, 208, 208), 'start');
  assert.equal(nearestHandle(220, 208, 208), 'end');
});

test('search finds historical names, modern names, personal aliases and text', () => {
  assert.equal(searchCatalog(catalog,'建业')[0].data.id, 'jianye');
  assert.equal(searchCatalog(catalog,' 孔 明 ')[0].data.name, '诸葛亮');
  assert.equal(searchCatalog(catalog,'武昌区')[0].kind, 'modern');
  assert.equal(searchCatalog(catalog,'古邳镇')[0].kind, 'modern');
  assert.equal(searchCatalog(catalog,'草船借箭')[0].kind, 'event');
  assert.ok(searchCatalog(catalog,'南阳').some(item => item.data.id === 'longzhong'));
  assert.deepEqual(searchCatalog(catalog,'不存在的测试地名'), []);
});

test('screen clustering handles nearby points across bin edges and separates them when zoomed', () => {
  const points = [{x:-1,y:4}, {x:1,y:5}, {x:49,y:4}, {x:2,y:41}];
  const overview = clusterPoints(points, 20);
  assert.deepEqual(overview.map(group => group.items.length), [2,1,1]);
  const close = clusterPoints(points.map(point => ({x:point.x*16, y:point.y*16})), 20);
  assert.equal(close.length, points.length);
});
