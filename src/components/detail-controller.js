import {renderDetail} from './detail.js';
import {byId, element} from '../utils/dom.js';

export function createDetailController({state,catalog,detail,detailBody,floatingDetail,getShown,chooseEvent,choosePlace,openBattle}) {
  let detailRequest=0;
  const detailReady=new WeakSet();
  async function refreshDetail() {
    const ticket=++detailRequest, selected=state.selection;
    const kind=selected?.kind;
    if(selected && ['ancient','person','event'].includes(kind) && !detailReady.has(selected.data)){
      detail.hidden=false;
      byId('detail-title').textContent=selected.data.title??selected.data.name??selected.data.ancientName;
      byId('detail-location').textContent='';
      detailBody.replaceChildren(element('p','profile-muted','正在读取…'));
      try{
        await catalog.hydrate(kind,selected.data);
        if(kind==='event')await catalog.hydrate('ancient',selected.data.place);
        detailReady.add(selected.data);
      }catch{
        if(ticket===detailRequest){
          const retry=element('button','filter','读取失败，重新载入');
          retry.onclick=refreshDetail;detailBody.replaceChildren(retry);
        }
        return;
      }
    }
    if(ticket!==detailRequest)return;
    const before=detailBody.scrollTop;
    state.panels.detail=Boolean(selected);
    renderDetail(selected,catalog,getShown(),event=>chooseEvent(event,true),choosePlace,openBattle);
    detailBody.scrollTop=before;floatingDetail.clamp();
  }
  return refreshDetail;
}
