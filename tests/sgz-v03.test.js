import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {loadCatalog} from '../src/utils/catalog.js';
import {getActivities} from '../src/utils/activities.js';

test('volume three: recover earlier unlocated records, preserve dates and distinguish actual attendance',async()=>{
  const prior=globalThis.fetch;
  globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(await readFile(fileURLToPath(url),'utf8'))});
  let catalog;
  try {catalog=await loadCatalog();}finally{globalThis.fetch=prior;}
  for(const [id,place,year] of [
    ['sgz-wen-pin-jiangxia-226','sgz-v03-site-jiangxia-wei',226],
    ['sgz-xun-yu-jiangxia-226','sgz-v03-site-jiangxia-wei',226],
    ['sgz-cao-xiu-xunyang-226','sgz-v03-site-xunyang',226],
    ['sgz-cao-rui-changan-228','changan',228],
    ['sgz-zhuge-chencang','sgz-v03-site-chencang-lower',228],
    ['sgz-cao-rui-tingsong-hearings','sgz-v03-site-tingsong',229],
    ['sgz-han-ji-temple-arrives-229','sgz-v03-site-luoyang-temple',229],
    ['sgz-bian-gaoling-burial-230','sgz-v01-site-gaoling',230],
    ['sgz-zhuge-tianshui-231','sgz-v03-site-tianshui',231],
    ['sgz-cao-rui-mobei-232','sgz-site-mobei',232],
    ['sgz-cao-rui-mobei-233','sgz-site-mobei',233],
    ['sgz-tian-yu-chengshan-232','sgz-v03-site-chengshan',232],
    ['sgz-bi-gui-yinguan-233','sgz-v03-site-yinguan',233],
    ['sgz-su-shang-loufan-233','sgz-v03-site-loufan',233],
    ['sgz-zhuge-wei-south-234','wuzhang',234],
    ['sgz-cao-rui-shouchun-234','shouchun',234],
    ['sgz-shouguang-meteorite-235','sgz-v03-site-shouguang',235],
    ['sgz-weisu-altar-built-237','sgz-v03-site-weisu',237],
    ['sgz-sima-yi-henei-239','sgz-v01-site-henei',239],
    ['sgz-cao-rui-regency-239','luoyang',239],
  ]){
    const e=catalog.eventIndex.get(id);
    assert.ok(e?.place.anchor,id);
    assert.equal(e.place.id,place,id);
    assert.equal(e.time.startYear,year,id);
    assert.ok(e.originalEvidence.some(w=>w.citation.volume===3&&w.citation.quote),id);
    assert.ok(catalog.events.includes(e));
    assert.ok(catalog.gazetteer.recordsByPlace.get(place).has(id));
  }
  assert.ok(catalog.eventIndex.get('sgz-cao-cao-mobei-219').place.anchor);
  assert.notDeepEqual(catalog.eventIndex.get('sgz-cao-xiu-xunyang-226').place.anchor,catalog.gazetteer.places.get('wuchang').anchor);
  assert.equal(catalog.eventIndex.get('sgz-cao-cao-chencang-215').place.anchor,null);
  for(const id of ['sgz-sun-quan-juchao-234','sgz-zhen-chaoyang-burial-230','sgz-guo-shouyang-burial-235','sgz-cao-rui-gaoping-burial-239','sgz-guanqiu-jian-liaodong-237','sgz-cao-rui-east-campaign-234','sgz-zhuge-three-commandery-228']){
    assert.equal(catalog.eventIndex.get(id).place.anchor,null,id);
  }
  assert.equal(catalog.eventIndex.get('sgz-cao-rui-childhood').time.startYear,null);
  assert.ok(catalog.eventIndex.get('sgz-zhuge-wei-south-234').originalEvidence.some(w=>w.citation.volume===35&&w.citation.quote.includes('五丈原')));
  const acts=getActivities(catalog.eventsByPerson.get('p-0124'),'p-0124');
  assert.ok(acts.some(e=>e.id==='sgz-cao-rui-mobei-232'));
  assert.ok(acts.some(e=>e.id==='sgz-cao-rui-shouchun-234'));
  for(const id of ['sun-quan-xincheng','sgz-cao-rui-east-campaign-234','sgz-cao-rui-zhen-temple-ye','sgz-cao-rui-tingsong-229','sgz-cao-rui-xuchang-palaces-232','sgz-shouguang-meteorite-235','sgz-weisu-sacrifice-237','sgz-sima-yi-henei-239']){
    assert.ok(!acts.some(e=>e.id===id),id);
  }
  assert.ok(catalog.eventIndex.get('sgz-bi-gui-yinguan-233').unresolvedPeople.some(p=>p.name==='毕轨'&&p.presence==='attested'));
  assert.ok(catalog.eventIndex.get('cao-rui-dies').originalEvidence.some(w=>w.citation.paragraphId==='sgz-v03-p0043'));
});
