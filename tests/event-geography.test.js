import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {loadCatalog} from '../src/utils/catalog.js';
import {searchCatalog} from '../src/search/index.js';
import {getActivities} from '../src/utils/activities.js';

test('new original-source events and repaired places work in the published catalog',async()=>{
  const prior=globalThis.fetch;
  globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(await readFile(fileURLToPath(url),'utf8'))});
  let catalog;
  try {catalog=await loadCatalog();}finally{globalThis.fetch=prior;}
  for(const [id,place,year] of [
    ['sgz-cao-cao-zhongmou-189','sgz-site-zhongmou',189],
    ['sgz-cao-cao-jiwu-189','sgz-site-jiwu',189],
    ['sgz-cao-cao-donga-194','sgz-site-donga',194],
    ['sgz-cao-cao-junyi-canal-202','sgz-site-junyi',202],
    ['sgz-cao-pi-guard-guangling','sgz-site-guangling-old',225],
    ['sgz-li-yan-jiangzhou','sgz-site-jiangzhou',226],
    ['sgz-fei-yi-hanshou-251','sgz-site-hanshou-shu',251],
    ['sgz-fei-yi-killed','sgz-site-hanshou-shu',253],
    ['sgz-liu-bei-zigui-222','sgz-site-zigui',222],
  ]){
    const event=catalog.eventIndex.get(id);
    assert.ok(event?.place.anchor);
    assert.equal(event.place.id,place);
    assert.equal(event.time.startYear,year);
    assert.ok(event.originalEvidence[0].citation.quote);
    assert.ok(catalog.events.includes(event));
    assert.ok(catalog.gazetteer.recordsByPlace.get(place).has(id));
  }
  assert.ok(searchCatalog(catalog,'已吾',true).some(r=>r.data.id==='sgz-site-jiwu'));
  const activities=getActivities(catalog.eventsByPerson.get('person-6'),'person-6');
  assert.ok(activities.some(e=>e.id==='sgz-cao-cao-zhongmou-189'));
  assert.ok(activities.some(e=>e.id==='sgz-cao-cao-jiwu-189'));
  for(const id of ['sgz-cao-pi-shaoling-canal-225','sgz-liu-shan-guanban-236']){
    assert.equal(catalog.eventIndex.get(id).place.anchor,null);
  }
  // Volume 3 rechecks the formerly unplaced Mobei using local geography.
  assert.equal(catalog.eventIndex.get('sgz-cao-rui-mobei-233').placeId,'sgz-site-mobei');
  assert.ok(catalog.eventIndex.get('sgz-cao-rui-mobei-233').place.anchor);
  // The actual 221 in-place witnesses in Zigui are Wu Ban and Feng Xi.
  const event=catalog.eventIndex.get('sgz-wu-ban-feng-xi-zigui-221');
  assert.ok(event.participations.some(p=>p.person.name==='冯习'&&p.presence==='attested'));
  assert.ok(event.unresolvedPeople.some(p=>p.name==='吴班'&&p.presence==='attested'));
  assert.ok(!event.personIds.includes('person-1'));
  // An exile destination is not proof of residence at a precise county seat.
  const exile=catalog.eventIndex.get('sgz-li-yan-demoted');
  assert.ok(exile.place.anchor&&exile.participations.every(p=>p.presence!=='attested'));
});
