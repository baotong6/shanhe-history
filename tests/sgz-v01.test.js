import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {loadCatalog} from '../src/utils/catalog.js';
import {getActivities} from '../src/utils/activities.js';

test('volume one: original passages, regional event pins, and person-specific attendance',async()=>{
  const prior=globalThis.fetch;
  globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(await readFile(fileURLToPath(url),'utf8'))});
  let catalog;
  try {catalog=await loadCatalog();}finally{globalThis.fetch=prior;}
  for(const [id,place,year] of [
    ['sgz-liu-bei-gaotang-192','sgz-v01-site-gaotang',192],
    ['sgz-cao-cao-neihuang-192','sgz-v01-site-neihuang',192],
    ['sgz-yuan-shu-fengqiu-193','sgz-v01-site-fengqiu',193],
    ['sgz-cao-cao-dingtao-193','sgz-v01-site-dingtao',193],
    ['sgz-cao-cao-dingtao-capture-195','sgz-v01-site-dingtao',195],
    ['sgz-tao-qian-stations-fagan','fagan',192],
    ['sgz-cao-cao-dongjun-191','dongwuyang',191],
    ['sgz-lu-kuang-lu-xiang-yangping-203','sgz-v01-site-yangping-east',203],
    ['sgz-cao-cao-nanzheng-215','sgz-v01-site-nanzheng',215],
    ['sgz-cao-cao-gaoling-220','sgz-v01-site-gaoling',220],
  ]){
    const e=catalog.eventIndex.get(id);
    assert.ok(e?.place.anchor);
    assert.equal(e.place.id,place);
    assert.equal(e.time.startYear,year);
    assert.ok(e.originalEvidence.some(w=>w.citation.volume===1&&w.citation.quote));
    assert.ok(catalog.events.includes(e));
    assert.ok(catalog.gazetteer.recordsByPlace.get(place).has(id));
  }
  assert.notDeepEqual(catalog.eventIndex.get('sgz-cao-cao-dongjun-191').place.anchor,
    catalog.eventIndex.get('sgz-lu-kuang-lu-xiang-yangping-203').place.anchor);
  const liubei=catalog.people.find(p=>p.name==='刘备').id;
  assert.ok(getActivities(catalog.eventsByPerson.get(liubei),liubei).some(e=>e.id==='sgz-liu-bei-gaotang-192'));
  const xiabian=catalog.eventIndex.get('sgz-zhang-fei-xiabian-217');
  assert.equal(xiabian.participations.find(p=>p.personId===liubei).presence,'unspecified');
  assert.equal(xiabian.place.anchor,null);
  assert.equal(catalog.eventIndex.get('sgz-cao-cao-juchao-217').place.anchor,null);
  assert.ok(!catalog.eventIndex.get('sgz-cao-cao-changan-219').personIds.includes(liubei));
  assert.ok(catalog.eventIndex.get('cao-cao-xingyang').originalEvidence.some(w=>w.citation.paragraphId==='sgz-v01-p0007'));
});
