import {catalogURL,readJSON} from './resources.js';
import {nearbyPlaces} from '../utils/local-places.js';
import {mountMap} from '../map/view.js';
import {mountSearch} from '../search/view.js';
import {globalResults} from './search.js';
import {worldHref} from './route.js';
import {byId,element} from '../utils/dom.js';
import {historyStages,stageRange} from '../timeline/stages.js';

export function mountHome(worlds) {
  let locationTicket=0;
  const placeWorld=new Map();
  const openPlace=place=>location.assign(worldHref(placeWorld.get(place.id),'place',place.id));
  const map=mountMap({modern:[],onEmpty:()=>false,onPlace:openPlace,
    onCluster:groups=>map.fitPlaces(groups.map(group=>group.place)),
    async onLocate(origin){
      const ticket=++locationTicket;
      const lists=await Promise.all(worlds.filter(w=>w.group===group&&w.manifest).map(async world=>{
        const url=new URL(world.manifest,catalogURL);
        const manifest=await readJSON(url);
        return {world,places:await readJSON(new URL(manifest.places,url))};
      }));
      if(ticket!==locationTicket)return;
      placeWorld.clear();
      const places=[];
      for(const list of lists)for(const place of list.places){
        if(placeWorld.has(place.id))continue;
        placeWorld.set(place.id,list.world);places.push(place);
      }
      const {within,nearest,message}=nearbyPlaces(places,origin);
      map.setHistoricalPlaces(within,true);map.setEvents([]);
      const note=byId('overview-note');
      note.textContent=message;
      if(!within.length&&nearest){
        const link=element('a','','查看最近地点');link.href=worldHref(placeWorld.get(nearest.id),'place',nearest.id);note.append(' ',link);
      }
      return message;
    },
  });
  byId('ancient-search').hidden=true;
  byId('historical-places-layer').parentElement.hidden=true;
  let group='history';
  function render(){
    locationTicket++;
    map.clearSelectionPoint();map.setHistoricalPlaces([]);map.setEvents([]);
    const history=group==='history';
    byId('overview-history').setAttribute('aria-pressed',String(history));
    byId('overview-novels').setAttribute('aria-pressed',String(!history));
    byId('year-display').textContent=history?'中国历史':'历史小说';
    const stages=byId('history-stages');
    const available=worlds.filter(world=>world.group===group);
    const entries=history?historyStages.map(stage=>available.find(w=>w.id===stage.id)??{label:stage.label,range:stageRange(stage)})
      .concat(available.filter(w=>!historyStages.some(stage=>stage.id===w.id))):available;
    stages.replaceChildren(...entries.map(entry=>{
      const button=element('button','history-stage');
      button.disabled=!entry.manifest;
      button.append(element('strong','',entry.label),element('small','',entry.range));
      if(!button.disabled)button.onclick=()=>location.assign(new URL(worldHref(entry),location.href));
      return button;
    }));
    byId('overview-note').textContent=history?'选择已开放的历史时期':'选择作品进入地图';
  }
  byId('overview-history').onclick=()=>{group='history';render();};
  byId('overview-novels').onclick=()=>{group='novels';render();};
  const overview=byId('history-overview'),toggle=byId('toggle-timeline');
  function expand(open){
    overview.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
    toggle.textContent=open?'收起 ▾':'展开 ▴';
  }
  toggle.onclick=()=>expand(overview.hidden);
  byId('toggle-explore').onclick=()=>{expand(true);byId('history-stages').querySelector('button:enabled')?.focus();};
  render();
  mountSearch({},result=>location.assign(new URL('../../'+result.href,import.meta.url)),async(q,scope)=>(await globalResults(q,scope,worlds)).slice(0,16));
}
