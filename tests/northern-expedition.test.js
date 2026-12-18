import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCatalog} from '../src/utils/catalog.js';
import {novelInput} from '../src/utils/novel.js';
import {battleDirectory, battleGroups, battleOptions, battleSeries, hasBattle, sharedGeometry} from '../src/map/battle.js';
import {battleCampaign, battlefields, warScenes} from '../src/map/battlefields.js';
import {SHELL} from '../src/pwa-resources.js';

const project=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
const catalog=createCatalog(novelInput(project));
const maps=events=>battleDirectory(events).filter(entry=>battleCampaign(entry.key)==='北伐灭金');

test('northern expedition directory and switcher only use scenes within reading progress',()=>{
  const through=chapter=>catalog.stories.filter(event=>event.chapter<=chapter&&hasBattle(event));
  assert.deepEqual(maps(through(368)),[]);
  assert.deepEqual(maps(through(384)).map(map=>map.key),['northern-war']);
  const visible=through(388);
  const [war,local]=maps(visible);
  assert.equal(local.key,'northern-daming');
  for(const entry of [war,local]){
    assert.deepEqual(battleSeries(visible,entry.events[0]),entry.events);
    assert.ok(entry.events.every(event=>event.chapter<=388));
  }
  assert.equal(battleGroups(local.events).at(-1).name,'北垒拒援与合围');
  const shared=catalog.eventIndex.get('shaosong-event-2404');
  assert.deepEqual(battleOptions(shared).map(event=>event.schematic.battlefield),['northern-war','northern-daming','region-daming-campaign']);
});

test('northern expedition routes and local stages have valid event and map references',()=>{
  for(const [war, scenes] of Object.entries(warScenes).filter(([key])=>key.startsWith('northern-'))){
    const frame=battlefields[war];
    assert.ok(frame.places.every(id=>project.places.some(place=>place.id===id)));
    for(const id of Object.keys(scenes)){
      const event=catalog.eventIndex.get('shaosong-event-'+id);
      assert.ok(event,id);
      const variant=battleOptions(event).find(option=>option.schematic.battlefield===war);
      const geometry=sharedGeometry(variant);
      assert.ok(geometry.bounds.flat().every(Number.isFinite));
      if(!frame.geographic) {
        assert.ok(geometry.units.length);
        assert.equal(geometry.routes.length,geometry.routeSides.length);
      }
    }
    for(const track of frame.tracks??[]){
      assert.ok(track.stops.every((stop,i)=>scenes[stop.event]&&(!i||stop.event>track.stops[i-1].event)));
    }
  }
  for(const path of ['data/novels/shaosong/northern-expedition.js','assets/map/daming-battle.svg']){
    assert.ok(SHELL.includes(path));
  }
});

test('Daming combines the fleet transfer, northern relief and both frozen fronts before the breach',()=>{
  const entry=battleDirectory(catalog.stories).find(map=>map.key==='northern-daming');
  const scenes=battleSeries(catalog.stories,entry.events[0]);
  assert.deepEqual(battleGroups(scenes).map(group=>group.name),[
    '双城对峙与水军换道','北垒拒援与合围','封冻后的东西两线','除夕破城',
  ]);
  assert.equal(scenes.length,29);
  assert.ok(scenes.every(scene=>scene.schematic.note));
  const find=id=>scenes.findIndex(event=>event.id===`shaosong-event-${id}`);
  assert.ok(find(2410)<find(2418)&&find(2418)<find(2422));
  assert.equal(scenes[find(2441)].schematic.phase,scenes[find(2444)].schematic.phase);
  assert.ok(scenes.slice(0,find(2483)).every(event=>event.schematic.units.every(unit=>!unit.label.includes('北门破口'))));
  assert.ok(find(2483)<find(2486));
});
