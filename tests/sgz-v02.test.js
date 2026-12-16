import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {loadCatalog} from '../src/utils/catalog.js';
import {getActivities} from '../src/utils/activities.js';

test('volume two: source-linked dated journeys, newly located regional anchors, and no fabricated attendance',async()=>{
  const prior=globalThis.fetch;
  globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(await readFile(fileURLToPath(url),'utf8'))});
  let catalog;
  try {catalog=await loadCatalog();}finally{globalThis.fetch=prior;}
  for(const [id,place,year] of [
    ['cao-pi-abdication','fanyang-terrace',220],
    ['sgz-cao-pi-quli-220','sgz-v02-site-quli',220],
    ['sgz-huang-hua-jiuquan-220','sgz-v02-site-jiuquan',220],
    ['sgz-su-ze-zhangye-220','sgz-v02-site-zhangye',220],
    ['sgz-yang-pu-hanyang-220','sgz-v01-site-hanyang-jun',220],
    ['sgz-liu-xie-shanyang','sgz-v02-site-shanyang-henei',220],
    ['sgz-cao-pi-xuchang-222-jan','xu',222],
    ['sgz-cao-pi-xuchang-222-apr','xu',222],
    ['sgz-cao-pi-luoyang-224-mar','luoyang',224],
    ['sgz-cao-pi-xuchang-224-oct','xu',224],
    ['sgz-cao-pi-taixue-224','sgz-v02-site-taixue',224],
    ['sgz-cao-pi-xu-county-225','sgz-v02-site-xu-county',225],
    ['sgz-cao-pi-jiuhua-terrace-226','sgz-v02-site-jiuhuatai',226],
  ]){
    const e=catalog.eventIndex.get(id);
    assert.ok(e?.place.anchor);
    assert.equal(e.place.id,place);
    assert.equal(e.time.startYear,year);
    assert.ok(e.originalEvidence.some(w=>w.citation.volume===2&&w.citation.quote));
    assert.ok(catalog.events.includes(e));
    assert.ok(catalog.gazetteer.recordsByPlace.get(place).has(id));
  }
  assert.ok(catalog.gazetteer.places.get('xu').aliases.includes('许昌'));
  assert.notDeepEqual(catalog.eventIndex.get('sgz-cao-pi-xu-county-225').place.anchor,catalog.gazetteer.places.get('xuzhou').anchor);
  assert.notDeepEqual(catalog.eventIndex.get('sgz-liu-xie-shanyang').place.anchor,catalog.gazetteer.places.get('sgz-v01-site-shanyang').anchor);
  for(const id of ['sgz-cao-pi-xuchang-avoided-226','sgz-cao-pi-yuanling-221','sgz-cao-pi-burial','sgz-cai-fang-licheng-225']){
    assert.equal(catalog.eventIndex.get(id).place.anchor,null,id);
  }
  const caopi=catalog.people.find(p=>p.name==='曹丕').id;
  const acts=getActivities(catalog.eventsByPerson.get(caopi),caopi);
  assert.ok(acts.some(e=>e.id==='sgz-cao-pi-xu-county-225'));
  for(const id of ['sgz-cao-pi-xuchang-avoided-226','sgz-cao-pi-kong-xian-temple-221','sgz-cao-pi-luoyang-palace','sgz-cao-pi-taixue-224','lu-xun-yiling','cao-pi-wu']){
    assert.ok(!acts.some(e=>e.id===id),id);
  }
  assert.ok(catalog.eventIndex.get('cao-pi-abdication').originalEvidence.some(w=>w.citation.paragraphId==='sgz-v02-p0013'));
  assert.ok(catalog.eventIndex.get('sgz-cao-pi-kong-xian-temple-221').summary.includes('黄初元年'));
});
