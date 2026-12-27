import {byId,element,icon} from '../utils/dom.js';
import {groupPlaceRows,placeTitle} from '../search/index.js';
import {placeSubtitle} from '../utils/local-places.js';

export function renderPlaceList({matchedPlaces,catalog,novel,sceneGroups,mentionsIds,placeLimit,choosePlace,onMore,nearby=false}) {
    const list=byId('event-list');
    list.replaceChildren();
    const count=matchedPlaces.filter(place=>place.anchor).length;
    byId('event-count').textContent=novel?`${matchedPlaces.length} 处`:`${matchedPlaces.length} 条 · ${count} 有候选点`;
    if(!matchedPlaces.length)list.append(element('p','empty','当前筛选暂无地名。'));
    const groups=groupPlaceRows(matchedPlaces,nearby?matchedPlaces:catalog.places.concat(catalog.gazetteer.indexedNames,catalog.importedPlaces));
    const visibleGroups=groups.slice(0,placeLimit);
    const rows=visibleGroups.flatMap(({parent,children})=>[parent,...children]);
    for(const place of rows) {
      const row=element('button',`event-row place-row${place.parentPlaceId?' place-child':''}${sceneGroups.has(place.id)?' place-parent':''}`);
      row.type='button';row.dataset.placeId=place.id;
      const copy=element('span'), name=element('strong','',place.sceneName??placeTitle(place));
      if(!novel||place.parentPlaceId||sceneGroups.has(place.id))name.append(element('span','place-status',place.parentPlaceId?'子地点':sceneGroups.has(place.id)?`${sceneGroups.get(place.id).length} 处子地点`:place.anchor?'可投图':'待考'));
      copy.append(name);
      if(!novel&&!place.parentPlaceId&&!sceneGroups.has(place.id))copy.append(element('small','',mentionsIds.has(place.id)?'原文提及 · 待核':placeSubtitle(place)));
      row.append(copy,icon('chevron'));row.onclick=()=>choosePlace(place);
      list.append(row);
    }
    if(groups.length>placeLimit) {
      const more=element('button','filter','显示更多地名');
      more.type='button';more.onclick=onMore;
      list.append(more);
    }
  }
