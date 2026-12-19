import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCatalog} from '../src/utils/catalog.js';
import {novelInput,novelChapter} from '../src/utils/novel.js';
import {battleDirectory} from '../src/map/battle.js';
import {matchesTime} from '../src/timeline/model.js';
const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
const c=createCatalog(novelInput(p)),rows=c.events.filter(e=>e.chapter>=167&&e.chapter<=171);
const get=title=>{const event=rows.find(e=>e.title===title);assert.ok(event,title);return event;};
const presence=(event,name)=>event.participations.find(edge=>edge.person.name===name)?.presence;
test('第三卷五章唯一编号、卷次、政治势力与地点关系',()=>{
 assert.deepEqual(p.chapters.filter(ch=>ch.number>=167&&ch.number<=171).map(ch=>[ch.number,ch.volume,ch.volumeChapter]),[[167,3,1],[168,3,2],[169,3,3],[170,3,4],[171,3,5]]);
 assert.deepEqual([167,168,169,170,171].map(n=>rows.filter(e=>e.chapter===n).length),[17,8,9,12,5]);
 assert.equal(rows.length,51);
 assert.equal(p.events.filter(e=>e.chapter<=166).length,877);
 assert.ok(new Set(p.participations.map(e=>e.id)).size===p.participations.length);
 for(const e of rows){
  assert.ok(e.place.anchor&&e.period.id==='shaosong-chronology');
  assert.ok(e.references[0].label.includes('第三卷'));assert.ok(e.polities.every(Boolean));assert.ok(e.participations.every(x=>x.person&&x.context==='literary'));
  assert.equal(novelChapter(e,c),`第3卷 · 第${e.chapter-166}章`);
  assert.ok(matchesTime(e,{mode:'range',start:1127,end:1129,periodId:'shaosong-chronology'}));
 }
 assert.deepEqual(get('刘豫在济南称帝建齐').polities.map(x=>x.label),['齐','金']);
 assert.equal(get('合不勒返回草原反金').polities[0].label,'蒙兀');
 assert.equal(battleDirectory(c.events.filter(e=>e.chapter<=171)).length,8);
});
test('朝议、远方军情与实际行动分开，无虚构在地轨迹',()=>{
 const first=get('东京艮岳同日接获南北两报');
 assert.equal(first.place.parentPlaceId,'shaosong-bian');
 assert.equal(presence(first,'李纲'),'unspecified');
 assert.equal(get('扬州皇嗣病中惊厥去世').placeId,'shaosong-yangzhou');
 assert.equal(get('金使抵滑州送还两位公主').placeId,'shaosong-huazhou');
 assert.equal(presence(get('崇政殿安排神佑佛佑抚养'),'神佑公主'),'unspecified');
 assert.equal(get('高景山燕京宫中复命').place.parentPlaceId,'shaosong-yanjing');
 assert.equal(presence(get('北岸议长社战后赏罚'),'大㚖'),'attested');
 assert.equal(get('合不勒会盟蒙古诸部').time.startYear,1127);
 assert.equal(get('合不勒入会宁府拜谒金主').time.startYear,1128);
 assert.equal(get('合不勒返回草原反金').time.startYear,1129);
 assert.equal(presence(get('赵玖同意潘贤妃北归'),'潘娘子'),'unspecified');
 assert.equal(presence(get('赵玖决定以罪己诏回应刘豫'),'赵佶'),'unspecified');
 assert.equal(get('胡寅跪请收回罪己诏成命').placeId,'shaosong-bian-wende');
 assert.ok(rows.every(e=>!e.schematic));
});
