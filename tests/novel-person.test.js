import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCatalog} from '../src/utils/catalog.js';
import {novelInput,isShaosong} from '../src/utils/novel.js';
import {getActivities,getNovelTrajectory} from '../src/utils/activities.js';
import {personHref} from '../src/utils/links.js';
const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
const c=createCatalog(novelInput(p));
test('all novel people have accessible profiles and attested map activities',()=>{
 for(const person of c.people){
  assert.ok(isShaosong(new URL(personHref(person.id),'https://example.com/').searchParams));
  const records=c.eventsByPerson.get(person.id)??[];
  const activities=getActivities(records,person.id);
  assert.equal(activities.length,records.filter(e=>e.participations.some(x=>x.personId===person.id&&x.presence==='attested'&&(x.activityPlace??e.place)?.anchor)).length);
  for(const segment of getNovelTrajectory(activities)) assert.ok(segment.every(a=>Number.isFinite(a.lat)&&Number.isFinite(a.lon)));
 }
 assert.ok(getActivities(c.eventsByPerson.get('shaosong-person-13'),'shaosong-person-13').length>0);
});
