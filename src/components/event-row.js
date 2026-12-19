import {element,icon} from '../utils/dom.js';
import {isLiterary,yearText} from '../utils/date.js';
import {novelChapter} from '../utils/novel-format.js';
import {hasBattle} from '../map/battle.js';

export function eventRow(event,catalog,novel,choose){
  const row = element('button', `event-row${isLiterary(event) ? ' is-literary' : ''}`);
  row.type = 'button';
  row.dataset.eventId = event.id;
  const copy = element('span');
  if(hasBattle(event,{includeArchiveMaps:true})) copy.append(element('small','battle-tag','▧ 局部战场'));
  copy.append(element('strong','',event.title), element('small','',`${event.place.ancientName} · ${novel?novelChapter(event,catalog):event.sourceType}`));
  const year = element('time','',`${!novel&&event.time.precision === 'approximate' ? '≈' : ''}${yearText(event.time.startYear)}`);
  if (event.time.inferredWindow && event.time.startYear !== event.time.endYear) {
    year.textContent = `${yearText(event.time.startYear)}—\n${yearText(event.time.endYear)}`;
    year.style.whiteSpace = 'pre-line';
    year.title = event.time.original;
    if(!novel)copy.append(element('small','', '推定在此区间内发生'));
  }
  row.append(year, copy, icon('chevron'));
  row.onclick = () => choose(event);
  return row;
}
