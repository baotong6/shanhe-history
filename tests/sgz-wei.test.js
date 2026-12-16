import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadCatalog,dateText} from '../src/utils/catalog.js';
import {getTrajectory} from '../src/utils/activities.js';
import {matchesTime} from '../src/timeline/model.js';

test('Wei chapters, uncertain dates, independent witnesses and place roles',async()=>{
  const prior=globalThis.fetch;
  globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))});
  let catalog;
  try {catalog=await loadCatalog();}finally{globalThis.fetch=prior;}
  const at=id=>catalog.eventIndex.get('sgz-wei-'+id);
  const added=catalog.records.filter(e=>/^sgz-wei-\d\d-/.test(e.id));
  for(let v=4;v<=30;v++)assert.ok(added.some(e=>e.citation.volume===v));
  const trip=at('11-14-1');
  assert.equal(trip.place.id,'changan');
  assert.match(dateText(trip.time),/190—193 年间某时/);
  for(const year of [189,190,192,193,194])
    assert.equal(matchesTime(trip,{mode:'year',start:year,end:year}),year>=190&&year<=193);
  assert.deepEqual(getTrajectory([trip,at('20-7-1')]),[]);
  assert.equal(at('08-1-1').time.startYear,null);
  assert.equal(at('08-1-1').place.id,'zhuojun');
  assert.equal(at('20-7-1').time.era,'景初');
  assert.equal(at('20-7-2').time.startYear,239);
  assert.equal(at('20-7-3').placeId,null);
  assert.equal(at('20-7-3').participations[0].presence,'unspecified');
  assert.equal(at('25-1-1').place.id,catalog.eventIndex.get('sgz-cao-cao-xiping-203').place.id);
  assert.equal(at('25-1-1').place.anchor,null);
  assert.deepEqual([...new Set(at('26-12-1').originalEvidence.map(x=>x.citation.volume))],[26,30]);
  assert.ok(at('04-32-2').place.anchor);
  assert.equal(at('04-32-2').place.id,at('22-24-1').place.id);
  assert.equal(catalog.eventIndex.get('sgz-guo-dowager-dies-235').place.id,'xu');
  console.log('Dates',Object.fromEntries(['range','approximate','sequence'].map(k=>[k,added.filter(e=>e.time.precision===k).length])));
  console.log('New records, dated on map, site records, displayed pins',added.length,added.filter(e=>e.place.anchor&&catalog.events.includes(e)).length,catalog.records.length,catalog.events.filter(e=>e.place.anchor).length);
});
