export const topics=['overview','events','people','places','wars','chapters'];
export function createAtlasState(config,params){
  const requested=params.get('topic');
  const mode=topics.includes(requested)?requested:params.has('place')?'places':params.has('person')?'people':
    params.has('event')?'events':params.has('chapter')?'chapters':params.has('battle')||params.has('war')?'wars':'overview';
  return {world:config.id,mode,selection:null,time:null,battle:null,chapter:params.get('chapter'),routePerson:params.get('route-person'),
    view:null,layers:{base:'auto',places:false},panels:{explore:false,detail:false,timeline:false,battle:false,list:true,listByTopic:Object.fromEntries(topics.map(topic=>[topic,true]))}};
}
export function shareState(state,through){
  const url=new URL(location.href);
  for(const key of ['event','place','person','modern','chapter','battle','topic','through'])url.searchParams.delete(key);
  url.searchParams.set('world',state.world);
  if(state.routePerson)url.searchParams.set('route-person',state.routePerson);
  else url.searchParams.delete('route-person');
  if(state.mode!=='overview'||state.selection?.kind==='war')url.searchParams.set('topic',state.mode);
  if(state.time?.mode==='year')url.searchParams.set('at',String(state.time.end)+(state.time.endMonth?'-'+state.time.endMonth:''));
  else url.searchParams.delete('at');
  if(through)url.searchParams.set('through',through);
  if(state.chapter)url.searchParams.set('chapter',state.chapter);
  const kind={ancient:'place',person:'person',event:'event',modern:'modern',war:'war'}[state.selection?.kind];
  const id=state.selection?.data?.id??(kind==='modern'?state.selection.data.name:null);
  if(kind&&id&&!state.selection.data.localPlace)url.searchParams.set(kind,id);
  if(state.battle){
    url.searchParams.set('battle',state.battle.key);
    url.searchParams.set('event',state.battle.id);
  }else{
    for(const key of ['campaign','embed'])url.searchParams.delete(key);
    if(kind!=='war')url.searchParams.delete('war');
  }
  if(url.href!==location.href)history.replaceState(null,'',url);
}
