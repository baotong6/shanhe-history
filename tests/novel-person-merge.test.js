import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCatalog,loadCatalog} from '../src/utils/catalog.js';
import {novelInput} from '../src/utils/novel.js';
import {battleFitPadding} from '../src/map/battle.js';
const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
test('张显与张宪共用一份人物档案与完整轨迹',()=>{
 const c=createCatalog(novelInput(p)),person=c.people.find(x=>x.name==='张宪');
 assert.equal(person.id,'shaosong-person-15');
 assert.ok(person.aliases.includes('张显'));
 assert.equal(c.people.filter(x=>x.name==='张显'||x.name==='张宪'||x.aliases.includes('张宪')||x.aliases.includes('张显')).length,1);
 assert.ok(!c.people.some(x=>x.id==='shaosong-person-183'));
 assert.ok(p.participations.every(x=>x.personId!=='shaosong-person-183'));
 assert.equal(new Set(p.participations.map(x=>x.id)).size,p.participations.length);
 for(const id of [487,488,691,699,733,872,874,875,876]){
  const e=c.eventIndex.get('shaosong-event-'+id);
  assert.equal(e.people.filter(x=>x.id===person.id).length,1);
  assert.ok(c.eventsByPerson.get(person.id).includes(e));
 }
 for(const id of [487,691,733,872,874,876])assert.equal(c.eventIndex.get('shaosong-event-'+id).participations.find(x=>x.personId===person.id).presence,'attested');
 assert.doesNotMatch(c.eventIndex.get('shaosong-event-487').summary,/张所之子/);
});
test('旧人物深链接兼容，不会产生第二份档案',async()=>{
 const fetch=globalThis.fetch,location=globalThis.location;
 globalThis.fetch=async()=>({ok:true,json:async()=>p});
 globalThis.location={search:'?id=shaosong-person-183'};
 try {
  const c=await loadCatalog();
  assert.equal(c.personIndex.get('shaosong-person-183'),c.personIndex.get('shaosong-person-15'));
  assert.ok(!c.people.some(x=>x.id==='shaosong-person-183'));
 }finally{
  globalThis.fetch=fetch;
  if(location===undefined)delete globalThis.location;else globalThis.location=location;
 }
});
function doesNotOverlap(size,panel,padding){
 const [left,top]=padding.paddingTopLeft,[right,bottom]=padding.paddingBottomRight;
 const x2=size.x-right,y2=size.y-bottom;
 assert.ok(x2>left&&y2>top);
 return left>=panel.offsetLeft+panel.offsetWidth||x2<=panel.offsetLeft||top>=panel.offsetTop+panel.offsetHeight||y2<=panel.offsetTop;
}
test('桌面与竖屏手机战场取景避开左侧面板，拖动后仍可重新定位',()=>{
 for(const [size,panel] of [
  [{x:1100,y:650},{offsetLeft:12,offsetTop:12,offsetWidth:210,offsetHeight:160}],
  [{x:390,y:650},{offsetLeft:8,offsetTop:8,offsetWidth:162,offsetHeight:185}],
  [{x:320,y:440},{offsetLeft:8,offsetTop:8,offsetWidth:147,offsetHeight:175}],
  [{x:650,y:320},{offsetLeft:8,offsetTop:8,offsetWidth:162,offsetHeight:180}],
  [{x:950,y:600},{offsetLeft:690,offsetTop:12,offsetWidth:210,offsetHeight:160}]
 ])assert.ok(doesNotOverlap(size,panel,battleFitPadding(size,panel)));
 const portrait=battleFitPadding({x:390,y:650},{offsetLeft:8,offsetTop:8,offsetWidth:162,offsetHeight:185});
 assert.equal(portrait.paddingTopLeft[0],22);
 assert.ok(portrait.paddingTopLeft[1]>=193);
});
