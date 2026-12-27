import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadWorld} from '../src/atlas/world.js';
import {associatedMapRecords,personMapRecords} from '../src/utils/activities.js';
import {queryEvents} from '../src/atlas/query.js';

test('person facet includes dated secondary geographical links without rewriting primary locations',async()=>{
  const prior=globalThis.fetch;
  globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))});
  try {
    const catalog=await loadWorld({worldId:'three-kingdoms'});
    const person=catalog.people.find(p=>p.name==='公孙康');
    const filtered=queryEvents(catalog.events,{time:{start:184,end:280},mode:'events',person:person.id});
    const mapped=associatedMapRecords(catalog,filtered);
    const ids=rows=>[...new Set(rows.map(e=>e.placeId))].sort();
    assert.ok(filtered.some(event=>event.id==='sgz-v11-ning-suppressed'));
    assert.deepEqual(ids(mapped),['sgz-v03-site-liaodong','xiangping']);
    assert.deepEqual(ids(mapped),ids(personMapRecords(catalog,person.id)));
    assert.equal(catalog.eventIndex.get('sgz-v8-du-succession').placeId,null);
    assert.ok(catalog.gazetteer.linksByEvent.get('sgz-v8-du-succession').some(({place,role})=>place.id==='sgz-wei-geo-34ab96007d20'&&role==='封邑'&&!place.anchor));
    assert.ok(!mapped.some(e=>e.placeId==='han-geo-6078ce6e190c'));
    const one=filtered.filter(e=>e.time.startYear===204);
    assert.deepEqual(ids(associatedMapRecords(catalog,one)),['sgz-v03-site-liaodong']);
    assert.deepEqual(associatedMapRecords(catalog,[]),[]);
  } finally {globalThis.fetch=prior;}
});

test('all historical person maps retain the complete profile locations at full range',async()=>{
  const prior=globalThis.fetch;
  globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))});
  try {
    const {queryAtlasEvents}=await import('../src/atlas/query.js');
    const catalog=await loadWorld({worldId:'three-kingdoms'});
    const range={mode:'range',start:150,end:280,periodId:''};
    const ids=rows=>[...new Set(rows.map(e=>e.placeId))].sort();
    const filters={time:range,mode:'events',source:'historical'};
    const zan=catalog.people.find(p=>p.name==='公孙瓒');
    const birth=catalog.eventIndex.get('sgz-v8-native-lingzhi');
    assert.equal(birth.time.startYear,null);
    assert.ok(!catalog.events.includes(birth));
    const full=queryAtlasEvents(catalog,{...filters,person:zan.id});
    assert.ok(full.includes(birth));
    assert.ok(ids(associatedMapRecords(catalog,full)).includes('lingzhi'));
    assert.ok(!queryAtlasEvents(catalog,{...filters,person:zan.id,time:{mode:'year',start:199,end:199,periodId:''}}).includes(birth));
    assert.ok(!queryAtlasEvents(catalog,{...filters,person:zan.id,source:'literary'}).includes(birth));
    assert.ok(!queryAtlasEvents(catalog,filters).includes(birth));
    for(const person of catalog.people){
      const records=queryAtlasEvents(catalog,{...filters,person:person.id});
      assert.deepEqual(ids(associatedMapRecords(catalog,records)),ids(personMapRecords(catalog,person.id)),person.name);
    }
    console.log('profile/map parity checked for',catalog.people.length,'people');
  } finally {globalThis.fetch=prior;}
});
