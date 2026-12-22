// Create the static reader projection without changing editorial records.
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {loadCatalog} from '../src/utils/catalog.js';
import {battleKey} from '../src/map/battle.js';
import {battlefields, warScenes, regionalWarSteps} from '../src/map/registry.js';
import {placeFields, placeTitle} from '../src/search/index.js';

const root = new URL('../data/', import.meta.url);
const read = async url => JSON.parse(await readFile(url,'utf8'));
globalThis.fetch = async url => ({ok:true, json:()=>read(url)});
const pick = (row, fields) => Object.fromEntries(fields.filter(k=>row?.[k]!==undefined).map(k=>[k,row[k]]));
const ids = rows => rows.map(r=>r.id);
const sceneHeader = scene => pick(scene,['battlefield','frame','phase','title','archiveMap']);
const verify=process.argv.includes('--check');
async function output(url,data){
  const text=JSON.stringify(data)+'\n';
  if(!verify)return writeFile(url,text);
  if(await readFile(url,'utf8')!==text)throw Error('需要更新 '+url.pathname);
}
const worlds = (await read(new URL('catalog.json',root))).worlds;
const search = [];
const published = new Set();
for (const world of worlds) {
  if (!world.editorial || published.has(world.manifest)) continue;
  published.add(world.manifest);
  const catalog = await loadCatalog({forceWorld:world.id});
  const {records,places,people,chapters,periods,polities,modern} = catalog;
  const folder = new URL('./',new URL(world.manifest,root));
  if(!verify)await mkdir(folder,{recursive:true});
  const save = (name,data) => output(new URL(name,folder),data);
  async function chunks(kind,rows,make) {
    const chunks=[];
    for(let start=0;start<rows.length;start+=64){
      const file=kind+'-'+chunks.length+'.json';
      chunks.push(file);
      await save(file,Object.fromEntries(rows.slice(start,start+64).map(row=>[row.id,make(row)])));
    }
    return chunks;
  }
  const events = records.map(e=>({
    ...pick(e,['id','title','time','placeId','personIds','polityIds','periodId','kind','category','sourceType','chapter']),
    ...(!e.placeId?{location:e.place.ancientName}:{}),
    ...(e.schematic?{schematic:sceneHeader(e.schematic)}:{}),
    ...(e.citations?{sourceIds:e.citations.map(c=>c.sourceId)}:{}),
  }));
  const eventDetails = await chunks('events',records,e=>({
    ...pick(e,['summary','detail','references','accounts','geography','reviewStatus','originalEvidence','unresolvedPeople']),
    participations:e.participations.map(p=>pick(p,['personId','roles','presence','activityTime','activityPlaceId','context'])),
  }));
  const personDetails = await chunks('people',people,p=>({
    person:{...p,references:p.citations?.map(catalog.resolveCitation)},
    profile:catalog.sgz.profilesByPerson.get(p.id),
    relationships:catalog.relationships.filter(r=>r.fromPersonId===p.id||r.toPersonId===p.id),
    activities:(catalog.eventsByPerson.get(p.id)??[]).map(e=>[e.id,pick(e.participations.find(r=>r.personId===p.id),['roles','presence','activityTime','activityPlaceId'])]),
  }));
  const allPlaces=[...places,...catalog.gazetteer.indexedNames];
  const placeDetails=await chunks('places',allPlaces,p=>({
    ...p,evidence:(p.evidence??[]).map(item=>({...item,reference:catalog.resolveCitation({...item,locator:item.method})})),
    gazetteer:p.gazetteer?{...p.gazetteer,records:undefined}:undefined,
  }));
  const placeIndex=allPlaces.map(p=>({
    ...pick(p,['id','ancientName','aliases','region','anchor','groupName','sceneName','parentPlaceId']),
    candidates:(p.candidates??[]).map(c=>({name:c.name})),evidence:[],
    ...(p.administration?{administration:pick(p.administration,['level','kind'])}:{}),
    ...(p.gazetteer?{gazetteer:pick(p.gazetteer,['kind','modern','valid'])}:{}),
  }));
  const directory = {
    events:'index-events.json',people:'index-people.json',places:'index-places.json', context:'context.json',
    details:{events:eventDetails,persons:personDetails,places:placeDetails}, chunkSize:64,
  };
  const redirects=Object.fromEntries([...catalog.personIndex].filter(([id,p])=>id!==p.id).map(([id,p])=>[id,p.id]));
  const pairs=[...new Set([...catalog.parallels.values()].flat())].map(({historical,literary,...pair})=>pair);
  await Promise.all([
    save(directory.events,events),save(directory.people,people.map(p=>pick(p,['id','name','aliases']))),save(directory.places,placeIndex),
    save(directory.context,{periods,polities,modern,chapters,redirects,pairs,placeCount:places.length,
      reviewed:ids(catalog.gazetteer.reviewed), dated:ids(catalog.events),
      links:[...catalog.gazetteer.linksByEvent].map(([id,rows])=>[id,rows.map(r=>[r.place.id,r.role])]),
      associations:[...catalog.gazetteer.recordsByPlace].map(([id,rows])=>[id,[...rows.values()].map(r=>[r.event.id,[...r.roles]])]),
    }),
  ]);
  if(catalog.sgz.manifest){
    const volumes=new Map();
    for(const event of records)for(const item of event.originalEvidence??[]){
      const {volume,paragraphId}=item.citation;
      if(!volumes.has(volume))volumes.set(volume,{});
      const byParagraph=volumes.get(volume);
      (byParagraph[paragraphId]??=[]).push({
        event:{id:event.id,title:event.title,mapped:Boolean(event.place.anchor)},
        item:{...pick(item,['summary','time','locations']),citation:pick(item.citation,['layer','citedWork','annotationId'])},
      });
    }
    directory.volumeEvidence={};
    for(const [number,data] of volumes){
      const file='volume-'+number+'.json';
      directory.volumeEvidence[number]=file;
      await save(file,data);
    }
  }
  if(world.wars) {
    directory.battles='index-battles.json';
    const frames={},scenes={},files={};
    const keys=new Set([...Object.keys(battlefields),...Object.keys(warScenes),...records.map(battleKey).filter(Boolean)]);
    for(const key of keys){
      const frame=battlefields[key];
      if(frame)frames[key]=pick(frame,['name','places','campaign','archiveMap','bounds','anchor','widthKm','origin','geographic']);
      if(warScenes[key])scenes[key]=Object.fromEntries(Object.entries(warScenes[key]).map(([n,s])=>[n,sceneHeader(s)]));
      files[key]='battle-'+key+'.json';
      await save(files[key],{frame:frame&&{...frame,focusByEvent:frame.focusByEvent&&[...frame.focusByEvent]},
        variants:warScenes[key], originals:Object.fromEntries(records.filter(e=>battleKey(e)===key).map(e=>[e.id,e.schematic])),
        summaries:Object.fromEntries(records.filter(e=>battleKey(e)===key||warScenes[key]?.[Number(e.id.split('-').at(-1))]).map(e=>[e.id,e.summary]))});
    }
    await save(directory.battles,{frames,scenes,steps:regionalWarSteps,files});
  }
  for(const [kind,rows,label,terms] of [
    ['person',people,p=>p.name,p=>p.aliases],['place',allPlaces,placeTitle,placeFields],
    ['event',records,e=>e.title,()=>[]],['modern',modern,p=>p.name,p=>p.aliases],
  ]) for(const row of rows) {
    const title=label(row);
    const owner=!world.monthly&&row.kind==='literary'?'three-kingdoms-romance':world.id;
    search.push([owner,kind,row.id??row.name,title,...new Set((terms(row)??[]).filter(t=>t&&t!==title))]);
  }
  // Full-text search is downloaded on an explicit in-world search.
  directory.text='search-text.json';
  await save(directory.text,records.map(e=>[e.id,[...new Set([e.summary,e.detail].filter(Boolean))].join(' ')]));
  await save('manifest.json',directory);
}
await output(new URL('atlas/search.json',root),search);
