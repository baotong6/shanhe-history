import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createCatalog} from '../src/utils/catalog.js';
import {novelInput,novelChapter} from '../src/utils/novel.js';
import {battleDirectory,battleForPlace,battleKey,battleRoster,battleBackground,sharedGeometry} from '../src/map/battle.js';
import {battlefields} from '../src/map/battlefields.js';
import {SHELL} from '../src/pwa-resources.js';
const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
const c=createCatalog(novelInput(p)),rows=c.events.filter(e=>e.chapter>=187&&e.chapter<=191);
const get=title=>{const e=rows.find(e=>e.title===title);assert.ok(e,title);return e;};
test('第21—25章连续、引用与新增人物地点完整',()=>{
 assert.deepEqual(p.chapters.filter(ch=>ch.number>=187&&ch.number<=191).map(ch=>[ch.number,ch.volume,ch.volumeChapter]),Array.from({length:5},(_,i)=>[187+i,3,21+i]));
 assert.deepEqual([187,188,189,190,191].map(n=>rows.filter(e=>e.chapter===n).length),[10,6,3,9,7]);
 assert.equal(p.events.filter(e=>e.chapter<=186).length,1056);
 for(const e of rows){
  assert.ok(e.place.anchor);assert.equal(e.period.id,'shaosong-chronology');
  assert.match(e.references[0].label,/第三卷/);
  assert.equal(novelChapter(e,c),`第3卷 · 第${e.chapter-166}章`);
  assert.ok(e.participations.every(x=>x.person&&x.context==='literary'));
 }
 for(const name of ['杜彦','吴顺','李经'])assert.equal(p.people.filter(x=>x.name===name).length,1);
 assert.equal(get('杨沂中受阻北新桥、留下扎营').place.parentPlaceId,'shaosong-wushan');
 assert.equal(get('李经垂拱殿弹劾岳飞').place.parentPlaceId,'shaosong-bian');
 assert.equal(new Set(p.participations.map(x=>x.id)).size,p.participations.length);
});
test('东平共享战场跨地点切换稳定且新增背景离线可用',()=>{
 const group=battleDirectory(c.events).find(g=>g.key==='dongping');
 assert.equal(group.events.filter(e=>e.chapter<=191).length,15);
 const base=sharedGeometry(group.events[0]);
 for(const e of group.events){
  const g=sharedGeometry(e);assert.deepEqual(g.bounds,base.bounds);assert.deepEqual(g.nodes,base.nodes);
  assert.equal(battleBackground(e),'dongping-battle.svg');
  for(const u of e.schematic.units){assert.ok(u.x>=0&&u.x<=340&&u.y>=0&&u.y<=190);assert.ok(['song','qi','neutral'].includes(u.side));}
  assert.equal(e.schematic.routes.length,e.schematic.routeSides.length);
 }
 for(const id of ['wushan','wushan-beixin-bridge','wushan-camp','pingyin','pingyin-fujiaan','yanggu']){
  assert.equal(battleKey(battleForPlace(c.events,'shaosong-'+id)),'dongping');
 }
 const frame=battlefields.dongping;assert.ok(SHELL.includes('assets/map/'+frame.background));
 assert.ok(existsSync(new URL('../assets/map/'+frame.background,import.meta.url)));
 const roster=battleRoster(group.events,group.events[0],c.people);
 const names=[...roster.current,...roster.others].map(person=>person.name);
 for(const name of ['张荣','刘麟','孔彦舟','杨沂中','翟彪','杜彦','李成','洪涯','萧恩'])assert.ok(names.includes(name),name);
});
test('战场不提前确认李成会师或岳飞迂回；下马甲士与骑兵区分',()=>{
 const retreat=get('李成沿济水东北进军');assert.match(retreat.summary,/傅家岸方向/);assert.notEqual(retreat.placeId,'shaosong-pingyin-fujiaan');
 const encircle=get('洪涯见宋军旗帜合围阳谷');
 assert.equal(encircle.schematic.units.filter(u=>u.label.includes('李字旗')).length,3);
 assert.match(encircle.summary,/猜测/);assert.equal(encircle.schematic.routes.length,0);
 assert.ok(get('李成长刀甲士下马进攻').schematic.units.some(u=>u.label.includes('长刀甲士')&&u.kind==='troops'));
 assert.ok(get('杜彦再攻战死').schematic.units.some(u=>u.kind==='cavalry'));
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 for(const id of ['battle-resize','battle-drag','battle-prev','battle-next','battle-current-people'])assert.ok(html.includes('id="'+id+'"'));
});
