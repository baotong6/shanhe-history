import {catalogURL, readJSON} from './resources.js';
import {resolveActivityPlace} from '../utils/activity-place.js';
import {readRoute} from './route.js';
import {installBattleDirectory, battlefields, warScenes} from '../map/registry.js';
import {battleKey} from '../map/battle.js';

const byId = rows => new Map(rows.map(row=>[row.id,row]));
export async function loadWorld(options={}) {
  const {worlds}=await readJSON(catalogURL);
  const config=options.config ?? worlds.find(w=>w.id===options.worldId) ?? readRoute(new URLSearchParams(location.search),worlds) ?? worlds[0];
  const base=new URL(config.manifest,catalogURL);
  const read=file=>readJSON(new URL(file,base));
  const manifest=await readJSON(base);
  const [records,people,allPlaces,ctx,battles]=await Promise.all([
    read(manifest.events),read(manifest.people),read(manifest.places),read(manifest.context),
    manifest.battles?read(manifest.battles):null,
  ]);
  if(battles)installBattleDirectory(battles.frames,battles.scenes,battles.steps);
  const eventIndex=byId(records), personIndex=byId(people), placeIndex=byId(allPlaces);
  for(const [alias,id] of Object.entries(ctx.redirects))personIndex.set(alias,personIndex.get(id));
  const eventsByPerson=new Map(), profilesByPerson=new Map();
  const pendingPlace={anchor:null,candidates:[],evidence:[]};
  for(const e of records){
    e.place=placeIndex.get(e.placeId)??{...pendingPlace,ancientName:e.location};
    e.people=e.personIds.map(id=>personIndex.get(id));
    e.participations=e.people.map(person=>({person,personId:person.id}));
    for(const person of e.people){
      if(!eventsByPerson.has(person.id))eventsByPerson.set(person.id,[]);
      eventsByPerson.get(person.id).push(e);
    }
  }
  const gazetteer={places:placeIndex,reviewed:ctx.reviewed.map(id=>placeIndex.get(id)),
    indexedNames:allPlaces.slice(ctx.placeCount),
    recordsByPlace:new Map(ctx.associations.map(([id,rows])=>[id,new Map(rows.map(([key,roles])=>[key,{event:eventIndex.get(key),roles}]))])),
    linksByEvent:new Map(ctx.links.map(([id,rows])=>[id,rows.map(([key,role])=>({place:placeIndex.get(key),role}))])),
  };
  const parallels=new Map();
  for(const row of ctx.pairs){
    const pair={...row,historical:eventIndex.get(row.historicalEventId),literary:eventIndex.get(row.storyId)};
    for(const e of [pair.historical,pair.literary]){
      if(!parallels.has(e.id))parallels.set(e.id,[]);
      parallels.get(e.id).push(pair);
    }
  }
  const locations=new Map();
  for(const [kind,rows] of Object.entries({events:records,persons:people,places:allPlaces})){
    rows.forEach((row,i)=>locations.set(row,manifest.details[kind][Math.floor(i/manifest.chunkSize)]));
  }
  const ready=new WeakSet();
  async function hydrate(kind,row) {
    if(!locations.has(row)||ready.has(row))return;
    const detail=(await read(locations.get(row)))[row.id];
    if(kind==='person'){
      Object.assign(row,detail.person);
      if(detail.profile)profilesByPerson.set(row.id,detail.profile);
      row.relationships=detail.relationships;
      for(const [id,attributes] of detail.activities){
        const edge=eventIndex.get(id).participations.find(edge=>edge.personId===row.id);
        Object.assign(edge,attributes);
        if(edge.activityPlaceId||config.id==='shaosong')edge.activityPlace=resolveActivityPlace(
          placeIndex.get(edge.activityPlaceId??eventIndex.get(id).placeId),placeIndex,config.id==='shaosong');
      }
    }else{
      Object.assign(row,detail);
      if(kind==='event')for(const edge of row.participations){
        edge.person=personIndex.get(edge.personId);
        if(edge.activityPlaceId||config.id==='shaosong')edge.activityPlace=resolveActivityPlace(
          placeIndex.get(edge.activityPlaceId??row.placeId),placeIndex,config.id==='shaosong');
      }
    }
    ready.add(row);
  }
  const loadedMaps=new Set();
  async function loadFrame(key){
    const {frame}=await read(battles.files[key]);
    if(frame){
      if(Array.isArray(frame.focusByEvent))frame.focusByEvent=new Map(frame.focusByEvent);
      battlefields[key]=frame;
    }
  }
  async function prepareBattle(event){
    const key=battleKey(event);
    if(!battles?.files[key])return event;
    if(!loadedMaps.has(key)){
      const {variants,originals,summaries}=await read(battles.files[key]);
      const frames=new Set([key,...Object.values(variants??{}).map(scene=>scene.frame).filter(Boolean)]);
      await Promise.all([...frames].map(loadFrame));
      if(variants)warScenes[key]=variants;
      for(const [id,schematic] of Object.entries(originals))eventIndex.get(id).schematic=schematic;
      for(const [id,summary] of Object.entries(summaries))eventIndex.get(id).summary=summary;
      loadedMaps.add(key);
    }
    const original=eventIndex.get(event.id);
    const variant=warScenes[key]?.[Number(event.id.split('-').at(-1))];
    return variant?{...original,schematic:variant}:original;
  }
  return {config,world:config.monthly?config.id:null,people,personIndex,places:allPlaces.slice(0,ctx.placeCount),gazetteer,
    records,events:ctx.dated.map(id=>eventIndex.get(id)),eventIndex,eventsByPerson,parallels,
    chapters:ctx.chapters,periods:ctx.periods,modern:ctx.modern,polities:ctx.polities,
    stories:records.filter(e=>e.kind==='literary'),historicalEvents:records.filter(e=>e.kind==='historical'),
    importedPlaces:[],sgz:{profilesByPerson},hydrate,prepareBattle,loadText:()=>read(manifest.text)};
}
