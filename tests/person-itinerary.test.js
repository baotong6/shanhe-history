import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {getActivities,getPersonItinerary,getNovelTrajectory,getTrajectory} from '../src/utils/activities.js';
import {loadWorld} from '../src/atlas/world.js';

const places=['a','b','c','d'].map((id,i)=>({id,ancientName:id,anchor:{lat:32+i,lon:110+i}}));
const event=(id,index,time,chapter)=>({id,placeId:places[index].id,place:places[index],time,chapter});
const month=(year,m)=>({startYear:year,endYear:year,precision:'month',original:year+'年',month:m});
const year=(y)=>({startYear:y,endYear:y,precision:'exact'});

test('novel itinerary keeps intra-chapter movement and later returns',()=>{
  const rows=[
    event('shaosong-event-4',0,year(1127),2),
    event('shaosong-event-2',1,year(1127),1),
    event('shaosong-event-1',0,year(1127),1),
    event('shaosong-event-3',1,year(1127),1),
    event('shaosong-event-5',1,year(1127),2),
  ];
  const route=getPersonItinerary(rows,{novel:true});
  assert.deepEqual(route.groups.map(g=>g.stops[0].placeId),['a','b','a','b']);
  assert.equal(route.groups[1].stops[0].events.length,2);
  assert.equal(route.legs.length,3);
  assert.equal(route.legs[0].from.placeId,'a');
  assert.equal(route.legs[1].to.placeId,'a');
  // Bend signs are relative to travel direction: a return has reversed
  // normal vector and therefore occupies a separate physical lane.
  assert.ok(route.legs[0].lane*route.legs[1].lane>0);
  assert.ok(Math.abs(route.legs[2].lane)>Math.abs(route.legs[0].lane));
  assert.equal(route.undated,0);
});

test('historical route retains specific month ordering despite a broader year record',()=>{
  const broad=event('a',3,year(200));
  const rows=[event('1',0,month(200,2)),event('2',1,month(200,5)),broad,
    event('3',2,month(200,7))];
  const route=getPersonItinerary(rows);
  assert.ok(route.groups.find(g=>g.stops.some(s=>s.placeId==='d')).uncertain);
  assert.deepEqual(route.legs.map(l=>[l.from.placeId,l.to.placeId]),[['a','b'],['b','c']]);
  assert.ok(route.legs.every(l=>route.groups[l.fromIndex].end<route.groups[l.toIndex].start));
});

test('same-time ambiguity is listed, not converted into imaginary movement',()=>{
  const route=getPersonItinerary([
    event('1',0,month(200,1)),event('2',1,month(200,3)),event('3',2,month(200,3)),
    event('4',3,month(200,8)),event('5',0,{startYear:null,endYear:null,precision:'unknown'}),
  ]);
  assert.equal(route.groups[1].uncertain,true);
  assert.equal(route.groups[1].stops.length,2);
  assert.equal(route.undated,1);
  assert.deepEqual(route.legs.map(l=>[l.from.placeId,l.to.placeId]),[['a','d']]);
  assert.equal(route.legs[0].skipped,1);
});

test('published person archives produce useful routes without replacing geography',async()=>{
  const before=globalThis.fetch;
  globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))});
  try {
    for(const [world,name,novel] of [['shaosong','赵玖',true],['three-kingdoms','曹操',false]]){
      const catalog=await loadWorld({worldId:world}),person=catalog.people.find(p=>p.name===name);
      await catalog.hydrate('person',person);
      const activities=getActivities(catalog.eventsByPerson.get(person.id),person.id);
      const route=getPersonItinerary(activities,{novel});
      const old=novel?getNovelTrajectory(activities):getTrajectory(activities);
      assert.ok(route.legs.length>old.length,name+' gains route segments');
      assert.ok(route.legs.length>=10,name+' has a useful trajectory');
      assert.equal(route.groups.reduce((n,g)=>n+g.stops.reduce((s,p)=>s+p.events.length,0),0)+route.undated,activities.length);
      assert.ok(route.legs.every(l=>l.toIndex>l.fromIndex));
      if(!novel)assert.ok(route.legs.every(l=>route.groups[l.fromIndex].end<route.groups[l.toIndex].start));
    }
  }finally{globalThis.fetch=before;}
});

test('published Xia campaign routes include attested actions and keep reports and planned destinations out',async()=>{
  const before=globalThis.fetch;
  globalThis.fetch=async url=>({ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))});
  try {
    const catalog=await loadWorld({worldId:'shaosong'});
    const person=catalog.people.find(p=>p.name==='岳飞');
    await catalog.hydrate('person',person);
    const activities=getActivities(catalog.eventsByPerson.get(person.id),person.id);
    const ids=new Set(activities.map(e=>e.id));
    for(const id of ['1867','1874','1886','1890','1907','1910','1964','1985','2067'])
      assert.ok(ids.has('shaosong-event-'+id),id+' is a physical action');
    for(const id of ['1866','1912','1913','1914','1915','1918','1919','1921','1962','1997'])
      assert.ok(!ids.has('shaosong-event-'+id),id+' does not locate Yue Fei');
    const route=getPersonItinerary(activities,{novel:true});
    assert.ok(route.legs.some(leg=>leg.to.events.some(e=>e.id==='shaosong-event-1907')));
    assert.ok(route.groups.some(g=>g.stops.some(s=>s.events.some(e=>e.id==='shaosong-event-1985'))));
    for(const [name,id] of [['曲端','1874'],['胡闳休','1889'],['张宪','1886'],['王德','1997']]){
      const other=catalog.people.find(p=>p.name===name);
      await catalog.hydrate('person',other);
      assert.ok(getActivities(catalog.eventsByPerson.get(other.id),other.id).some(e=>e.id==='shaosong-event-'+id),name);
    }
  } finally {globalThis.fetch=before;}
});
