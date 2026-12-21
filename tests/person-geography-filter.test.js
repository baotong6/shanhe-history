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
    assert.equal(filtered.length,3);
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
