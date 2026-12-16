import {byId, element} from '../utils/dom.js';
import {dateText, isLiterary} from '../utils/catalog.js';
import {eventHref} from '../utils/links.js';
import {referenceList} from './references.js';

export function openComparison(comparison) {
  const dialog = byId('comparison');
  const body = byId('comparison-content');
  const columns = element('div','comparison-columns');
  for (const event of [comparison.historical, comparison.literary]) {
    const pane = element('section','comparison-entry');
    const link = element('a','', '在地图中查看 ↗');
    link.href = eventHref(event.id);
    pane.append(element('div',`badge${isLiterary(event) ? ' literary' : ''}`,isLiterary(event) ? '小说叙述' : event.sourceType),
      element('h3','',event.title), element('p','comparison-date',dateText(event.time)), element('p','',event.detail),
      referenceList(event.references), link);
    columns.append(pane);
  }
  body.replaceChildren(columns, element('h3','','文本差异'), element('p','',comparison.note));
  if (comparison.references.length) body.append(referenceList(comparison.references));
  dialog.showModal();
}
