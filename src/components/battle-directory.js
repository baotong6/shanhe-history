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

// Use the same filtered records as the atlas, including its chapter limit.
export function warMapTree(archive, shown) {
  const available=new Map(battleDirectory(shown,{includeArchiveMaps:true}).map(map=>[map.key,map]));
  const assigned=new Set();
  function mapFor(key) {
    if(key)assigned.add(key);
    return available.get(key);
  }
  const wars=[];
  for(const war of archive.wars.values()){
    const map=mapFor(war.mapId);
    const campaigns=[];
    for(const campaign of war.campaigns){
      const region=mapFor(campaign.mapId);
      const fields=campaign.battlefields.map(field=>mapFor(field.key)).filter(Boolean);
      if(region||fields.length)campaigns.push({id:campaign.id,name:campaign.name,map:region,fields});
    }
    const topics=war.topics.map(topic=>mapFor(topic.key)).filter(Boolean);
    if(map||campaigns.length||topics.length)wars.push({id:war.id,name:war.name,map,campaigns,topics});
  }
  return {wars,other:[...available.values()].filter(map=>!assigned.has(map.key))};
}

export function renderWarMapDirectory(list,shown,{archive,expanded,openBattle,selectWar}) {
  const {wars,other}=warMapTree(archive,shown);
  list.replaceChildren();
  function group(key,title,hint,children) {
    const details=element('details','war-map-group');
    details.open=expanded.has(key);
    const heading=element('summary','war-map-heading');
    heading.append(element('strong','',title));
    if(hint)heading.append(element('small','',hint));
    const content=element('div','war-map-children');
    content.append(...children);
    details.append(heading,content);
    details.addEventListener('toggle',()=>{
      if(!details.isConnected)return;
      if(details.open)expanded.add(key);
      else expanded.delete(key);
    });
    return details;
  }
  function entry(map,label,context) {
    const button=element('button','event-row battlefield-row war-map-entry');
    button.type='button';
    button.dataset.battleKey=map.key;
    const marker=element('span','battlefield-row-icon');
    marker.setAttribute('aria-hidden','true');
    const copy=element('span');
    copy.append(element('strong','',label),element('small','',`${map.nodeCount} 个节点`));
    button.append(marker,copy,icon('chevron'));
    button.onclick=()=>openBattle(map.events[0],context);
    return button;
  }
  for(const war of wars){
    const context={warId:war.id};
    const children=war.map?[entry(war.map,'战略总图',context)]:[];
    if(selectWar){
      const info=element('button','text-button','战争背景与档案');
      info.onclick=()=>selectWar(war.id);
      children.unshift(info);
    }
    for(const campaign of war.campaigns){
      const route={...context,campaignId:campaign.id};
      const maps=campaign.map?[entry(campaign.map,'区域战役图',route)]:[];
      maps.push(...campaign.fields.map(field=>entry(field,field.name,route)));
      const hint=campaign.fields.length?`${campaign.fields.length} 张局部图`:'';
      children.push(group(`${war.id}/${campaign.id}`,campaign.name,hint,maps));
    }
    if(war.topics.length)children.push(group(`${war.id}/topics`,'相关专题地图','',
      war.topics.map(topic=>entry(topic,topic.name,context))));
    const hint=war.campaigns.length?`${war.campaigns.length} 个战役`:'';
    list.append(group(war.id,war.name,hint,children));
  }
  if(other.length)list.append(group('other-maps','其他地图','',other.map(map=>entry(map,map.name,{}))));
  if(!wars.length&&!other.length)list.append(element('p','empty','当前筛选暂无战役地图。'));
  return wars.length;
}
