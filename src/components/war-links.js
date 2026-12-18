import {archiveHref} from '../utils/wars.js';
import {element} from '../utils/dom.js';

export function archiveLink(title,href,embedded=false) {
  const link=element('a','',title);
  link.href=href;
  if(embedded)link.target='_top';
  return link;
}

export function recordWarLinks(matches,limit) {
  const list=element('div','archive-links');
  for(const {war,matches:campaigns} of matches){
    list.append(archiveLink(war.name,archiveHref(war.id,null,limit)));
    for(const campaign of campaigns)
      list.append(archiveLink(campaign.name,archiveHref(war.id,campaign.id,limit)));
  }
  return list;
}
