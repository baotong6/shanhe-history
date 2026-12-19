import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {historyStages,novelStages} from '../src/timeline/stages.js';
import {createCatalog} from '../src/utils/catalog.js';
import {novelInput,isShaosong} from '../src/utils/novel.js';
import {addGazetteer} from '../src/utils/gazetteer.js';
test('绍宋独立目录与引用完整',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 assert.equal(historyStages.filter(s=>s.available).length,1);
 assert.equal(novelStages.find(s=>s.id==='shaosong').available,true);
 assert.equal(p.chapters.length,p.coverage.throughChapter);
 const c=createCatalog(novelInput(p)); c.records=c.events;
 addGazetteer(c,{places:[],eventLinks:[]},[],{});
 assert.equal(c.events.filter(e=>e.chapter<=141).length,669);
 assert.equal(new Set(c.events.map(e=>e.id)).size,c.events.length);
 for(const e of c.events){assert.ok(e.place&&e.period&&e.references.length);assert.ok(e.people.every(Boolean));assert.ok(e.chapter<=p.coverage.throughChapter);assert.equal(e.kind,'literary');}
 assert.ok(isShaosong(new URLSearchParams('event=shaosong-event-001')));
 assert.ok(!isShaosong(new URLSearchParams('event=peach-oath')));
});
test('绍宋已录事件有地理说明，待考地点留空锚点',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const places=new Map(p.places.map(x=>[x.id,x]));
 for(const event of p.events){
  const place=places.get(event.placeId);
  assert.ok(place?.geographyStatus,event.title);
  if(event.geography.precision==='unknown'){
   assert.equal(place.anchor,null,event.title);
   assert.ok(event.geography.note&&place.evidence.length,event.title);
   continue;
  }
  assert.ok(place.anchor,event.title);
  assert.ok(Number.isFinite(place.anchor.lat)&&Math.abs(place.anchor.lat)<=90);
  assert.ok(Number.isFinite(place.anchor.lon)&&Math.abs(place.anchor.lon)<=180);
 }
});

test('绍宋第二卷保持全局章回编号、独立卷次和出处',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const c=createCatalog(novelInput(p));
 assert.deepEqual(c.chapters.filter(x=>x.volume===2).map(x=>[x.number,x.volume,x.volumeChapter]),Array.from({length:80},(_,i)=>[87+i,2,i+1]));
 assert.equal(new Set(c.chapters.map(x=>x.sourceId)).size,c.chapters.length);
 assert.equal(c.chapters.filter(x=>x.volume===2).at(-1).number,166);
 const records=c.events.filter(e=>e.chapter>86&&e.chapter<=166);
 assert.equal(records.length,699);
 for(const row of c.chapters.filter(x=>x.volume===2)) assert.ok(records.some(e=>e.chapter===row.number&&e.references[0].sourceId===row.sourceId));
 for(const row of records){assert.ok(row.references[0].label.includes('第二卷'));assert.ok(row.place&&row.period);assert.ok(row.polities.every(Boolean));assert.ok(row.participations.every(x=>x.person));}
 assert.equal(c.events.filter(e=>e.chapter<=86).length,178);
 const plan=records.find(e=>e.title.includes('令夺武关'));
 assert.equal(plan.placeId,'shaosong-cai-ruyang');
 assert.equal(plan.participations.find(x=>x.person.name==='宗印').presence,'unspecified');
});

test('第二卷6至10章：报道、人物在地与尚未执行的命令分离',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const c=createCatalog(novelInput(p)), rows=c.events.filter(e=>e.chapter>91&&e.chapter<=96);
 assert.equal(rows.length,30);
 assert.equal(c.events.filter(e=>e.chapter<=91).length,211);
 assert.deepEqual([92,93,94,95,96].map(n=>rows.filter(e=>e.chapter===n).length),[13,4,5,4,4]);
 for(const row of rows){assert.ok(row.citations[0].sourceId===`shaosong-ch-${String(row.chapter).padStart(3,'0')}`);assert.ok(row.participations.every(x=>x.person&&x.context==='literary'));}
 const report=rows.find(e=>e.title.includes('宗泽奏报北方军情'));
 assert.equal(report.participations.find(x=>x.person.name==='宗泽').presence,'unspecified');
 const journey=rows.find(e=>e.title.includes('比阳获悉'));
 assert.equal(journey.placeId,'shaosong-biyang');
 assert.ok(rows.some(e=>e.placeId==='shaosong-wuguan'&&e.personIds.includes(c.people.find(x=>x.name==='宗印').id)));
 const placeMap=new Map(c.places.map(x=>[x.id,x]));
 assert.notDeepEqual(placeMap.get('shaosong-tangzhou').anchor,placeMap.get('shaosong-biyang').anchor);
 assert.equal(placeMap.get('shaosong-jinxiang-ruyang').anchor,null);
 assert.ok(!rows.some(e=>e.placeId==='shaosong-jinxiang-ruyang'));
});

test('第二卷11至15章：方城改制、南阳陪都与命令地点',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const c=createCatalog(novelInput(p)), rows=c.events.filter(e=>e.chapter>=97&&e.chapter<=101);
 assert.equal(rows.length,36);
 assert.equal(c.events.filter(e=>e.chapter<=96).length,241);
 assert.deepEqual([97,98,99,100,101].map(n=>rows.filter(e=>e.chapter===n).length),[10,9,7,3,7]);
 for(const row of rows){assert.ok(row.citations[0].sourceId===`shaosong-ch-${String(row.chapter).padStart(3,'0')}`);assert.ok(row.participations.every(x=>x.person&&x.context==='literary'));}
 const appoint=rows.find(e=>e.title.includes('任李彦仙陕州镇抚使'));
 assert.equal(appoint.placeId,'shaosong-fangcheng');
 assert.equal(appoint.participations.find(x=>x.person.name==='李彦仙').presence,'unspecified');
 const capture=rows.find(e=>e.title==='李彦仙克复陕州');
 assert.equal(capture.placeId,'shaosong-shanzhou');
 assert.equal(capture.participations.find(x=>x.person.name==='李彦仙').presence,'attested');
 const z=rows.find(e=>e.title.includes('贬遵义'));
 assert.equal(z.placeId,'shaosong-fangcheng');
 const places=new Map(c.places.map(x=>[x.id,x]));
 for(const id of ['shaosong-zhongyangshan','shaosong-zunyi']) {
   assert.equal(places.get(id).anchor,null);
   assert.ok(!rows.some(e=>e.placeId===id));
 }
 assert.ok(c.people.find(x=>x.name==='裴祖德').aliases.includes('裴德祖'));
 assert.ok(rows.some(e=>e.placeId==='shaosong-nanyang-camp'));
 assert.equal(new Set(p.participations.map(x=>x.id)).size,p.participations.length);
});

test('第二卷16至20章：襄阳讨逆、邓城地名异文与辛氏名单订正',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const c=createCatalog(novelInput(p)), rows=c.events.filter(e=>e.chapter>=102&&e.chapter<=106);
 assert.deepEqual([102,103,104,105,106].map(n=>rows.filter(e=>e.chapter===n).length),[5,3,2,8,12]);
 assert.equal(c.events.filter(e=>e.chapter<=101).length,277);
 for(const row of rows){assert.equal(row.citations[0].sourceId,`shaosong-ch-${String(row.chapter).padStart(3,'0')}`);assert.ok(row.participations.every(x=>x.person&&x.context==='literary'));}
 const plan=rows.find(e=>e.title.includes('林景默请缨'));
 assert.equal(plan.placeId,'shaosong-nanyang-palace');
 const arrived=rows.find(e=>e.title.includes('王俊接洽林景默'));
 assert.equal(arrived.placeId,'shaosong-xiangyang-wang-residence');
 const surrender=rows.find(e=>e.title==='邓州城开门归降');
 assert.equal(surrender.placeId,'shaosong-dengzhou');
 assert.match(surrender.time.original,/四月十二/);
 const places=new Map(c.places.map(x=>[x.id,x]));
 assert.notDeepEqual(places.get('shaosong-dengcheng').anchor,places.get('shaosong-dengzhou').anchor);
 assert.match(places.get('shaosong-dengzhou').geographyStatus,/确址待核/);
 const earlier=c.events.find(e=>e.id==='shaosong-event-271');
 assert.equal(earlier.participations.find(x=>x.person.name==='辛企宗').presence,'unspecified');
 assert.ok(earlier.citations.some(x=>x.sourceId==='shaosong-ch-105'));
 const request=rows.find(e=>e.title.includes('讨逆分工'));
 assert.equal(request.participations.find(x=>x.person.name==='辛永宗').presence,'attested');
 assert.ok(!rows.some(e=>e.placeId==='shaosong-niushou'));
});

test('第二卷21至25章：襄阳收复、归城与待核指控',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const c=createCatalog(novelInput(p)), rows=c.events.filter(e=>e.chapter>=107&&e.chapter<=111);
 assert.deepEqual([107,108,109,110,111].map(n=>rows.filter(e=>e.chapter===n).length),[7,9,7,8,4]);
 assert.equal(c.events.filter(e=>e.chapter<=106).length,307);
 for(const row of rows){assert.equal(row.citations[0].sourceId,`shaosong-ch-${String(row.chapter).padStart(3,'0')}`);assert.ok(row.participations.every(x=>x.person&&x.context==='literary'));}
 const capture=rows.find(e=>e.title==='王俊擒范琼并献出襄阳城');
 assert.equal(capture.placeId,'shaosong-xiangyang');assert.match(capture.time.original,/四月十八/);
 const recalled=rows.find(e=>e.title.includes('吴革举事'));
 assert.equal(recalled.time.startYear,1127);assert.equal(recalled.time.endYear,1127);
 const scout=rows.find(e=>e.title.includes('光化军成为'));
 assert.equal(scout.participations.find(x=>x.person.name==='张景').presence,'unspecified');
 const banquet=rows.find(e=>e.title.includes('黄梅酒祭'));
 assert.ok(banquet.citations.some(x=>x.sourceId==='shaosong-ch-110'));
 assert.ok(c.people.find(x=>x.name==='汪叔詹').aliases.includes('王叔詹'));
 const report=rows.find(e=>e.title.includes('军情外泄调查'));
 assert.equal(report.participations.find(x=>x.person.name==='胡闳休').presence,'unspecified');
 assert.ok(c.places.find(x=>x.id==='shaosong-junzhou').geographyStatus.includes('淹没'));
});

test('第二卷26至30章：河东军情与白河郊游',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const c=createCatalog(novelInput(p)), rows=c.events.filter(e=>e.chapter>=112&&e.chapter<=116);
 assert.deepEqual([112,113,114,115,116].map(n=>rows.filter(e=>e.chapter===n).length),[15,9,3,9,8]);
 assert.equal(c.events.filter(e=>e.chapter<=111).length,342);
 for(const row of rows){assert.equal(row.citations[0].sourceId,`shaosong-ch-${String(row.chapter).padStart(3,'0')}`);assert.ok(row.participations.every(x=>x.person&&x.context==='literary'));}
 for(const [name,id] of [['李彦仙军克安邑','shaosong-anyi'],['李彦仙军克解县','shaosong-jiezhou'],['李彦仙军克闻喜','shaosong-wenxi']]){
   const event=rows.find(e=>e.title===name);
   assert.equal(event.placeId,id);
   assert.equal(event.participations.find(x=>x.person.name==='李彦仙').presence,'attested');
 }
 const appointment=rows.find(e=>e.title.includes('加授李彦仙永兴军路'));
 assert.equal(appointment.placeId,'shaosong-nanyang-palace');
 assert.equal(appointment.participations.find(x=>x.person.name==='李彦仙').presence,'unspecified');
 const verdict=rows.find(e=>e.title.includes('获准贬临高'));
 assert.equal(verdict.placeId,'shaosong-nanyang-baihe-outing');
 assert.ok(c.places.find(x=>x.id==='shaosong-lingao'));
 assert.ok(!rows.some(e=>e.placeId==='shaosong-lingao'));
 assert.ok(c.people.find(x=>x.name==='吴娘子').aliases.includes('吴瑜'));
 assert.ok(c.people.find(x=>x.name==='完颜希尹').aliases.includes('完颜谷神'));
 assert.equal(rows.find(x=>x.title.includes('私议离开御史台')).placeId,'shaosong-nanyang-stream');
});

test('第二卷31至35章：金廷任命、战时行在与未执行军令分离',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const c=createCatalog(novelInput(p)),rows=c.events.filter(e=>e.chapter>=117&&e.chapter<=121);
 assert.deepEqual([117,118,119,120,121].map(n=>rows.filter(e=>e.chapter===n).length),[30,3,10,4,12]);
 assert.equal(c.events.filter(e=>e.chapter<=116).length,386);
 for(const row of rows){assert.equal(row.citations[0].sourceId,`shaosong-ch-${String(row.chapter).padStart(3,'0')}`);assert.ok(row.participations.every(x=>x.person&&x.context==='literary'));}
 const proposal=p.events.find(x=>x.title==='秦桧提出调整都元帅府职位');
 const appoint=p.events.find(x=>x.title==='金国都元帅府人事调整');
 assert.deepEqual(proposal.polityIds,['shaosong-jin']);
 assert.deepEqual(appoint.polityIds,['shaosong-jin']);
 assert.equal(proposal.chapter,118);assert.equal(appoint.chapter,119);
 assert.equal(p.events.find(x=>x.title==='金主颁布再征宋朝诏令').placeId,'shaosong-huining');
 const order=rows.find(x=>x.title==='赵玖命闾勍牛皋退守汝州');
 assert.equal(order.placeId,'shaosong-nanyang-camp');
 assert.equal(order.participations.find(x=>x.person.name==='牛皋').presence,'unspecified');
 assert.equal(rows.find(x=>x.title==='赵玖移驻豫山大营').participations.find(x=>x.person.name==='赵玖').presence,'attested');
 assert.equal(rows.find(x=>x.title==='长安军情揭露曲端隐瞒军功').participations.find(x=>x.person.name==='曲端').presence,'unspecified');
});

test('绍宋不同地点不得复用完全相同的坐标；明确相对方位须反映在锚点上',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const places=new Map(p.places.map(x=>[x.id,x]));
 const used=new Map();
 for(const x of p.places.filter(x=>x.anchor)){
  const key=`${x.anchor.lat},${x.anchor.lon}`;
  assert.ok(!used.has(key),`重复坐标：${used.get(key)} / ${x.id}`);
  used.set(key,x.id);
 }
 const anchor=id=>places.get('shaosong-'+id).anchor;
 assert.ok(anchor('nanyang-camp').lon>anchor('nanyang').lon);
 assert.ok(anchor('nanyang-baihe').lon>anchor('nanyang').lon);
 assert.ok(anchor('xiangyang-west').lon<anchor('xiangyang').lon);
 assert.ok(anchor('xiangyang-south').lat<anchor('xiangyang').lat);
 assert.ok(anchor('xiangyang-han-north').lat>anchor('xiangyang').lat);
 assert.notDeepEqual(anchor('xiangyang-arsenal'),anchor('xiangyang-south'));
 assert.notDeepEqual(anchor('nanyang-baihe-outing'),anchor('nanyang-baihe'));
 const ids=new Map(p.events.map(x=>[x.id,x]));
 for(const [number,location] of [[272,'nanyang-palace-street'],[339,'nanyang-palace-grove'],[388,'xiangyang-arsenal'],[389,'nanyang-workshop'],[390,'nanyang-wall'],[391,'fangcheng-city'],[285,'xiangyang-prefecture'],[418,'yanjing-dalan-residence']]){
  const event=ids.get(`shaosong-event-${String(number).padStart(3,'0')}`);
  assert.equal(event.placeId,'shaosong-'+location);
  assert.match(event.geography.note,/小说空间示意/);
 }
 assert.equal(p.events.filter(e=>e.chapter<=141).length,669);
});

test('第二卷36至40章：平阴、恒沟、双名人物及军报定位',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const c=createCatalog(novelInput(p)),rows=c.events.filter(e=>e.chapter>=122&&e.chapter<=126);
 assert.deepEqual([122,123,124,125,126].map(n=>rows.filter(e=>e.chapter===n).length),[12,9,10,20,10]);
 assert.equal(c.events.filter(e=>e.chapter<=121).length,445);
 for(const row of rows){assert.equal(row.citations[0].sourceId,`shaosong-ch-${String(row.chapter).padStart(3,'0')}`);assert.ok(row.participations.every(x=>x.person&&x.context==='literary'));}
 const former=p.people.find(x=>x.name==='张宪');
 assert.equal(former.id,'shaosong-person-15');assert.ok(former.aliases.includes('张显'));assert.equal(p.people.filter(x=>x.name==='张宪'||x.name==='张显'||x.aliases.includes('张宪')).length,1);
 const rename=rows.find(x=>x.title==='张显升前军统领并改名张宪');
 assert.equal(rename.placeId,'shaosong-henggou-north');
 assert.equal(rename.participations.find(x=>x.person.id===former.id).presence,'attested');
 assert.ok(!rename.participations.some(x=>x.person.id==='shaosong-person-183'));
 const command=rows.find(x=>x.title==='张所命岳飞张荣孔彦舟北进');
 assert.equal(command.placeId,'shaosong-shangqiu');
 assert.equal(command.participations.find(x=>x.person.name==='岳飞').presence,'unspecified');
 const places=new Map(p.places.map(x=>[x.id,x]));
 assert.notDeepEqual(places.get('shaosong-pingyin').anchor,places.get('shaosong-pingyin-north').anchor);
 assert.ok(places.get('shaosong-pingyin-north').anchor.lat>places.get('shaosong-pingyin').anchor.lat);
 assert.ok(places.get('shaosong-henggou-north').anchor.lat>places.get('shaosong-henggou-bridge').anchor.lat);
 assert.ok(places.get('shaosong-sishui').anchor);
 assert.ok(!c.events.filter(e=>e.chapter<=121).some(e=>e.placeId==='shaosong-sishui'));
 assert.equal(rows.find(x=>x.title==='豫山大营汇总五路突袭军报').participations.find(x=>x.person.name==='完颜撒八').presence,'unspecified');
});

test('绍宋地点双层结构保持独立锚点，主地点搜索列出完整子地点',async()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const c=createCatalog(novelInput(p));c.world='shaosong';c.records=c.events;
 addGazetteer(c,{places:[],eventLinks:[]},[],{});
 const {searchCatalog, groupPlaceRows,matchesPlaceQuery}=await import('../src/search/index.js');
 const places=new Map(p.places.map(place=>[place.id,place]));
 for(const place of p.places.filter(place=>place.parentPlaceId)){
  const parent=places.get(place.parentPlaceId);
  assert.ok(parent?.groupName && !parent.parentPlaceId);
  assert.ok(place.sceneName);
  if(place.anchor){assert.ok(parent.anchor);assert.notDeepEqual(place.anchor,parent.anchor);}
  else {assert.equal(place.precision,'unknown');assert.ok(place.evidence.length); }
 }
 assert.ok(p.places.filter(place=>place.parentPlaceId).length>=76);
 for(let [query,id,num] of [['南阳','nanyang',45],['襄阳','xiangyang',7],['平阴','pingyin',5],['吾山','wushan',4],['长社','yingchang',21],['朱家曲镇','zhujiqu',3]]){
  const found=searchCatalog(c,query,true);
  assert.equal(found[0].data.id,'shaosong-'+id);
  assert.equal(found[0].title,query);
  const expectedChildren=p.places.filter(place=>place.parentPlaceId===found[0].data.id);
  assert.ok(expectedChildren.length>=num);
  assert.deepEqual(new Set(found[0].children.map(item=>item.data.id)),new Set(expectedChildren.map(place=>place.id)));
  num=expectedChildren.length;
  assert.equal(found.filter(item=>item.parentId===found[0].data.id).length,num);
  assert.ok(found.slice(1,num+1).every(item=>item.isChild));
 }
 const exact=searchCatalog(c,'药院',true);
 assert.equal(exact[0].data.id,'shaosong-nanyang');
 assert.equal(exact[0].preferredChild.data.id,'shaosong-nanyang-pharmacy');
 assert.equal(exact[1].title,'药院');
 assert.equal(searchCatalog(c,'邓州城',true)[0].data.id,'shaosong-dengzhou');
 assert.equal(searchCatalog(c,'牛首镇',true)[0].data.id,'shaosong-niushou');
 const child=places.get('shaosong-nanyang-pharmacy');
 assert.ok(matchesPlaceQuery(child,'南阳',places.get(child.parentPlaceId)));
 assert.equal(groupPlaceRows([child],p.places)[0].parent.id,child.parentPlaceId);
 assert.equal(p.events.filter(e=>e.chapter<=141).length,669);
});

test('地区缩放汇总场景，近景与已选子地点保留独立坐标',async()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const {collapseSceneGroups}=await import('../src/map/clustering.js');
 const index=new Map(p.places.map(place=>[place.id,place]));
 const childIds=['shaosong-nanyang-palace','shaosong-nanyang-camp','shaosong-xiangyang-south'];
 const make=()=>new Map(childIds.map((id,i)=>[id,{place:index.get(id),events:[i]}]));
 const overview=collapseSceneGroups(make(),index,8,'');
 assert.deepEqual([...overview.keys()],['shaosong-nanyang','shaosong-xiangyang']);
 assert.deepEqual(overview.get('shaosong-nanyang').events,[0,1]);
 assert.equal(overview.get('shaosong-nanyang').place,index.get('shaosong-nanyang'));
 const close=collapseSceneGroups(make(),index,10,'');
 assert.deepEqual([...close.keys()],childIds);
 assert.deepEqual(close.get(childIds[0]).place.anchor,index.get(childIds[0]).anchor);
 assert.ok(collapseSceneGroups(make(),index,8,childIds[0]).has(childIds[0]));
});

test('第二卷41至45章：朱家曲、五河与南阳开战，人物重名和报告地点分离',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const c=createCatalog(novelInput(p)),rows=c.events.filter(e=>e.chapter>=127&&e.chapter<=131);
 assert.deepEqual([127,128,129,130,131].map(n=>rows.filter(e=>e.chapter===n).length),[5,28,7,13,11]);
 assert.equal(c.events.filter(e=>e.chapter<=126).length,506);
 assert.equal(rows.length,64);
 const event=title=>rows.find(e=>e.title===title);
 const presence=(e,name)=>e.participations.find(p=>p.person.name===name).presence;
 for(const row of rows){assert.equal(row.citations[0].sourceId,`shaosong-ch-${String(row.chapter).padStart(3,'0')}`);assert.ok(row.participations.every(x=>x.person&&x.context==='literary'));}
 assert.equal(event('赵玖决定令韩世忠北上郾城').placeId,'shaosong-nanyang-yushan-summit');
 assert.equal(presence(event('赵玖决定令韩世忠北上郾城'),'韩世忠'),'unspecified');
 assert.equal(event('朱家曲镇中军宅院仓促应敌').place.parentPlaceId,'shaosong-zhujiqu');
 assert.equal(event('完颜宗弼在朱家曲镇北观战').place.parentPlaceId,'shaosong-zhujiqu');
 assert.equal(event('张遇献城附金').placeId,'shaosong-wuhe-region');
 assert.match(event('张遇献城附金').detail,/开城归附/);
 assert.equal(event('病关索李宝据舞阳拒降').people[0].name,'李宝（病关索）');
 assert.notEqual(p.people.find(x=>x.name==='李宝').id,p.people.find(x=>x.name==='李宝（病关索）').id);
 assert.notEqual(p.people.find(x=>x.name==='王胜').id,p.people.find(x=>x.name==='王善').id);
 assert.equal(event('赵玖等登城北瓮城望楼观敌').place.parentPlaceId,'shaosong-nanyang');
 assert.equal(event('完颜宗弼等登城北土台观战').place.parentPlaceId,'shaosong-nanyang');
 assert.notDeepEqual(event('赵玖等登城北瓮城望楼观敌').place.anchor,event('完颜宗弼等登城北土台观战').place.anchor);
 assert.equal(presence(event('张遇部驻南阳城东'),'赵玖'),'unspecified');
});

test('第二卷46至50章：南阳城防独立地点、军令与战果分离',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const c=createCatalog(novelInput(p)),rows=c.events.filter(e=>e.chapter>=132&&e.chapter<=136);
 assert.deepEqual([132,133,134,135,136].map(n=>rows.filter(e=>e.chapter===n).length),[8,9,11,10,16]);
 assert.equal(c.events.filter(e=>e.chapter<=131).length,570);
 const event=title=>rows.find(e=>e.title===title);
 const presence=(e,name)=>e.participations.find(p=>p.person.name===name).presence;
 for(const row of rows){assert.equal(row.citations[0].sourceId,`shaosong-ch-${String(row.chapter).padStart(3,'0')}`);assert.ok(row.participations.every(x=>x.person&&x.context==='literary'));}
 assert.equal(event('完颜彀英在南阳北城内壕战死').placeId,'shaosong-nanyang-north-inner-moat');
 assert.notEqual(p.people.find(x=>x.name==='完颜彀英').id,p.people.find(x=>x.name==='完颜挞懒').id);
 assert.ok(!event('完颜彀英在南阳北城内壕战死').people.some(x=>x.name==='周镔'));
 assert.equal(event('赵玖披甲登上南阳北墙').placeId,'shaosong-nanyang-north-wall');
 assert.equal(presence(event('辛永宗与杨沂中获命分守南西两面'),'杨沂中'),'unspecified');
 assert.equal(event('金军在南阳城西修筑甬道').place.parentPlaceId,'shaosong-nanyang');
 assert.equal(event('金军在南阳城南修筑甬道').place.parentPlaceId,'shaosong-nanyang');
 assert.equal(event('陈规巡视南阳城西督战').placeId,'shaosong-nanyang-west-defence');
 assert.equal(event('行宫后宫安置重伤员').placeId,'shaosong-nanyang-palace-hospital');
 assert.match(event('南阳城内配重砲首次齐发').detail,/首次齐发/);
 assert.doesNotMatch(event('南阳城内配重砲首次齐发').detail,/命中|击毁/);
 assert.equal(event('南阳城内配重砲首次齐发').time.precision,'approximate');
 assert.ok(rows.every(e=>e.place.parentPlaceId==='shaosong-nanyang'||e.placeId==='shaosong-nanyang'));
});

test('第二卷51至55章：南阳相持、东京传闻、异地军报与杜岩出使军令',()=>{
 const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const c=createCatalog(novelInput(p)),rows=c.events.filter(e=>e.chapter>=137);
 assert.deepEqual([137,138,139,140,141].map(n=>rows.filter(e=>e.chapter===n).length),[6,4,6,22,7]);
 assert.equal(c.events.filter(e=>e.chapter<=136).length,624);
 const event=title=>rows.find(e=>e.title===title);
 const presence=(e,name)=>e.participations.find(p=>p.person.name===name).presence;
 for(const row of rows){assert.equal(row.citations[0].sourceId,`shaosong-ch-${String(row.chapter).padStart(3,'0')}`);assert.ok(row.participations.every(x=>x.person&&x.context==='literary'));}
 assert.equal(event('南阳首轮砲击命中金军将台').placeId,'shaosong-nanyang-north-earthwork');
 assert.equal(event('完颜拔里速在金营提出撤兵').place.parentPlaceId,'shaosong-nanyang');
 assert.match(event('完颜宗弼采纳韩常相持攻心方案').detail,/拟建设北面与西面营寨/);
 assert.equal(event('襄阳三臣致书请赵玖寻机南行').placeId,'shaosong-xiangyang');
 assert.equal(presence(event('襄阳三臣致书请赵玖寻机南行'),'赵玖'),'unspecified');
 assert.match(event('舞阳为蒲察鹘拔鲁部攻破').detail,/生死不明/);
 assert.equal(event('岳飞突破封锁进入东京').placeId,'shaosong-bian');
 assert.equal(presence(event('岳飞突破封锁进入东京'),'岳飞'),'attested');
 assert.match(event('宗泽病情消息在前线相互矛盾').detail,/尚无确报/);
 assert.equal(event('东京留守司聚于开封府南的诸军未动').place.parentPlaceId,'shaosong-bian');
 assert.equal(event('吕颐浩建议杜岩持旨出使东京获准').placeId,'shaosong-nanyang-north-wall');
 assert.equal(presence(event('吕颐浩建议杜岩持旨出使东京获准'),'杜岩'),'unspecified');
 assert.match(event('吕颐浩建议杜岩持旨出使东京获准').detail,/批准并要求连夜出城/);
 assert.ok(!rows.some(e=>e.placeId==='shaosong-bian'&&e.personIds.includes(p.people.find(x=>x.name==='杜岩').id)));
});
