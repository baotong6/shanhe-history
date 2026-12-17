import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {battlefields} from '../src/map/battlefields.js';
import {battleKey,battleName,battleSeries,battleGroups,battleForPlace,sharedGeometry,battleBackground} from '../src/map/battle.js';
import {SHELL} from '../src/pwa-resources.js';
const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
const events=p.events.map(e=>({...e,place:p.places.find(a=>a.id===e.placeId)}));
const expected={
  changshe:{count:17,chapters:[152,156],parents:['yingchang','changge','yanling']},
  wuhe:{count:12,chapters:[160,162],parents:['wuyang','ru-south','ying-north']},
  luoyang:{count:5,chapters:[162,162],parents:['luoyang','mangshan','changquan-ferry']},
  shanzhou:{count:10,chapters:[97,162],parents:['shanzhou','zhongtiaoshan','jiezhou','anyi','wenxi']}
};
for(const [key, spec] of Object.entries(expected)) test(key+' uses fixed shared terrain, military stages and parent entry',()=>{
  const scenes=events.filter(e=>battleKey(e)===key);
  assert.equal(scenes.length,spec.count);
  assert.deepEqual([scenes[0].chapter,scenes.at(-1).chapter],spec.chapters);
  assert.deepEqual(battleSeries(events,scenes.at(-1)),scenes);
  assert.equal(battleGroups(scenes).flatMap(g=>g.items).length,scenes.length);
  const base=sharedGeometry(scenes[0]);
  const file='assets/map/'+battleBackground(scenes[0]);
  assert.ok(SHELL.includes(file));
  assert.match(readFileSync(new URL('../'+file,import.meta.url),'utf8'),/viewBox="0 0 340 190"/);
  for(const id of spec.parents) assert.equal(battleKey(battleForPlace(events,'shaosong-'+id)),key);
  for(const event of scenes){
    assert.equal(battleName(event),battlefields[key].name);
    const g=sharedGeometry(event);
    assert.deepEqual(g.bounds,base.bounds);
    assert.deepEqual(g.nodes,base.nodes);
    assert.ok(g.nodes.length>=8);
    assert.ok(g.units.length>=3);
    assert.equal(g.routes.length,g.routeSides.length);
    for(const item of [...g.units,...g.nodes]) {
      assert.ok(item.point.every(Number.isFinite));
    }
    for(const u of event.schematic.units){
      assert.ok(u.x>=0&&u.x<=340&&u.y>=0&&u.y<=190);
      assert.ok(['song','jin','neutral'].includes(u.side));
      assert.ok(['troops','cavalry','heavyCavalry','archers','guard','camp','wall','artillery','platform','bridge','ship','fire','person'].includes(u.kind));
    }
  }
});
test('existing event, person, and place counts unchanged; staged names and river withdrawal retained',()=>{
  assert.equal(p.events.filter(e=>e.chapter<=166).length,877);
  assert.ok(p.people.length>=224);
  assert.ok(p.places.length>=281);
  const e=events.find(e=>e.id==='shaosong-event-495');
  assert.ok(e.schematic.units.some(u=>u.label.includes('翟兴、翟进')));
  assert.ok(e.schematic.units.some(u=>u.label.includes('邵云、邵兴、邵隆')&&u.context));
  assert.equal(battleKey(events.find(e=>e.id==='shaosong-event-843')),'shanzhou');
  assert.ok(SHELL.includes('src/map/battlefields.js'));
});
