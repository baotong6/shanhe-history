import {archiveHref} from '../utils/wars.js';
import {element,archiveLink} from '../utils/dom.js';

export function recordWarLinks(matches,limit) {
  const list=element('div','archive-links');
  for(const {war,matches:campaigns} of matches){
    list.append(archiveLink(war.name,archiveHref(war.id,null,limit)));
    for(const campaign of campaigns)
      list.append(archiveLink(campaign.name,archiveHref(war.id,campaign.id,limit)));
  }
  return list;
}
