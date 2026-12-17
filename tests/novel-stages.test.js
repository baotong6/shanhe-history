import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {historyStages,novelStages} from '../src/timeline/stages.js';
import {createCatalog} from '../src/utils/catalog.js';
import {novelInput,isShaosong} from '../src/utils/novel.js';
import {addGazetteer} from '../src/utils/gazetteer.js';
test('绍宋独立目录与引用完整',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 assert.equal(historyStages.filter(s=>s.available).length,1);
 assert.equal(novelStages.find(s=>s.id==='shaosong').available,true);
 assert.equal(p.chapters.length,91);
 const c=createCatalog(novelInput(p)); c.records=c.events;
 addGazetteer(c,{places:[],eventLinks:[]},[],{});
 assert.equal(c.events.length,211);
 assert.equal(new Set(c.events.map(e=>e.id)).size,211);
 for(const e of c.events){assert.ok(e.place&&e.period&&e.references.length);assert.ok(e.people.every(Boolean));assert.ok(e.chapter<=91);assert.equal(e.kind,'literary');}
 assert.ok(isShaosong(new URLSearchParams('event=shaosong-event-001')));
 assert.ok(!isShaosong(new URLSearchParams('event=peach-oath')));
});
test('绍宋所有已录事件均有有效地理锚点及说明',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const places=new Map(p.places.map(x=>[x.id,x]));
 for(const e of p.events){const x=places.get(e.placeId);assert.ok(x?.anchor,e.title);assert.ok(Number.isFinite(x.anchor.lat)&&Math.abs(x.anchor.lat)<=90);assert.ok(Number.isFinite(x.anchor.lon)&&Math.abs(x.anchor.lon)<=180);assert.ok(x.geographyStatus);assert.notEqual(e.geography.precision,'unknown');}
});

test('绍宋第二卷保持全局章回编号、独立卷次和出处',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const c=createCatalog(novelInput(p));
 assert.deepEqual(c.chapters.slice(86).map(x=>[x.number,x.volume,x.volumeChapter]),[[87,2,1],[88,2,2],[89,2,3],[90,2,4],[91,2,5]]);
 assert.equal(new Set(c.chapters.map(x=>x.sourceId)).size,91);
 assert.equal(p.coverage.throughChapter,91);assert.equal(p.coverage.throughVolumeChapter,5);
 const records=c.events.filter(e=>e.chapter>86);
 assert.equal(records.length,33);
 for(const row of c.chapters.slice(86)) assert.ok(records.some(e=>e.chapter===row.number&&e.references[0].sourceId===row.sourceId));
 for(const row of records){assert.ok(row.references[0].label.includes('第二卷'));assert.ok(row.place&&row.period);assert.ok(row.polities.every(Boolean));assert.ok(row.participations.every(x=>x.person));}
 assert.equal(c.events.filter(e=>e.chapter<=86).length,178);
 const plan=records.find(e=>e.title.includes('令夺武关'));
 assert.equal(plan.placeId,'shaosong-cai-ruyang');
 assert.equal(plan.participations.find(x=>x.person.name==='宗印').presence,'unspecified');
});
