// Independent panel state. Dragging only the header avoids conflicts with
// scrolling content, timeline controls, or Leaflet's own pointer gestures.
export function clampPanelPosition(x,y,parentWidth,parentHeight,width,height,inset=6) {
  const maxX=Math.max(0,parentWidth-width), maxY=Math.max(0,parentHeight-height);
  const minX=Math.min(inset,maxX/2), minY=Math.min(inset,maxY/2);
  return [Math.max(minX,Math.min(x,maxX-minX)),Math.max(minY,Math.min(y,maxY-minY))];
}
export function mountFloatingPanel({panel,handle,body,toggle,collapsed=false,onExpand=()=>{},onDragEnd=()=>{}}) {
  let drag=null, moved=false;
  const parent=panel.parentElement;
  function clamp(x=panel.offsetLeft,y=panel.offsetTop) {
    if(panel.hidden||!moved)return;
    const [left,top]=clampPanelPosition(x,y,parent.clientWidth,parent.clientHeight,panel.offsetWidth,panel.offsetHeight);
    panel.style.left=left+'px';
    panel.style.top=top+'px';
    panel.style.right='auto';
    panel.style.bottom='auto';
  }
  function setCollapsed(value) {
    body.hidden=Boolean(value);onExpand(!body.hidden);
    panel.classList.toggle('is-collapsed',body.hidden);
    toggle.setAttribute('aria-expanded',String(!body.hidden));
    toggle.setAttribute('aria-label',body.hidden?'展开详情':'收起详情');
    toggle.title=body.hidden?'展开详情':'收起详情';
    toggle.textContent=body.hidden?'+':'−';
    if(body.hidden&&body.contains(document.activeElement))toggle.focus({preventScroll:true});
    clamp();
  }
  toggle.addEventListener('click',()=>setCollapsed(!body.hidden));
  handle.addEventListener('pointerdown',event=>{
    if(!event.isPrimary||event.button!==0||panel.hidden)return;
    // Require movement before taking over a title tap.
    drag={id:event.pointerId,x:event.clientX,y:event.clientY,left:panel.offsetLeft,top:panel.offsetTop,started:false};
    handle.setPointerCapture(event.pointerId);
    event.stopPropagation();
  });
  handle.addEventListener('pointermove',event=>{
    if(!drag||drag.id!==event.pointerId)return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    if(!drag.started&&Math.hypot(dx,dy)<4)return;
    drag.started=true;moved=true;
    clamp(drag.left+dx,drag.top+dy);
    event.preventDefault();
  });
  for(const name of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(name,event=>{
    if(drag?.id!==event.pointerId)return;
    const dragged=drag.started;
    drag=null;
    if(dragged)onDragEnd();
  });
  const observer=new ResizeObserver(()=>clamp());
  observer.observe(parent);
  observer.observe(panel);
  setCollapsed(collapsed);
  return {setCollapsed,clamp};
}
