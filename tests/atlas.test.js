import test from 'node:test';
import assert from 'node:assert/strict';
import {readDatasets, validateData, findDuplicates} from '../scripts/validate-data.js';
import {createCatalog, dateText, isLiterary} from '../src/utils/catalog.js';
import {getActivities, getTrajectory} from '../src/utils/activities.js';
import {searchCatalog} from '../src/search/index.js';
import {matchesTime, nearestHandle, nextPlaybackYear} from '../src/timeline/model.js';
import {nearbyPlaces} from '../src/utils/local-places.js';
import {createLabelLayout, nearestVisibleOffset} from '../src/map/label-layout.js';
import {groupByAnchor} from '../src/map/clustering.js';

const files = await readDatasets();
const catalog = createCatalog(files);

test('first batch passes structural, citation and duplicate checks', () => {
  const report = validateData(files);
  assert.deepEqual(report.issues, []);
  assert.deepEqual(report.duplicateCandidates, []);
  assert.ok(report.counts.historicalEvents >= 100);
  assert.equal(report.counts.chapters, 120);
  assert.ok(report.counts.chaptersWithStory < 120);
  assert.ok(report.counts.unlocatedPlaces.length > 0);
});

test('preserves v0.2 IDs in the correct historical or literary collection', () => {
  const originalStories = ['peach-oath','three-visits','borrow-arrows'];
  const originalHistorical = [
    'liu-bei-zhuo','liu-bei-pingyuan','liu-bei-xuzhou','battle-xiapi','liu-bei-visits-zhuge',
    'battle-changban','battle-red-cliffs','liu-bei-enthroned','sun-quan-e','sun-quan-jianye',
    'yellow-turbans','zhuge-hanzhong','fall-of-shu','fall-of-wu','han-court-in-xu',
  ];
  for (const id of originalStories) assert.equal(catalog.eventIndex.get(id).kind,'literary');
  for (const id of originalHistorical) assert.equal(catalog.eventIndex.get(id).kind,'historical');
  assert.equal(Math.min(...catalog.historicalEvents.map(e => e.time.startYear)),184);
  assert.equal(Math.max(...catalog.historicalEvents.map(e => e.time.endYear)),280);
});

test('source variants, literary parallels and person edges resolve both ways', () => {
  const historical = catalog.eventIndex.get('liu-bei-visits-zhuge');
  const person = historical.people.find(p => p.name === '诸葛亮');
  assert.ok(catalog.eventsByPerson.get(person.id).includes(historical));
  assert.ok(historical.accounts[0].references.some(ref => ref.workTitle.includes('裴松之注')));
  const [pair] = catalog.parallels.get(historical.id);
  assert.equal(pair.literary.id,'three-visits');
  assert.equal(catalog.parallels.get(pair.literary.id)[0],pair);
  assert.equal(pair.literary.references[0].sourceType,'文学演义');
  assert.equal(catalog.eventIndex.get('guan-yu-captured').place.anchor,null);
});

test('validator catches a novel cited as history and unrelated or falsely geolocated edges', () => {
  const changed = structuredClone(files);
  changed.events[0].citations[0].sourceId = 'novel-1';
  changed.relationships.participations.find(edge => edge.context === 'literary').presence = 'attested';
  changed.relationships.participations[1].personId = 'missing-person';
  const {issues} = validateData(changed);
  assert.ok(issues.some(message => message.includes('引入非史事证据')));
  assert.ok(issues.some(message => message.includes('在地依据无效')));
  assert.ok(issues.some(message => message.includes('参与边指向不存在')));
});

test('detects exact and similar titles with overlapping dates, preserving different years', () => {
  const start = {id:'one',title:'曹操攻克邺城',placeId:'ye',time:{startYear:204,endYear:204}};
  const exact = {...start,id:'exact',title:'曹操攻克邺城。'};
  const similar = {...start,id:'similar',title:'曹操攻克邺'};
  const later = {...exact,id:'later',time:{startYear:210,endYear:210}};
  assert.deepEqual(findDuplicates([start,exact,later]).map(item => item.right), ['exact']);
  assert.deepEqual(findDuplicates([start,similar]).map(item => item.right), ['similar']);
});

test('time ranges include activity end dates and use inclusive bounds', () => {
  const activity = catalog.eventIndex.get('zhuge-hanzhong');
  const battle = catalog.eventIndex.get('battle-red-cliffs');
  const duration = catalog.eventIndex.get('han-court-in-xu');
  assert.equal(matchesTime(activity,{mode:'year',start:234,end:234}),true);
  assert.equal(matchesTime(activity,{mode:'year',start:235,end:235}),false);
  assert.equal(matchesTime(duration,{mode:'range',start:197,end:205}),true);
  assert.equal(matchesTime(battle,{mode:'range',start:208,end:220}),true);
  assert.equal(matchesTime(battle,{mode:'through',start:184,end:207}),false);
  assert.equal(matchesTime(battle,{mode:'through',start:184,end:208}),true);
  assert.equal(matchesTime(battle,{mode:'range',start:184,end:280,periodId:'three-kingdoms'}),false);
  assert.equal(dateText(catalog.eventIndex.get('three-visits').time),'约 207 年');
  assert.equal(dateText(activity.time),'227—234 年');
  assert.equal(nextPlaybackYear(-1),1);
  assert.equal(nearestHandle(184,208,208),'start');
});

test('person activities exclude literature, unknown anchors and mentions without presence', () => {
  const person = catalog.people.find(p => p.name === '关羽');
  const events = catalog.eventsByPerson.get(person.id);
  const stops = getActivities(events,person.id);
  assert.ok(stops.some(event => event.id === 'guan-yu-boma'));
  assert.ok(stops.every(event => !isLiterary(event) && event.place.anchor));
  assert.ok(!stops.some(event => event.id === 'warm-wine-huaxiong' || event.id === 'guan-yu-captured'));
  assert.ok(!stops.some(event => event.id === 'xiangshui-agreement'));
  const nearby = {id:'other',anchor:{lat:9,lon:10}};
  const make = (id,start,place,precision = 'exact',end = start) => ({
    id, place, placeId:place.id, time:{startYear:start,endYear:end,precision},
  });
  const first = catalog.eventIndex.get('guan-yu-boma').place;
  assert.equal(getTrajectory([make('a',200,first),make('b',203,nearby)]).length,1);
  assert.equal(getTrajectory([make('a',200,first),make('b',200,nearby),make('c',203,nearby)]).length,0);
  assert.equal(getTrajectory([make('a',200,first,'approximate'),make('b',203,nearby)]).length,0);
  assert.equal(getTrajectory([make('a',200,first,'range',203),make('b',203,nearby)]).length,0);
});

test('search covers historic and modern places, aliases, event text and literature', () => {
  assert.equal(searchCatalog(catalog,'建业')[0].data.id,'jianye');
  assert.equal(searchCatalog(catalog,' 孔 明 ')[0].data.name,'诸葛亮');
  assert.equal(searchCatalog(catalog,'武昌区')[0].kind,'modern');
  assert.equal(searchCatalog(catalog,'古邳镇')[0].kind,'modern');
  assert.equal(searchCatalog(catalog,'草船借箭')[0].data.id,'borrow-arrows');
  assert.ok(searchCatalog(catalog,'南阳').some(item => item.data.id === 'longzhong'));
  assert.deepEqual(searchCatalog(catalog,'不存在的测试地名'),[]);
});

test('手机面板只移动被挡的选中区域，按最近可见空位处理边角', () => {
  const view = {left:0,right:390,top:0,bottom:600};
  const selected = {left:100,right:180,top:350,bottom:380};
  const bottom = {left:8,right:368,top:360,bottom:580};
  assert.deepEqual(nearestVisibleOffset(selected,view,[]),{x:0,y:0});
  assert.deepEqual(nearestVisibleOffset(selected,view,[bottom]),{x:0,y:-20});
  const left = {left:0,right:120,top:0,bottom:360};
  assert.deepEqual(nearestVisibleOffset(selected,view,[bottom,left]),{x:20,y:-20});
  assert.equal(nearestVisibleOffset(selected,view,[view]),null);
});

test('地名向图内排布，避开点位及已有标签，密集处保留选中地点', () => {
  const layout = createLabelLayout({x:200,y:100});
  const atEdge = layout.place({x:198,y:4},48,20,false);
  assert.equal(atEdge.direction,'left');
  assert.ok(atEdge.box.y1 >= 0);
  layout.reserve({x1:115,y1:43,x2:180,y2:62});
  layout.reserve({x1:18,y1:43,x2:86,y2:62});
  const center = {x:100,y:52};
  assert.equal(layout.place(center,60,20,false).direction,'top');
  assert.equal(layout.place(center,60,20,false).direction,'bottom');
  assert.equal(layout.place(center,60,20,false),undefined);
  assert.equal(layout.place(center,60,20,true).direction,'right');
  assert.equal(layout.place({x:-2,y:52},60,20,true),undefined);
});

test('地图保留邻近点，仅完全同坐标的地点共用点击入口', () => {
  const point = lon => ({place:{anchor:{lat:31,lon}},x:10,y:10});
  const a=point(116), b=point(116.001), c=point(116);
  assert.deepEqual(groupByAnchor([a,b,c]), [[a,c],[b]]);
});

test('附近地点包含 50 公里边界，范围外只提示最近的可定位地点',()=>{
  const point=lon=>({ancientName:String(lon),anchor:{lat:0,lon}});
  const origin={distanceTo:([,lon])=>lon*1000};
  const far=point(61), edge=point(50), close=point(1), outside=point(50.001);
  assert.deepEqual(nearbyPlaces([far,edge,outside,close],origin).within,[close,edge]);
  const empty=nearbyPlaces([{anchor:null},far,outside],origin);
  assert.deepEqual(empty.within,[]);
  assert.equal(empty.nearest,outside);
  assert.equal(nearbyPlaces([{anchor:null}],origin).nearest,undefined);
});
