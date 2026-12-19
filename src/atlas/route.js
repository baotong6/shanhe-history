export function readRoute(params, worlds) {
  const object = ['event','person','id','place','modern'].map(key=>params.get(key)).find(Boolean);
  const id = params.get('world') || (object?.startsWith('shaosong-') || (params.has('battle') || params.has('war')) ? 'shaosong' :
    params.has('literary') ? 'three-kingdoms-romance' : params.get('stage') || (object ? 'three-kingdoms' : null));
  return worlds.find(world=>world.id===id);
}
export function worldHref(world, kind, id) {
  const p = new URLSearchParams({world:world.id});
  if(kind && id) p.set(kind==='person'?'id':kind,id);
  return (kind==='person'?'./person.html':'./')+'?'+p;
}
