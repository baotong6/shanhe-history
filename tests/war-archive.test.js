import {warMapTree} from '../src/components/battle-directory.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {wars, campaigns} from '../data/novels/shaosong/wars.js';
import {createCatalog} from '../src/utils/catalog.js';
import {novelInput} from '../src/utils/novel.js';
import {archiveHref, archiveIndex, mapArchiveNavigation, warMapHref} from '../src/utils/wars.js';
import {battleBackground, battleGroups, battleSeries, positionSnapshot, sharedGeometry} from '../src/map/battle.js';
import {SHELL} from '../src/pwa-resources.js';

const project=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
const catalog=createCatalog(novelInput(project));
catalog.gazetteer={places:new Map(project.places.map(place=>[place.id,place]))};
const index=archiveIndex(catalog);
const options={warId:'western-xia-war'};

test('archive categories resolve to existing events, people and maps',()=>{
  assert.equal(wars.filter(war=>!war.parallel).length,6);
  assert.equal(wars.filter(war=>war.parallel).length,1);
  assert.equal(index.wars.size,wars.length);
  assert.equal(index.campaigns.size,campaigns.length);
  for(const war of wars){
    const row=index.wars.get(war.id);
    assert.ok(row.start.time.startYear<=row.end.time.endYear);
    assert.ok(war.commanderIds.every(id=>catalog.personIndex.has(id)));
    assert.ok(war.campaigns.every(id=>index.campaigns.has(id)));
    for(const id of [...war.bounds,...war.eventIds])
      assert.ok(catalog.eventIndex.has('shaosong-event-'+id));
  }
  for(const c of campaigns){
    assert.ok(index.campaigns.get(c.id).events.length);
    assert.ok([c.mapId,...c.battlefieldIds].filter(Boolean).every(key=>index.maps.has(key)));
    if(c.focusPlace)assert.ok(index.place(c.focusPlace)?.anchor,c.focusPlace);
  }
  assert.equal(index.campaigns.get('shanzhou-defense').warIds.length,2);
  assert.ok(index.forPerson('shaosong-person-04').some(({war})=>war.id==='western-xia-war'));
  assert.ok(index.forEvent('shaosong-event-2000').some(({war,matches})=>war.id==='western-xia-war'&&matches.some(c=>c.id==='xingling')));
});

test('Xia overview, campaigns and all five original local maps retain their reading paths',()=>{
  const war=index.wars.get('western-xia-war');
  assert.equal(war.campaigns.length,4);
  assert.equal(new Set(war.campaigns.flatMap(c=>c.battlefieldIds)).size,5);
  assert.deepEqual(battleGroups(index.maps.get(war.mapId).events).map(g=>g.name),[
    '东西牵制','西辽东征与折返','倚河北进与破城','横山瓦解与灵州决战','河套争夺','会盟与战后秩序',
  ]);
  assert.equal(mapArchiveNavigation(index,'xia-war',options).targets.length,4);
  assert.ok(mapArchiveNavigation(index,'xia-war',{...options,limit:307}).targets.every(target=>!target.href.includes('xingling')));
  const regional=mapArchiveNavigation(index,'xia-xingling',options);
  assert.ok(regional.targets.some(target=>target.href===warMapHref('xia-lingzhou',{war:'western-xia-war',campaign:'xingling'})));
  const local=mapArchiveNavigation(index,'xia-lingzhou',{...options,limit:321});
  assert.equal(local.breadcrumbs.at(-1)[1],archiveHref('western-xia-war','xingling',321));
  assert.ok(SHELL.includes('wars.html'));
  assert.ok(SHELL.includes('data/novels/shaosong/wars.js'));
});

test('灭夏专题独立归档，战役编号优先打开当前可读的局部地图',()=>{
  const war=index.wars.get('western-xia-war');
  assert.deepEqual(war.topics.map(topic=>topic.key),['yudu-flight','hongxiu-mission']);
  for(const topic of war.topics)assert.equal(index.mapContext(topic.key,'guanxi-war').war.id,war.id);
  const {targets}=mapArchiveNavigation(index,war.mapId,{warId:war.id});
  assert.equal(targets[0].mapKey,'xia-river');
  assert.equal(targets[0].href,warMapHref('xia-river',{war:war.id,campaign:'xingling'}));
  assert.ok(targets.some(target=>target.mapKey==='xia-hexi'));
  const region=index.maps.get('xia-xingling');
  const localIds=new Set(index.campaigns.get('xingling').battlefields.flatMap(f=>f.events.map(e=>e.id)));
  const early=region.events.find(e=>!localIds.has(e.id));
  assert.ok(early);
  const filtered=mapArchiveNavigation(index,war.mapId,{warId:war.id,withinMap:true,visibleIds:new Set([early.id])});
  assert.ok(filtered.targets.some(target=>target.mapKey===region.key));
});

test('all seven wars and all indexed campaigns have playable maps tied to existing records',()=>{
  for(const entry of [...index.wars.values(),...index.campaigns.values()]){
    const map=index.maps.get(entry.mapId);
    assert.ok(map?.events.length,entry.id);
    assert.ok(map.events.every(event=>catalog.eventIndex.has(event.id)),entry.id);
  }
  for(const id of ['pujin-east-bank','tieling-huishui','hedong-city-night','taiyuan-siege','huolu-battle','hutuo-bridge','huangshui-camp','yuanjiang-siege']){
    const map=index.maps.get(id);
    assert.ok(map.events.every(event=>event.schematic.units.length),id);
    assert.ok(SHELL.includes(`assets/map/${id}.svg`));
  }
  assert.ok(index.maps.get('huai').events.some(event=>event.id==='shaosong-event-063'));
  assert.deepEqual(mapArchiveNavigation(index,'region-hedong-campaign',{warId:'northern-expedition',limit:396}).targets.map(node=>node.mapKey),['pujin-east-bank','tieling-huishui','hedong-city-night','queshu-valley']);
});


test('Huolu keeps one ordered battle timeline when the pursuit switches map frames',()=>{
  const map=index.maps.get('huolu-battle');
  const series=battleSeries(catalog.stories,map.events[0]);
  assert.deepEqual(battleGroups(series).map(group=>group.name),[
    '雨中相持','石桥与前坡','上游交战','高地决战','滹沱河浮桥追击',
  ]);
  const approach=series.find(event=>event.id==='shaosong-event-2509');
  const pursuit=series.find(event=>event.id==='shaosong-event-2510');
  assert.equal(series[series.indexOf(approach)+1],pursuit);
  assert.equal(battleBackground(approach),'huolu-battle.svg');
  assert.equal(battleBackground(pursuit),'hutuo-bridge.svg');
  assert.notDeepEqual(sharedGeometry(approach).bounds,sharedGeometry(pursuit).bounds);
  const oldLink=index.maps.get('hutuo-bridge');
  assert.equal(battleBackground(oldLink.events[0]),battleBackground(pursuit));
  const beforePursuit=battleSeries(catalog.stories.filter(event=>event.chapter<416),map.events[0]);
  assert.ok(beforePursuit.every(event=>battleBackground(event)==='huolu-battle.svg'));
});

test('Taiyuan tracks siege works and reveals the breaches in narrative order',()=>{
  const map=index.maps.get('taiyuan-siege');
  const series=battleSeries(catalog.stories,map.events[0]);
  assert.deepEqual(battleGroups(series).map(group=>group.name),[
    '东南立寨与接战','三面围城','城西汾水工事','除夕三面作业','西南破口','东北破口',
  ]);
  assert.deepEqual([...new Set(series.map(event=>event.chapter))],[397,398,399,400]);
  for(const event of series)assert.equal(battleBackground(event),'taiyuan-siege.svg');
  const before=series.filter(event=>event.id<'shaosong-event-2484');
  assert.ok(before.every(event=>event.schematic.units.every(unit=>!unit.label.includes('破口'))));
  const [southwest,northeast]=series.slice(-2);
  assert.ok(southwest.schematic.units.some(unit=>unit.label==='西南破口'));
  assert.ok(southwest.schematic.units.every(unit=>unit.label!=='东北破口'));
  assert.ok(northeast.schematic.units.some(unit=>unit.label==='东北破口'));
  assert.match(northeast.schematic.note,/一刻钟后/);
});


test('atlas groups strategic, regional and local maps under wars at the current reading progress',()=>{
  const visible=catalog.stories.filter(event=>event.chapter<=398);
  const {wars}=warMapTree(index,visible);
  const north=wars.find(war=>war.id==='northern-expedition');
  assert.equal(north.map.key,'northern-war');
  const hedong=north.campaigns.find(campaign=>campaign.id==='hedong-campaign');
  assert.equal(hedong.map.key,'region-hedong-campaign');
  assert.deepEqual(hedong.fields.map(field=>field.key),['pujin-east-bank','tieling-huishui','hedong-city-night','queshu-valley','taiyuan-siege']);
  assert.ok(hedong.fields.every(field=>field.events.every(event=>event.chapter<=398)));
  assert.ok(!north.campaigns.some(campaign=>campaign.id==='huolu-campaign'));
  const navigation=mapArchiveNavigation(index,hedong.map.key,{
    warId:north.id,campaignId:hedong.id,withinMap:true,visibleIds:new Set(visible.map(event=>event.id)),
  });
  assert.deepEqual(navigation.targets.map(node=>node.mapKey),['pujin-east-bank','tieling-huishui','hedong-city-night','queshu-valley','taiyuan-siege']);
  assert.deepEqual(navigation.mapTrail,[[north.name,north.map.key]]);
});


test('Hedong city map uses the west gates, east-side office and existing chapter references',()=>{
  const map=index.maps.get('hedong-city-night');
  const scenes=battleSeries(catalog.stories,map.events[0]);
  assert.deepEqual(scenes.map(event=>event.id),[2388,2389,2390,2391].map(id=>`shaosong-event-${id}`));
  assert.equal(scenes[1].schematic.routes.length,2);
  assert.ok(scenes[1].schematic.routes.every(route=>route[0][0]<route.at(-1)[0]));
  assert.match(scenes.at(-1).schematic.note,/第五十四章.*随军笔记/);
  assert.ok(scenes.every(event=>battleBackground(event)==='hedong-city-night.svg'));
});


test('Tieling keeps both map frames in one series and leaves the disputed flank route open',()=>{
  const map=index.maps.get('tieling-huishui');
  const scenes=battleSeries(catalog.stories,map.events[0]);
  assert.deepEqual(battleGroups(scenes).map(group=>group.name),[
    '铁岭关反复争夺','铁岭关南北相持','浍水两岸布阵','西冷山口阻援','汾水南岸交战','关北再攻与金军撤出',
  ]);
  assert.deepEqual([...new Set(scenes.map(event=>event.chapter))],[373,374,375,376,377]);
  const disputed=scenes.find(event=>event.id==='shaosong-event-2364');
  assert.match(disputed.schematic.note,/南面的丘陵.*北侧来袭/);
  assert.deepEqual(disputed.schematic.routes,[]);
  assert.equal(battleBackground(disputed),'fen-south-flank.svg');
  assert.equal(battleBackground(scenes.at(-1)),'tieling-huishui.svg');
  assert.ok(SHELL.includes('assets/map/fen-south-flank.svg'));
});


test('Pujin unfolds one sourced combat event into three ordered east-bank scenes',()=>{
  const map=index.maps.get('pujin-east-bank');
  const scenes=battleSeries(catalog.stories,map.events[0]);
  assert.equal(map.nodeCount,6);
  assert.deepEqual(battleGroups(scenes).map(group=>group.name),[
    '渡河前的两岸部署','宋军渡河','东岸阻击与突破','战后分兵',
  ]);
  assert.deepEqual(scenes.slice(2,5).map(event=>event.title),[
    '呼延通登岸，金军出城阻击','解元与成闵接续登岸','王胜督主力渡河，东岸阻击溃散',
  ]);
  assert.ok(scenes.slice(2,5).every(event=>event.id==='shaosong-event-2345'));
  assert.ok(scenes.every(event=>battleBackground(event)==='pujin-east-bank.svg'));
  const earlier=battleSeries(catalog.stories.filter(event=>event.chapter<372),map.events[0]);
  assert.deepEqual(earlier.map(event=>event.id),['shaosong-event-2342','shaosong-event-2343']);
});

test('every strategic and regional map has sourced positions within its initial bounds',()=>{
  for(const entry of [...wars,...campaigns]){
    const map=index.maps.get(entry.mapId);
    const geometry=sharedGeometry(map.events[0]);
    assert.ok(geometry.positions?.length,entry.id);
    for(const position of geometry.positions){
      assert.ok(catalog.eventIndex.has('shaosong-event-'+String(position.event).padStart(3,'0')),entry.id);
      assert.ok(catalog.gazetteer.places.has(position.id),position.id);
      assert.ok(position.point.every((coordinate,axis)=>
        coordinate>=geometry.bounds[0][axis]&&coordinate<=geometry.bounds[1][axis]),position.id);
    }
    assert.ok(map.events.some(event=>sharedGeometry(event).focus),entry.id);
  }
});

test('strategic positions reveal a transfer of control in narrative order',()=>{
  const geometry=sharedGeometry(index.maps.get('northern-war').events[0]);
  const taiyuan=(now,previous)=>positionSnapshot(geometry.positions,now,previous)
    .find(position=>position.id==='shaosong-taiyuan');
  assert.equal(taiyuan(2483,2326).side,'jin');
  assert.equal(taiyuan(2483,2326).current,false);
  assert.equal(taiyuan(2484,2483).state,'争夺');
  assert.equal(taiyuan(2485,2484).side,'song');
  assert.equal(taiyuan(2485,2484).state,'据守');
  assert.equal(taiyuan(2485,2484).current,true);
});

test('Queshu Valley links from Hedong and reveals the north gate with chapter 69',()=>{
  const map=index.maps.get('queshu-valley');
  const scenes=battleSeries(catalog.stories,map.events[0]);
  assert.equal(map.nodeCount,6);
  assert.deepEqual(battleGroups(scenes).map(group=>group.name),[
    '金军留兵层层设防','沿汾水推进','破关后全军北进',
  ]);
  assert.deepEqual(scenes.slice(1,4).map(scene=>scene.title),[
    '宋军从阳凉南关打开谷道','金军沿谷逐段退守，宋军取灵石城','牛皋部先登，阳凉北关失守',
  ]);
  const before=battleSeries(catalog.stories.filter(event=>event.chapter<396),map.events[0]);
  assert.deepEqual(before.map(scene=>scene.id),['shaosong-event-2398']);
  assert.ok(scenes.every(scene=>battleBackground(scene)==='queshu-valley.svg'));
  assert.ok(SHELL.includes('assets/map/queshu-valley.svg'));
});


test('Taiping encounter plays five sourced steps before the Huolu decision',()=>{
  const map=index.maps.get('taiping-rain-skirmish');
  const scenes=battleSeries(catalog.stories,map.events[0]);
  assert.equal(map.nodeCount,5);
  assert.ok(scenes.every(scene=>scene.id==='shaosong-event-2498'&&battleBackground(scene)==='huolu-battle.svg'));
  assert.match(scenes[1].schematic.note,/牛皋.*接回伤员/);
  assert.match(scenes[2].schematic.note,/兀术转向/);
  assert.match(scenes.at(-1).title,/暴雨中双方后撤/);
  const links=limit=>mapArchiveNavigation(index,'region-huolu-campaign',{warId:'northern-expedition',limit})
    .targets.map(target=>target.mapKey);
  assert.ok(!links(407).includes(map.key));
  assert.equal(links(408)[0],map.key);
});


test('Hutuo crossing preserves the same ordered retreat and pursuit in both entrances',()=>{
  const playback=key=>battleSeries(catalog.stories,index.maps.get(key).events[0]);
  const local=playback('hutuo-bridge');
  const linked=playback('huolu-battle').filter(scene=>battleBackground(scene)==='hutuo-bridge.svg');
  assert.deepEqual(linked.map(scene=>scene.title),local.map(scene=>scene.title));
  assert.equal(local.length,6);
  assert.deepEqual(local.slice(2,5).map(scene=>scene.title),[
    '成闵等部迎面接战，蒲速越被斩','宋军追压溃军，夺下浮桥','宋军游骑渡河北探真定',
  ]);
  assert.ok(local.slice(2,5).every(scene=>scene.id==='shaosong-event-2511'));
  assert.ok(local.slice(0,3).every(scene=>scene.schematic.units.every(unit=>!unit.label.includes('夺下'))));
});
