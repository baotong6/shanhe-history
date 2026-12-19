import {battlefields, warScenes, regionalWarSteps} from './registry.js';

// Schematic coordinates are illustrative, not surveyed historical geography.
export function schematicGeometry(event) {
  const d=event.schematic, a=event.place?.anchor;
  if(!d || !a || !Number.isFinite(a.lat) || !Number.isFinite(a.lon)) return null;
  const width=d.widthKm ?? 4;
  const origin=d.origin ?? [170,95];
  const project=([x,y])=>[a.lat-(y-origin[1])*width/340/111.2,a.lon+(x-origin[0])*width/340/(111.2*Math.cos(a.lat*Math.PI/180))];
  return {units:(d.units??[]).map(u=>({...u,point:project([u.x,u.y])})),routeSides:d.routeSides??[],bounds:[project([0,190]),project([340,0])],river:d.river?.map(project),routes:(d.routes??[]).map(r=>r.map(project)),nodes:(d.nodes??[]).map(([x,y,label])=>({point:project([x,y]),label}))};
}

// Reserve a rectangular map region wholly outside the floating navigator.
// On a portrait screen, the space below it is often larger than a narrow
// strip to its right; choose the region that fits the battle frame best.
export function battleFitPadding(size,panel) {
  const margin=22,rightMargin=44,gap=14;
  const w=size.x,h=size.y;
  const base={paddingTopLeft:[margin,margin],paddingBottomRight:[rightMargin,margin]};
  if(!panel||!Number.isFinite(panel.offsetWidth)||!Number.isFinite(panel.offsetHeight)||!panel.offsetWidth||!panel.offsetHeight)return base;
  const left=panel.offsetLeft,top=panel.offsetTop,right=left+panel.offsetWidth,bottom=top+panel.offsetHeight;
  const candidates=[
    [Math.max(margin,right+gap),margin,rightMargin,margin],
    [margin,margin,Math.max(rightMargin,w-left+gap),margin],
    [margin,Math.max(margin,bottom+gap),rightMargin,margin],
    [margin,margin,rightMargin,Math.max(margin,h-top+gap)],
  ].map(([l,t,r,b])=>({paddingTopLeft:[l,t],paddingBottomRight:[r,b],fit:Math.min(w-l-r,(h-t-b)*340/190)}))
   .filter(candidate=>candidate.fit>0)
   .sort((a,b)=>b.fit-a.fit);
  if(!candidates.length)return base;
  const {paddingTopLeft,paddingBottomRight}=candidates[0];
  return {paddingTopLeft,paddingBottomRight};
}

// A shared reading region, independent of the currently selected event.
export function battleKey(event) {
  if (!event.schematic) return null;
  if (Object.hasOwn(battlefields,event.schematic.battlefield)) return event.schematic.battlefield;
  if (event.placeId?.startsWith('shaosong-nanyang')) return 'nanyang';
  return ['shaosong-xiacai','shaosong-bagong'].includes(event.placeId) ? 'huai' : event.placeId;
}
function warVariant(event,key) {
  const no=Number(event.id.split('-').at(-1));
  if(regionalWarSteps[key]&&!regionalWarSteps[key].includes(no))return null;
  const scene=warScenes[key]?.[no];
  return scene&&event.id.startsWith('shaosong-event-')?{...event,schematic:scene}:null;
}
function variants(event) {
  if(!event.id.startsWith('shaosong-'))return [event];
  const v=Object.keys(warScenes).map(key=>warVariant(event,key)).filter(Boolean);
  const key=battleKey(event);
  if(!v.length)return key==='xia-war'||regionalWarSteps[key]?[]:[event];
  if(key&&v.every(scene=>scene.schematic.archiveMap)&&!v.some(scene=>battleKey(scene)===key))
    return [...v,event];
  return v;
}
export function battleOptions(event) {
  return variants(event).filter(variant=>battleKey(variant));
}
export function hasBattle(event,{includeArchiveMaps=false}={}) {
  return Boolean(event.schematic || battleOptions(event).some(variant=>includeArchiveMaps||!battlefields[battleKey(variant)]?.archiveMap));
}
function playbackFrames(event) {
  const parts=event.schematic?.parts;
  if(!parts?.length)return [event];
  const base={...event.schematic};
  delete base.parts;
  return parts.map(({title,...part})=>({...event,title:title??event.title,schematic:{...base,...part}}));
}
export function battleSeries(events, event) {
  const key=battleKey(event);
  return key ? events.map(e=>warVariant(e,key)??((key==='xia-war'||regionalWarSteps[key])?null:e)).filter(Boolean).filter(e=>battleKey(e)===key).flatMap(playbackFrames).sort((a,b)=>(a.chapter??0)-(b.chapter??0)||a.id.localeCompare(b.id)) : [];
}
// One entry per shared battlefield, respecting the currently visible events.
export function battleDirectory(events,{includeArchiveMaps=false}={}) {
  const groups=new Map();
  for(const event of events.flatMap(variants)) {
    const key=battleKey(event);
    if(!key||(!includeArchiveMaps&&battlefields[key]?.archiveMap)||(!event.place?.anchor&&!battlefields[key]?.campaign&&!battlefields[key]?.archiveMap))continue;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(event);
  }
  return [...groups].map(([key,scenes])=>{
    scenes.sort((a,b)=>(a.chapter??0)-(b.chapter??0)||a.id.localeCompare(b.id));
    return {key,name:battleName(scenes[0]),events:scenes,nodeCount:scenes.reduce((count,event)=>count+(event.schematic.parts?.length||1),0)};
  }).sort((a,b)=>(a.events[0].chapter??0)-(b.events[0].chapter??0)||a.events[0].id.localeCompare(b.events[0].id));
}

// Explicit person links plus already named units in the schematic. Match
// unique canonical names only; longest matches win when names overlap.
export function battleParticipants(event,people=[]) {
  const result=new Map();
  for(const person of event.people??(event.participations??[]).map(edge=>edge.person)){
    if(person?.id)result.set(person.id,person);
  }
  const names=new Map();
  for(const person of people) {
    if(!person.name||person.name.length<2)continue;
    if(names.has(person.name))names.set(person.name,null);
    else names.set(person.name,person);
  }
  const candidates=[...names].filter(([,person])=>person).sort((a,b)=>b[0].length-a[0].length);
  for(const unit of event.schematic?.units??[]) {
    let label=unit.label??'';
    for(const [name,person] of candidates){
      if(label.includes(name)){
        result.set(person.id,person);
        label=label.replaceAll(name,' '.repeat(name.length));
      }
    }
  }
  return [...result.values()];
}

export function battleRoster(events,current,people=[]) {
  const currentPeople=battleParticipants(current,people);
  const remaining=new Map();
  const currentIds=new Set(currentPeople.map(person=>person.id));
  for(const event of events)for(const person of battleParticipants(event,people)){
    if(!currentIds.has(person.id))remaining.set(person.id,person);
  }
  return {current:currentPeople,others:[...remaining.values()]};
}

export function battleName(event) {return battlefields[battleKey(event)]?.name ?? (battleKey(event)==='nanyang'?'南阳—白河战场':battleKey(event)==='huai'?'下蔡—八公山战场':battleKey(event)==='shaosong-liangshan'?'梁山泊—缩头滩战场':event.schematic.title);}
// A place may belong to several shared frames. Prefer the frame centered
// on that place, then direct event matches within the frame.
export function battlesForPlace(events,id) {
  const matches=new Map();
  for(const event of events.flatMap(variants)){
    const key=battleKey(event);
    if(!key)continue;
    const frame=battlefields[key];
    if(frame?.archiveMap)continue;
    const direct=event.placeId===id;
    const related=frame?.places.includes(id)
      || (key==='nanyang'&&id==='shaosong-nanyang')
      || (key==='huai'&&['shaosong-xiacai','shaosong-bagong'].includes(id));
    if(frame ? !related : !direct&&!related)continue;
    const priority=id===`shaosong-${key}`?2:direct?1:0;
    if(!matches.has(key)||matches.get(key).priority<priority)matches.set(key,{event,priority});
  }
  return [...matches.values()].sort((a,b)=>b.priority-a.priority).map(x=>x.event);
}
export function battleForPlace(events,id) {
  return battlesForPlace(events,id)[0];
}
const sceneFrame = event=>battlefields[event.schematic?.frame]??battlefields[battleKey(event)];
export function battleBackground(event) {return sceneFrame(event)?.background;}
// All Huai scenes use the same illustrative coordinate frame.
// Persistent positions supplement the focal scene, not its troop counts.
function nanyangUnits(event) {
  const n=Number(event.id.split('-').at(-1)), units=[...(event.schematic.units??[])];
  const add=(x,y,label,side,kind)=>{if(!units.some(u=>Math.hypot(u.x-x,u.y-y)<14))units.push({x,y,label,side,kind,context:true});};
  add(121,85,'城西守军','song','troops');
  add(168,108,'城东守军','song','troops');
  add(140,119,'城南守军','song','troops');
  add(140,74,'城北守军','song','troops');
  if(n>=565&&n<713){
    add(112,17,'金军北营','jin','camp');add(173,17,'金军北营','jin','camp');
    add(83,27,'金军北营骑兵','jin','cavalry');
  }
  if(n>=567&&n<683){add(225,102,'张遇东寨','jin','camp');add(239,82,'张遇部','jin','troops');}
  if(n>=594&&n<608){add(75,95,'西面甬道','jin','wall');add(145,142,'南面甬道','jin','wall');add(120,43,'北面甬道','jin','wall');add(170,43,'北面甬道','jin','wall');}
  if(n>=620&&n<=627){add(190,35,'金军砲阵','jin','artillery');add(210,35,'金军砲阵','jin','artillery');}
  if(n>=623){add(127,99,'宋军砲阵','song','artillery');add(162,87,'宋军砲阵','song','artillery');}
  if(n>=635&&n<713)add(55,75,'金军西面部署','jin','camp');
  if(n>=674&&n<683){add(280,145,'张景援军营寨','song','camp');add(298,160,'张景援军','song','troops');}
  if(n>=683&&n<726)add(225,102,'宋军东寨','song','camp');
  if(n>=726)add(225,102,'金军东寨','jin','camp');
  if(n>=718&&n<=725){add(132,151,'白河浮桥','song','bridge');add(145,151,'白河浮桥','song','bridge');add(158,151,'白河浮桥','song','bridge');}
  return units;
}
// Keep the most recent sourced status for each place. A later sighting
// nearby does not imply a change of control at any other point.
export function positionSnapshot(positions, eventNo, previousNo=0) {
  const snapshot=new Map();
  for(const entry of positions??[]){
    if(entry.event>eventNo)continue;
    const last=snapshot.get(entry.id);
    if(!last||last.event<=entry.event)snapshot.set(entry.id,entry);
  }
  return [...snapshot.values()].map(entry=>({...entry,current:entry.event>previousNo}));
}

export function sharedGeometry(event) {
  const frame=sceneFrame(event);
  if(frame?.geographic) return {war:frame.war,legend:frame.legend,overview:frame.overview,tracks:frame.tracks,geographic:true,bounds:frame.bounds,nodes:frame.geoNodes,geoRoutes:frame.geoRoutes,
    positions:frame.positions,focus:frame.focusByEvent?.get(Number(event.id.split('-').at(-1))),units:[],routes:[]};
  if(frame) return schematicGeometry({...event,place:{anchor:frame.anchor},schematic:{
    ...event.schematic,widthKm:frame.widthKm,origin:frame.origin,nodes:frame.nodes
  }});
  if(battleKey(event)==='nanyang') return schematicGeometry({...event,place:{anchor:{lat:33,lon:112.53}},schematic:{...event.schematic,widthKm:24,origin:[145,95],units:nanyangUnits(event)}});
  if(battleKey(event)!=='huai') return schematicGeometry(event);
  return schematicGeometry({...event,place:{anchor:{lat:32.71,lon:116.71}},schematic:{...event.schematic,widthKm:36,origin:[130,65],river:[[0,125],[85,120],[155,130],[230,125],[340,140]]}});
}

export const huaiPhases = [
  [27,30,'宋军溃退与下蔡兵乱'],[31,35,'整军与淮河对峙'],[36,38,'除夕雪渡'],
  [39,47,'金军劝降与渡河准备'],[48,50,'淮河浮桥水战'],[54,56,'水寨夜战'],[71,75,'下蔡出城劫寨'],[76,80,'东寨决战']
];
export function battlePhase(event) {
  if(battlefields[battleKey(event)]) return event.schematic.phase;
  return battleKey(event)==='nanyang' ? ([[130,131,'围城部署'],[132,133,'双壕防御'],[134,136,'甬道与攻城器械'],[137,137,'配重砲战'],[138,144,'困城相持与援军'],[145,145,'东寨之战'],[148,149,'白河疑兵与突围']].find(p=>event.chapter>=p[0]&&event.chapter<=p[1])?.[2] ?? '其他事件') : battleKey(event)==='huai' ? huaiPhases.find(p=>event.chapter>=p[0]&&event.chapter<=p[1])?.[2] ?? '其他事件' : battleKey(event)==='shaosong-liangshan' ? (event.chapter===65?'诱敌入滩':event.chapter===66?'舟师出击与涨水':'夜间围攻') : '局部事件';
}
export function battleGroups(events) {
  const groups=new Map();
  events.forEach((event,index)=>{const name=battlePhase(event);if(!groups.has(name))groups.set(name,[]);groups.get(name).push({event,index});});
  return [...groups].map(([name,items])=>({name,items}));
}
