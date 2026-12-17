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
 assert.equal(p.chapters.length,10);
 const c=createCatalog(novelInput(p)); c.records=c.events;
 addGazetteer(c,{places:[],eventLinks:[]},[],{});
 assert.equal(c.events.length,22);
 assert.equal(new Set(c.events.map(e=>e.id)).size,22);
 for(const e of c.events){assert.ok(e.place&&e.period&&e.references.length);assert.ok(e.people.every(Boolean));assert.ok(e.chapter<=10);assert.equal(e.kind,'literary');}
 assert.ok(isShaosong(new URLSearchParams('event=shaosong-event-001')));
 assert.ok(!isShaosong(new URLSearchParams('event=peach-oath')));
});
