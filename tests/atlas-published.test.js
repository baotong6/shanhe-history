import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {loadWorld} from '../src/atlas/world.js';
import {archiveIndex} from '../src/utils/wars.js';
import {battleBackground,battleSeries,sharedGeometry} from '../src/map/battle.js';
import {PRECACHE,publicCacheKey} from '../src/pwa-resources.js';
import {readRoute} from '../src/atlas/route.js';

test('static reader preserves deep links, staged evidence, aliases, frames and offline keys', async()=>{
  const original=globalThis.fetch, requests=[];
  const data=new URL('../data/',import.meta.url);
  const {worlds}=JSON.parse(await readFile(new URL('catalog.json',data),'utf8'));
  globalThis.fetch=async url=>{
    requests.push(url.pathname);
    const path=url.pathname.split('/data/').pop();
    assert.ok(publicCacheKey('https://example.org/project/data/'+path,'https://example.org/project/'));
    return {ok:true,json:async()=>JSON.parse(await readFile(url,'utf8'))};
  };
  try{
    const config=readRoute(new URLSearchParams('id=shaosong-person-183'),worlds);
    const novel=await loadWorld({config});
    const p=novel.personIndex.get('shaosong-person-183');
    assert.equal(p.name,'张宪');
    assert.equal(novel.personIndex.get(p.id),p);
    assert.ok(!requests.some(p=>/project\.json|\/(?:events|people|places)-\d+\.json|\/battle-/.test(p)));
    await novel.hydrate('person',p);
    assert.ok(novel.eventsByPerson.get(p.id).some(e=>e.participations.some(x=>x.person===p&&x.presence==='attested')));
    const scene=archiveIndex(novel).maps.get('huolu-battle').events.find(e=>e.id==='shaosong-event-2510');
    const full=await novel.prepareBattle(scene);
    assert.equal(battleBackground(full),'hutuo-bridge.svg');
    assert.ok(sharedGeometry(full).units.length);
    assert.ok(battleSeries(novel.events,full).length>1);
    const count=requests.length;
    await novel.prepareBattle(scene);
    assert.equal(requests.length,count);
    const history=await loadWorld({config:worlds[0]});
    const redCliffs=history.eventIndex.get('battle-red-cliffs');
    await history.hydrate('event',redCliffs);
    assert.ok(redCliffs.references.length&&redCliffs.detail);
    assert.ok(redCliffs.participations.every(edge=>edge.person===history.personIndex.get(edge.personId)));
    assert.ok(!PRECACHE.some(path=>/project\.json|battle-view|battle-.*svg|data\/sgz\//.test(path)));
  }finally{globalThis.fetch=original;}
});
