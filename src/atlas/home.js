import {mountMap} from '../map/view.js';
import {mountSearch} from '../search/view.js';
import {globalResults} from './search.js';
import {worldHref} from './route.js';
import {byId,element} from '../utils/dom.js';
import {historyStages,stageRange} from '../timeline/stages.js';

export function mountHome(worlds) {
  mountMap({modern:[],onEmpty:()=>false});
  byId('ancient-search').hidden=true;
  byId('historical-places-layer').parentElement.hidden=true;
  let group='history';
  function render(){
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
