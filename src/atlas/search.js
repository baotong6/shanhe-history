import {readJSON, catalogURL} from './resources.js';
import {worldHref} from './route.js';
const normalize = value => value.normalize('NFKC').toLowerCase().replace(/\s+/g,'');
export async function globalResults(query,placesOnly,worlds) {
  const q=normalize(query);
  if(!q)return [];
  const rows=await readJSON(new URL('atlas/search.json',catalogURL));
  const found=[];
  for(const [worldId,type,id,title,...aliases] of rows){
    if(placesOnly && type!=='place')continue;
    const labels=[title,...aliases].map(normalize);
    const score=labels.includes(q)?3:labels.some(s=>s.startsWith(q))?2:labels.some(s=>s.includes(q))?1:0;
    if(!score)continue;
    const world=worlds.find(w=>w.id===worldId);
    found.push({kind:type==='place'?'ancient':type,data:{id},title,subtitle:world.label,
      href:worldHref(world,type,id),score,worldId});
  }
  return found.sort((a,b)=>b.score-a.score);
}
