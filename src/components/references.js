import {element, icon} from '../utils/dom.js';

export function referenceList(references) {
  const list = element('ul', 'reference-list');
  for (const ref of references) {
    const row = element('li');
    if (!ref.url) {
      row.append(element('span','',ref.label));
    } else {
      const link = element('a','',ref.label + ' ');
      link.href = ref.url;
      if (!ref.internal) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
      link.append(icon('arrow'));
      row.append(link);
    }
    if (ref.locator) row.append(element('span','reference-locator',ref.locator));
    if (ref.note) row.append(element('span','reference-locator',ref.note));
    list.append(row);
  }
  return list;
}
