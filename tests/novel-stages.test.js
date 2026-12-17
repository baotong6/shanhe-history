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
 assert.equal(p.chapters.length,101);
 const c=createCatalog(novelInput(p)); c.records=c.events;
 addGazetteer(c,{places:[],eventLinks:[]},[],{});
 assert.equal(c.events.length,277);
 assert.equal(new Set(c.events.map(e=>e.id)).size,277);
 for(const e of c.events){assert.ok(e.place&&e.period&&e.references.length);assert.ok(e.people.every(Boolean));assert.ok(e.chapter<=101);assert.equal(e.kind,'literary');}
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
 assert.deepEqual(c.chapters.slice(86).map(x=>[x.number,x.volume,x.volumeChapter]),Array.from({length:15},(_,i)=>[87+i,2,i+1]));
 assert.equal(new Set(c.chapters.map(x=>x.sourceId)).size,101);
 assert.equal(p.coverage.throughChapter,101);assert.equal(p.coverage.throughVolumeChapter,15);
 const records=c.events.filter(e=>e.chapter>86);
 assert.equal(records.length,99);
 for(const row of c.chapters.slice(86)) assert.ok(records.some(e=>e.chapter===row.number&&e.references[0].sourceId===row.sourceId));
 for(const row of records){assert.ok(row.references[0].label.includes('第二卷'));assert.ok(row.place&&row.period);assert.ok(row.polities.every(Boolean));assert.ok(row.participations.every(x=>x.person));}
 assert.equal(c.events.filter(e=>e.chapter<=86).length,178);
 const plan=records.find(e=>e.title.includes('令夺武关'));
 assert.equal(plan.placeId,'shaosong-cai-ruyang');
 assert.equal(plan.participations.find(x=>x.person.name==='宗印').presence,'unspecified');
});

test('第二卷6至10章：报道、人物在地与尚未执行的命令分离',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const c=createCatalog(novelInput(p)), rows=c.events.filter(e=>e.chapter>91&&e.chapter<=96);
 assert.equal(rows.length,30);
 assert.equal(c.events.filter(e=>e.chapter<=91).length,211);
 assert.deepEqual([92,93,94,95,96].map(n=>rows.filter(e=>e.chapter===n).length),[13,4,5,4,4]);
 for(const row of rows){assert.ok(row.citations.every(x=>x.sourceId===`shaosong-ch-${String(row.chapter).padStart(3,'0')}`));assert.ok(row.participations.every(x=>x.person&&x.context==='literary'));}
 const report=rows.find(e=>e.title.includes('宗泽奏报北方军情'));
 assert.equal(report.participations.find(x=>x.person.name==='宗泽').presence,'unspecified');
 const journey=rows.find(e=>e.title.includes('比阳获悉'));
 assert.equal(journey.placeId,'shaosong-biyang');
 assert.ok(rows.some(e=>e.placeId==='shaosong-wuguan'&&e.personIds.includes(c.people.find(x=>x.name==='宗印').id)));
 const placeMap=new Map(c.places.map(x=>[x.id,x]));
 assert.notDeepEqual(placeMap.get('shaosong-tangzhou').anchor,placeMap.get('shaosong-biyang').anchor);
 assert.equal(placeMap.get('shaosong-jinxiang-ruyang').anchor,null);
 assert.ok(!rows.some(e=>e.placeId==='shaosong-jinxiang-ruyang'));
});

test('第二卷11至15章：方城改制、南阳陪都与命令地点',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const c=createCatalog(novelInput(p)), rows=c.events.filter(e=>e.chapter>=97);
 assert.equal(rows.length,36);
 assert.equal(c.events.filter(e=>e.chapter<=96).length,241);
 assert.deepEqual([97,98,99,100,101].map(n=>rows.filter(e=>e.chapter===n).length),[10,9,7,3,7]);
 for(const row of rows){assert.ok(row.citations.every(x=>x.sourceId===`shaosong-ch-${String(row.chapter).padStart(3,'0')}`));assert.ok(row.participations.every(x=>x.person&&x.context==='literary'));}
 const appoint=rows.find(e=>e.title.includes('任李彦仙陕州镇抚使'));
 assert.equal(appoint.placeId,'shaosong-fangcheng');
 assert.equal(appoint.participations.find(x=>x.person.name==='李彦仙').presence,'unspecified');
 const capture=rows.find(e=>e.title==='李彦仙克复陕州');
 assert.equal(capture.placeId,'shaosong-shanzhou');
 assert.equal(capture.participations.find(x=>x.person.name==='李彦仙').presence,'attested');
 const z=rows.find(e=>e.title.includes('贬遵义'));
 assert.equal(z.placeId,'shaosong-fangcheng');
 const places=new Map(c.places.map(x=>[x.id,x]));
 for(const id of ['shaosong-zhongyangshan','shaosong-zunyi','shaosong-sishui']) {
   assert.equal(places.get(id).anchor,null);
   assert.ok(!rows.some(e=>e.placeId===id));
 }
 assert.ok(c.people.find(x=>x.name==='裴祖德').aliases.includes('裴德祖'));
 assert.ok(rows.some(e=>e.placeId==='shaosong-nanyang-camp'));
 assert.equal(new Set(p.participations.map(x=>x.id)).size,p.participations.length);
});
