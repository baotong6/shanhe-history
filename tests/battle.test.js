import test from 'node:test';
import assert from 'node:assert/strict';
import {schematicGeometry} from '../src/map/battle.js';
test('schematic anchor, north and east directions',()=>{
 const g=schematicGeometry({place:{anchor:{lat:33,lon:115}},schematic:{origin:[170,95],nodes:[[170,95,'anchor'],[200,50,'NE']],routes:[]}});
 assert.deepEqual(g.nodes[0].point,[33,115]);assert.ok(g.nodes[1].point[0]>33);assert.ok(g.nodes[1].point[1]>115);
 assert.equal(schematicGeometry({}),null);
});

import {battleSeries,sharedGeometry,battleForPlace} from '../src/map/battle.js';
test('shared Huai region keeps a fixed frame across places and sorts stages',()=>{
 const a={id:'a',chapter:27,placeId:'shaosong-xiacai',schematic:{nodes:[]}},b={id:'b',chapter:36,placeId:'shaosong-bagong',schematic:{nodes:[]}};
 assert.deepEqual(battleSeries([b,a],b),[a,b]);assert.deepEqual(sharedGeometry(a).bounds,sharedGeometry(b).bounds);assert.equal(battleForPlace([a],b.placeId),a);
});

import {battleGroups} from '../src/map/battle.js';
import {readFileSync} from 'node:fs';
test('Huai scenes retain all eight ordered phases',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const scenes=p.events.filter(e=>e.schematic&&['shaosong-xiacai','shaosong-bagong'].includes(e.placeId));
 assert.ok(p.events.length>=669);assert.equal(scenes.length,25);
 assert.ok(scenes.every(e=>['shaosong-xiacai','shaosong-bagong'].includes(e.placeId)));
 const groups=battleGroups(battleSeries(scenes,scenes[0]));
 assert.equal(groups.length,8);assert.equal(groups.flatMap(g=>g.items).length,25);
 assert.equal(battleGroups([]).length,0);
});
test('all Huai scenes have typed military symbols and route sides',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 for(const e of p.events.filter(e=>e.schematic&&['shaosong-xiacai','shaosong-bagong'].includes(e.placeId))){
  const g=sharedGeometry({...e,place:p.places.find(a=>a.id===e.placeId)});assert.ok(g.units.length>0);assert.equal(g.routeSides.length,g.routes.length);
  for(const u of g.units){assert.ok(u.point.every(Number.isFinite));assert.ok(['song','jin','neutral'].includes(u.side));assert.ok(['ship','fire','person','troops','camp','bridge'].includes(u.kind));assert.ok(u.label);}
 }
});

test('Liangshan has four ordered scenes and a fixed frame',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const scenes=p.events.filter(e=>e.placeId==='shaosong-liangshan'&&e.schematic).map(e=>({...e,place:p.places.find(a=>a.id===e.placeId)}));
 assert.equal(scenes.length,4);assert.deepEqual(battleSeries(scenes,scenes[0]),scenes);assert.equal(battleGroups(scenes).length,3);
 for(const [i,e] of scenes.entries()){assert.equal(e.schematic.waterStage,i);assert.deepEqual(sharedGeometry(e).bounds,sharedGeometry(scenes[0]).bounds);assert.ok(readFileSync(new URL(`../assets/map/liangshan-${i}.svg`,import.meta.url)).length>0);}
});

test('汝阳城外战场按照小说章回排序并使用同一示意范围',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const scenes=p.events.filter(e=>e.placeId==='shaosong-cai-ruyang'&&e.schematic).map(e=>({...e,place:p.places.find(a=>a.id===e.placeId)}));
 assert.equal(scenes.length,6);
 assert.deepEqual(battleSeries(scenes,scenes[0]),scenes);
 assert.deepEqual(scenes.map(e=>e.chapter),[94,94,95,95,96,96]);
 for(const e of scenes){const g=sharedGeometry(e);assert.deepEqual(g.bounds,sharedGeometry(scenes[0]).bounds);assert.ok(g.river.length>1);assert.ok(e.schematic.note.includes('非实测'));assert.equal(g.routes.length,g.routeSides.length);}
});
