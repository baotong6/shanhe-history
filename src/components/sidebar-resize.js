export function mountSidebarResize(explore,sidebarGrip,mobile){
  let sidebarDrag=null;
  function resizeExplore(width) {
    const max=Math.max(220,Math.min(620,window.innerWidth-160));
    const next=Math.max(220,Math.min(max,width));
    explore.style.setProperty('--explore-width',`${next}px`);
    sidebarGrip.setAttribute('aria-valuenow',String(Math.round(next)));
  }
  sidebarGrip.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    sidebarDrag={id:e.pointerId,x:e.clientX,w:explore.offsetWidth};
    sidebarGrip.setPointerCapture(e.pointerId);e.preventDefault();
  });
  sidebarGrip.addEventListener('pointermove',e=>{
    if(sidebarDrag?.id===e.pointerId)resizeExplore(sidebarDrag.w+e.clientX-sidebarDrag.x);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])sidebarGrip.addEventListener(type,()=>{sidebarDrag=null;});
  sidebarGrip.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();resizeExplore(explore.offsetWidth+(e.key==='ArrowRight'?16:-16));
  });
  window.addEventListener('resize',()=>{if(explore.style.getPropertyValue('--explore-width')&&!mobile.matches)resizeExplore(parseFloat(explore.style.getPropertyValue('--explore-width')));});
}
