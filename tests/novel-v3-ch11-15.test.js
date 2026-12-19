import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCatalog} from '../src/utils/catalog.js';
import {novelInput,novelChapter} from '../src/utils/novel.js';
import {battleDirectory} from '../src/map/battle.js';

const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
const c=createCatalog(novelInput(p)),rows=c.events.filter(e=>e.chapter>=177&&e.chapter<=181);
const get=title=>{const e=rows.find(e=>e.title===title);assert.ok(e,title);return e;};
const presence=(event,name)=>event.participations.find(edge=>edge.person.name===name)?.presence;
test('第三卷第11—15章连续编号、地理与人物引用',()=>{
 assert.deepEqual(p.chapters.filter(ch=>ch.number>=177&&ch.number<=181).map(ch=>[ch.number,ch.volume,ch.volumeChapter]),[[177,3,11],[178,3,12],[179,3,13],[180,3,14],[181,3,15]]);
 assert.deepEqual([177,178,179,180,181].map(n=>rows.filter(e=>e.chapter===n).length),[7,9,12,8,6]);
 assert.equal(p.events.filter(e=>e.chapter<=176).length,971);
 for(const e of rows){
  assert.ok(e.place.anchor); assert.equal(e.period.id,'shaosong-chronology');
  assert.match(e.references[0].label,/第三卷/);
  assert.equal(novelChapter(e,c),`第3卷 · 第${e.chapter-166}章`);
  assert.ok(e.participations.every(x=>x.person&&x.context==='literary'));
 }
 assert.ok(p.people.some(x=>x.name==='韩恕'));
 assert.equal(new Set(p.participations.map(x=>x.id)).size,p.participations.length);
 assert.equal(get('韩世忠奉旨责鞭曲端').place.parentPlaceId,'shaosong-bian');
 assert.equal(get('曲端直罗狱中承认驱逐王庶').place.parentPlaceId,'shaosong-zhiluo');
});
test('朝议、远方兵力估计、实际到场及外交拟议相互区分',()=>{
 const estimates=['朝议估计齐军济南核心兵力','朝议估计齐军兖州孔彦舟部','朝议估计青州李成部'].map(get);
 assert.deepEqual(estimates.map(e=>e.placeId),['shaosong-jinan','shaosong-yanzhou','shaosong-qingzhou']);
 assert.ok(estimates.every(e=>e.participations.every(x=>x.presence==='unspecified')));
 assert.equal(presence(get('胡寅请留关西外任'),'赵玖'),'unspecified');
 assert.equal(presence(get('万俟卨与曲端自新郑门返京'),'胡寅'),undefined);
 assert.ok(get('文德殿议定关西战马分配').summary.includes('各两千匹'));
 assert.ok(get('赵玖命刘子羽试探高丽抗金意向').summary.includes('尚未达成盟约'));
 assert.equal(presence(get('赵玖命刘子羽试探高丽抗金意向'),'刘子羽'),'unspecified');
 assert.equal(get('高丽使者抵东京都省').placeId,'shaosong-bian-offices');
 assert.ok(rows.every(e=>!e.schematic));
 assert.equal(battleDirectory(c.events.filter(e=>e.chapter<=181)).length,9);
});
