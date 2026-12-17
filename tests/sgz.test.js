import test from 'node:test';
import assert from 'node:assert/strict';
import {readDatasets} from '../scripts/validate-data.js';
import {readSgzData,verifySgz} from '../scripts/validate-sgz.js';
import {createCatalog,dateText} from '../src/utils/catalog.js';
import {addSgz} from '../src/utils/sgz.js';
import {searchCatalog} from '../src/search/index.js';
import {getActivities,getTrajectory} from '../src/utils/activities.js';

const legacy = await readDatasets();
const sgz = await Promise.all(['manifest','profiles','events','profile-evidence','section-review','relationships'].map(readSgzData));
const catalog = addSgz(createCatalog(legacy),...sgz);

test('checks pinned corpus, biographies, old IDs, quotations and duplicate candidates',async () => {
  const result = await verifySgz();
  assert.deepEqual(result.problems,[]);
  assert.deepEqual(result.candidates,[]);
  const published = await readSgzData('coverage');
  assert.deepEqual(result.stats,published);
  assert.equal(published.volumes,65);
  assert.equal(published.primarySubjects,published.primaryProfiles);
  assert.ok(published.readThroughBiographies < published.biographiesWithExtraction);
  assert.ok(published.biographiesWithExtraction < published.primaryProfiles);
  assert.equal(result.stats.reviewedLegacyPeople,191);
});

test('keeps multi-paragraph annotations and body evidence separate',async () => {
  const volume = await readSgzData('corpus/35');
  const passage = volume.paragraphs.find(p => p.notes.some(note => note.text.startsWith('先帝慮漢、賊不兩立')));
  assert.ok(passage);
  assert.equal(passage.body,'');
  assert.equal(passage.notes[0].continuation,true);
  const first = await readSgzData('corpus/01');
  assert.ok(first.paragraphs[0].body.includes('嵩生太祖'));
  assert.ok(!first.paragraphs[0].body.includes('一名吉利'));
  assert.ok(first.paragraphs[0].notes[0].text.includes('一名吉利'));
});

test('preserves legacy events and unifies the source accounts of Changban', () => {
  for (const event of [...legacy.events,...legacy.literature.stories]) assert.ok(catalog.eventIndex.has(event.id));
  const legacyEvent = catalog.eventIndex.get('battle-changban');
  assert.equal(legacyEvent.originalEvidence.length,2);
  assert.deepEqual(legacyEvent.originalEvidence.map(e => e.citation.volume),[32,36]);
  assert.equal(legacyEvent.personIds.filter(id => id === 'person-9').length,1);
});

test('unplaced and undated events remain discoverable without artificial dates or pins', () => {
  const event = searchCatalog(catalog,'关羽曾受箭伤并请医治')[0].data;
  assert.equal(event.id,'sgz-guan-yu-wound');
  assert.equal(event.time.startYear,null);
  assert.equal(event.place.anchor,null);
  assert.equal(dateText(event.time),'年代未详');
  assert.ok(catalog.eventsByPerson.get('person-2').includes(event));
  assert.ok(!catalog.events.includes(event));
  assert.ok(!getActivities(catalog.eventsByPerson.get('person-2'),'person-2').some(e => e.id === event.id));
  const date = catalog.eventIndex.get('sgz-cao-pi-burial').time;
  assert.equal(date.precision,'day');
  assert.equal(date.original,'黄初七年六月戊寅');
  assert.match(dateText(date),/226 年.*六月戊寅/);
  const death = catalog.eventIndex.get('sgz-lu-xun-dies');
  assert.equal(death.time.startYear,245);
  assert.deepEqual(death.originalEvidence.map(item => [item.citation.volume,item.time.startYear]),[[58,null],[47,245]]);
});

test('supports partial presence years and bibliographic relations', () => {
  const visits = getActivities(catalog.eventsByPerson.get('person-9'),'person-9');
  const hanzhong = visits.find(event => event.id === 'zhuge-hanzhong');
  assert.equal(hanzhong.activityTime.startYear,227);
  assert.equal(hanzhong.activityTime.endYear,227);
  const points = [{placeId:'a',place:{id:'a',anchor:{lat:20,lon:30}},time:{startYear:null,endYear:null,precision:'sequence'}}];
  assert.deepEqual(getTrajectory(points),[]);
  const adoption = catalog.relationships.find(edge => edge.type === '养父子');
  assert.equal(adoption.toPersonId,'sgz-b35-02');
  assert.ok(adoption.references[0].url.includes('sgz-v35-p0039'));
});

test('卷五同一史事分别保留正文、裴注引书和裴氏按语的引用', () => {
  const event = catalog.eventIndex.get('sgz-zhen-empress-dies-221');
  assert.equal(event.reviewStatus,'史料存异');
  assert.equal(event.accounts.length,3);
  const [body,wei,pei] = event.accounts.map(account => account.references[0]);
  assert.ok(body.url.endsWith('#sgz-v05-p0010'));
  assert.ok(wei.url.endsWith('#sgz-v05-p0010-n01'));
  assert.equal(pei.url,wei.url);
  assert.match(wei.label,/裴松之注引《魏书》/);
  assert.match(pei.label,/ · 裴松之按语$/);
  assert.notEqual(wei.locator,pei.locator);
});
