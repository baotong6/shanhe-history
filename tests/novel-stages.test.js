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
 assert.equal(p.chapters.length,86);
 const c=createCatalog(novelInput(p)); c.records=c.events;
 addGazetteer(c,{places:[],eventLinks:[]},[],{});
 assert.equal(c.events.length,178);
 assert.equal(new Set(c.events.map(e=>e.id)).size,178);
 for(const e of c.events){assert.ok(e.place&&e.period&&e.references.length);assert.ok(e.people.every(Boolean));assert.ok(e.chapter<=86);assert.equal(e.kind,'literary');}
 assert.ok(isShaosong(new URLSearchParams('event=shaosong-event-001')));
 assert.ok(!isShaosong(new URLSearchParams('event=peach-oath')));
});
test('绍宋所有已录事件均有有效地理锚点及说明',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const places=new Map(p.places.map(x=>[x.id,x]));
 for(const e of p.events){const x=places.get(e.placeId);assert.ok(x?.anchor,e.title);assert.ok(Number.isFinite(x.anchor.lat)&&Math.abs(x.anchor.lat)<=90);assert.ok(Number.isFinite(x.anchor.lon)&&Math.abs(x.anchor.lon)<=180);assert.ok(x.geographyStatus);assert.notEqual(e.geography.precision,'unknown');}
});
