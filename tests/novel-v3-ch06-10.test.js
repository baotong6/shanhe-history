import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCatalog} from '../src/utils/catalog.js';
import {novelInput,novelChapter} from '../src/utils/novel.js';
import {battleDirectory,battleForPlace,battleSeries,battleBackground,sharedGeometry,battleRoster} from '../src/map/battle.js';
import {battlefields} from '../src/map/battlefields.js';
import {SHELL} from '../src/pwa-resources.js';
const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
const c=createCatalog(novelInput(p)),rows=c.events.filter(e=>e.chapter>=172&&e.chapter<=176);
const get=title=>{const e=rows.find(e=>e.title===title);assert.ok(e,title);return e;};
test('第三卷第6—10章、稳定引用与人物地点',()=>{
 assert.deepEqual(p.chapters.filter(ch=>ch.number>=172&&ch.number<=176).map(ch=>[ch.number,ch.volume,ch.volumeChapter]),[[172,3,6],[173,3,7],[174,3,8],[175,3,9],[176,3,10]]);
 assert.deepEqual([172,173,174,175,176].map(n=>rows.filter(e=>e.chapter===n).length),[3,18,7,7,8]);
 assert.equal(p.events.filter(e=>e.chapter<=171).length,928);
 for(const e of rows){
  assert.ok(e.place.anchor);assert.equal(e.period.id,'shaosong-chronology');
  assert.match(e.references[0].label,/第三卷/);
  assert.equal(novelChapter(e,c),`第3卷 · 第${e.chapter-166}章`);
  assert.ok(e.participations.every(x=>x.person&&x.context==='literary'));
 }
 assert.equal(p.people.filter(x=>x.name==='张宪'||x.name==='张显').length,1);
 assert.ok(get('张宪牛头山擒王亦').participations.some(x=>x.person.id==='shaosong-person-15'&&x.presence==='attested'));
 assert.ok(get('东京接获江宁平叛捷报').participations.every(x=>x.presence==='unspecified'));
 assert.ok(rows.filter(e=>e.chapter>=174).every(e=>!e.schematic));
 for(const name of ['薛丰','黄知县','吴璘','吴拱'])assert.ok(p.people.some(x=>x.name===name),name);
});
test('江宁四阶段共享底图、地点入口、参战人物与缓存',()=>{
 const group=battleDirectory(c.events).find(g=>g.key==='jiangning');
 assert.equal(group.events.length,4);
 assert.deepEqual(group.events.map(e=>e.title),['岳飞渡江战胜石步镇叛军','岳飞再胜蒋山','岳飞夜克江宁城','张宪牛头山擒王亦']);
 const frame=battlefields.jiangning,bounds=sharedGeometry(group.events[0]).bounds;
 for(const id of frame.places)assert.ok(battleForPlace(c.events,id),id);
 for(const e of group.events){
  assert.equal(battleSeries(c.events,e).length,4);
  assert.deepEqual(sharedGeometry(e).bounds,bounds);
  assert.ok(sharedGeometry(e).nodes.every(n=>n.point[0]>=bounds[0][0]&&n.point[0]<=bounds[1][0]&&n.point[1]>=bounds[0][1]&&n.point[1]<=bounds[1][1]));
  assert.equal(battleBackground(e),'jiangning-battle.svg');
 }
 assert.ok(battleRoster(group.events,group.events[3],c.people).current.some(person=>person.name==='张宪'));
 assert.ok(SHELL.includes('assets/map/jiangning-battle.svg'));
});
