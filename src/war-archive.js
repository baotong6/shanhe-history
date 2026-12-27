import {feedbackButton} from './components/feedback.js';
import {loadWorld} from './atlas/world.js';
import {byId, element} from './utils/dom.js';
import {eventHref, personHref} from './utils/links.js';
import {archiveHref, archiveIndex, coverageText, dateRange, factionText, warMapHref} from './utils/wars.js';

const root=byId('war-archive');
const params=new URLSearchParams(location.search);
const limit=Number(params.get('through'))||0;
const link=(text, href)=>{
  const a=element('a','',text);
  a.href=href;
  return a;
};
const section=title=>{
  const block=element('section');
  block.append(element('h2','',title));
  return block;
};
const visible=events=>limit?events.filter(event=>event.chapter<=limit):events;
const peopleOf=events=>[...new Map(events.flatMap(e=>e.people).filter(Boolean).map(person=>[person.id,person])).values()];
const counts=war=>{
  const campaigns=war.campaigns;
  const local=new Set(campaigns.flatMap(c=>c.battlefields.map(b=>b.key)));
  return `${campaigns.length} 个战役档案 · ${local.size} 张局部战场图`;
};
const warDate=war=>dateRange(visible([war.start,war.end].filter(Boolean)));
const warHref=(war,campaign)=>archiveHref(war?.id,campaign?.id,limit);
const readOutcome=war=>!limit||war.end?.chapter<=limit;

function overview(index) {
  root.append(element('h1','','战争档案'));
  const all=[...index.wars.values()];
  const sequence=element('ol','archive-sequence');
  for(const war of all.filter(w=>!w.parallel)){
    const item=element('li');
    item.append(link(war.stageLabel+war.strategicRole,warHref(war)));
    sequence.append(item);
  }
  root.append(sequence);
  for(const parallel of [false,true]){
    const block=section(parallel?'并行专题':'主线战争');
    const list=element('ol','archive-war-list');
    for(const war of all.filter(w=>Boolean(w.parallel)===parallel)){
      const row=element('li');
      const heading=element('h3');
      heading.append(link(war.name,warHref(war)));
      row.append(heading,element('p','archive-line',[warDate(war),factionText(war.factions),counts(war)].filter(Boolean).join(' · ')),
        element('p','',war.objectives));
      if(readOutcome(war))row.append(element('p','',war.outcome));
      if(!limit){
        const campaignLinks=element('div','archive-links');
        for(const c of war.campaigns)campaignLinks.append(link(c.name,warHref(war,c)));
        row.append(campaignLinks);
      }
      list.append(row);
    }
    block.append(list);
    root.append(block);
  }
}

function appendMap(block, index, mapId, war, campaign, title) {
  const available=visible(index.maps.get(mapId)?.events??[]);
  if(!available.length){
    block.append(element('p','archive-line',mapId?'当前进度暂无可播放的地图节点。':'地图待补充。'));
    return;
  }
  const options={war:war.id,campaign:campaign?.id,limit};
  block.append(link('打开独立地图',warMapHref(mapId,options)));
  const frame=element('iframe','archive-frame');
  frame.title=title;
  frame.loading='lazy';
  frame.src=warMapHref(mapId,{...options,embed:true});
  block.append(frame);
}

function appendEvents(events) {
  const block=section('相关事件');
  const list=element('ul');
  for(const event of events){
    const row=element('li');
    row.append(link(event.title,eventHref(event.id)+(limit?`&through=${limit}`:'')));
    list.append(row);
  }
  block.append(events.length?list:element('p','archive-line','当前进度暂无相关事件。'));
  root.append(block);
}

function archives(index, catalog, war, campaign) {
  const crumbs=element('nav','archive-crumbs');
  crumbs.setAttribute('aria-label','战争档案路径');
  crumbs.append(link('战争档案',warHref()),element('span','','›'));
  if(campaign)crumbs.append(link(war.name,warHref(war)),element('span','','›'));
  const current=element('span','',campaign?.name??war.name);
  current.setAttribute('aria-current','page');
  crumbs.append(current);
  root.append(crumbs,element('h1','',campaign?.name??war.name),
    feedbackButton({kind:campaign?'campaign':'war',id:campaign?.id??war.id,name:campaign?.name??war.name,world:'shaosong',warId:campaign?war.id:undefined}));
  document.title=`${campaign?.name??war.name} · 绍宋战争档案`;

  if(!campaign){
    const about=section('战争概况');
    if(!limit||war.start?.chapter<=limit)about.append(element('p','',limit&&!readOutcome(war)?war.objectives:war.summary));
    const facts=element('dl','archive-facts');
    function fact(name,value){
      if(value)facts.append(element('dt','',name),element('dd','',value));
    }
    fact('时间',warDate(war));
    fact('章回',coverageText(catalog,visible([war.start,war.end].filter(Boolean))));
    fact('战略目标',war.objectives);
    fact('参战势力',factionText(war.factions));
    if(readOutcome(war)){
      fact('结果',war.outcome);
      fact('战略意义',war.significance);
    }
    about.append(facts);
    const commanders=element('div','archive-links');
    const known=limit?new Set(peopleOf(visible(war.events)).map(p=>p.id)):null;
    for(const id of war.commanderIds){
      const person=catalog.personIndex.get(id);
      if(person&&(!known||known.has(id)))commanders.append(link(person.name,personHref(id)));
    }
    if(commanders.childElementCount)about.append(element('h3','','主要统帅'),commanders);
    root.append(about);
    const map=section('战略总图');
    appendMap(map,index,war.mapId,war,null,war.name+'战略总图');
    map.append(element('p','archive-line','色块表示小说中各方据点附近的概略范围。虚线表示争夺，活动范围和行军箭头各有单独标注。'));
    root.append(map);
    const directory=section('区域战役');
    for(const entry of war.campaigns){
      const events=visible(entry.events);
      if(limit&&!events.length)continue;
      const row=element('article','archive-row');
      row.id=entry.id;
      const title=element('h3');
      title.append(link(entry.name,warHref(war,entry)));
      row.append(title,element('p','archive-line',[dateRange(events),coverageText(catalog,events)].filter(Boolean).join(' · ')));
      if(!limit||events.length===entry.events.length)row.append(element('p','',entry.summary));
      const roster=element('div','archive-links');
      for(const person of peopleOf(events).slice(0,4))roster.append(link(person.name,personHref(person.id)));
      if(roster.childElementCount)row.append(roster);
      if(events.length)row.append(element('p','archive-line',factionText(events.flatMap(event=>event.polityIds))));

      const links=element('div','archive-links');
      if(visible(index.maps.get(entry.mapId)?.events??[]).length)
        links.append(link('区域战役地图',warMapHref(entry.mapId,{war:war.id,campaign:entry.id,limit})));
      for(const field of entry.battlefields){
        if(visible(field.events).length)links.append(link(field.name,warMapHref(field.key,{war:war.id,campaign:entry.id,limit})));
      }
      row.append(links);
      directory.append(row);
    }
    root.append(directory);
    const availableTopics=war.topics.filter(topic=>visible(topic.events).length);
    if(availableTopics.length){
      const topics=section('相关战略专题');
      for(const topic of availableTopics){
        const row=element('p');
        row.append(link(topic.name,warMapHref(topic.key,{war:war.id,limit})));
        topics.append(row);
      }
      root.append(topics);
    }
    appendEvents(visible(war.eventIds.map(id=>catalog.eventIndex.get('shaosong-event-'+id)).filter(Boolean)));
    return;
  }

  const events=visible(campaign.events);
  root.append(element('p','archive-line',[dateRange(events),coverageText(catalog,events)].filter(Boolean).join(' · ')));
  if(!limit||events.length===campaign.events.length)root.append(element('p','',campaign.summary));
  const fields=campaign.battlefields.filter(field=>visible(field.events).length);
  const first=fields[0];
  const map=section(first?first.name:'区域战役地图');
  appendMap(map,index,first?.key??campaign.mapId,war,campaign,first?.name??campaign.name);
  if(first&&visible(index.maps.get(campaign.mapId)?.events??[]).length)
    map.append(link('查看区域战役地图',warMapHref(campaign.mapId,{war:war.id,campaign:campaign.id,limit})));
  root.append(map);
  const local=section('局部战场');
  for(const field of fields){
    const row=element('div','archive-row');
    row.append(link(field.name,warMapHref(field.key,{war:war.id,campaign:campaign.id,limit})),
      element('p','archive-line',coverageText(catalog,visible(field.events))));
    local.append(row);
  }
  if(!fields.length)local.append(element('p','archive-line',limit?'当前进度暂无可访问的局部战场。':'局部战场待补充。'));
  root.append(local);
  if(events.length){
    const people=section('参战人物与势力');
    const roster=element('div','archive-links');
    for(const person of peopleOf(events))roster.append(link(person.name,personHref(person.id)));
    people.append(element('p','',factionText(events.flatMap(event=>event.polityIds))),roster);
    root.append(people);
  }
  appendEvents(events);
}

async function start(){
  const catalog=await loadWorld({worldId:'shaosong'});
  const index=archiveIndex(catalog);
  const war=index.wars.get(params.get('war'));
  const campaign=war?.campaigns.find(entry=>entry.id===params.get('campaign'));
  root.replaceChildren();
  if(limit)root.append(element('p','archive-limited',`阅读进度截至全局第 ${limit} 章`));
  if((params.has('war')&&!war)||(params.has('campaign')&&!campaign)){
    root.append(element('h1','','未找到战争档案'),link('返回战争总览',warHref()));
  }else if(war)archives(index,catalog,war,campaign);
  else overview(index);
  root.setAttribute('aria-busy','false');
}
start().catch(error=>{
  console.error(error);
  root.replaceChildren(element('p','','战争档案加载失败，请刷新页面。'),link('返回绍宋地图','./?world=shaosong'));
  root.setAttribute('aria-busy','false');
});
