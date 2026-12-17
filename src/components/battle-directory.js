import {battleDirectory} from '../map/battle.js';
import {element,icon} from '../utils/dom.js';

export function renderBattleDirectory(list,shown,{chapterLabel,openBattle}) {
  list.replaceChildren();
  const battles=battleDirectory(shown);
  if(!battles.length)list.append(element('p','empty','当前筛选暂无局部战场。'));
  for(const {key,name,events} of battles) {
    const first=events[0],last=events.at(-1);
    const firstLabel=chapterLabel(first),lastLabel=chapterLabel(last);
    let range=firstLabel;
    if(firstLabel!==lastLabel) {
      const [fromVolume,fromChapter]=firstLabel.split(' · ');
      const [toVolume,toChapter]=lastLabel.split(' · ');
      range=fromChapter&&fromVolume===toVolume?
        `${fromVolume} · ${fromChapter.replace(/章$/,'')}—${toChapter.replace(/^第/,'')}`:
        `${firstLabel} 至 ${lastLabel}`;
    }
    const row=element('button','event-row battlefield-row');
    row.type='button';row.dataset.battleKey=key;
    const copy=element('span');
    copy.append(element('strong','',name),element('small','',`${range} · ${events.length} 个事件`));
    const marker=element('span','battlefield-row-icon');
    marker.setAttribute('aria-hidden','true');
    row.append(marker,copy,icon('chevron'));
    row.onclick=()=>openBattle(first);
    list.append(row);
  }
  return battles.length;
}
