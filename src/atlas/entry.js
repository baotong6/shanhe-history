import {catalogURL,readJSON} from './resources.js';
import {readRoute,worldHref} from './route.js';

async function start(){
  const tools=document.getElementById('toggle-map-tools');
  const compactTools=matchMedia('(max-width: 760px), (max-height: 500px)');
  function closeTools(){
    tools.setAttribute('aria-expanded','false');
    document.getElementById('layer-picker').hidden=true;
    document.getElementById('toggle-layers').setAttribute('aria-expanded','false');
  }
  tools.onclick=()=>{
    if(tools.getAttribute('aria-expanded')==='true')closeTools();
    else tools.setAttribute('aria-expanded','true');
  };
  document.addEventListener('pointerdown',event=>{
    if(tools.getAttribute('aria-expanded')==='true' && !tools.parentElement.contains(event.target))closeTools();
  });
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape' && tools.getAttribute('aria-expanded')==='true'){
      closeTools();
      tools.focus();
    }
  });
  compactTools.addEventListener('change',closeTools);
  const {worlds}=await readJSON(catalogURL);
  const config=readRoute(new URLSearchParams(location.search),worlds);
  if(!config){
    const {mountHome}=await import('./home.js');
    mountHome(worlds);
    return;
  }
  const select=document.getElementById('world-switch');
  select.hidden=false;
  select.append(new Option('历史总览',''));
  for(const w of worlds)select.append(new Option(w.label,w.id));
  select.value=config.id;
  select.onchange=()=>location.assign(select.value?worldHref(worlds.find(w=>w.id===select.value)):'./');
  const {startWorld}=await import('../main.js');
  await startWorld(config,worlds);
}
start().catch(error=>{
  console.error(error);
  const notice=document.getElementById('app-error');
  notice.textContent='未能读取地图数据，请检查连接后刷新重试。';
  notice.hidden=false;
});
