import {loadWorld} from './atlas/world.js';
import {createAtlasState, shareState} from './atlas/state.js';
import {globalResults} from './atlas/search.js';
import {searchCatalog} from './search/index.js';
import {archiveHref, archiveIndex, mapArchiveNavigation} from './utils/wars.js';
import {battleForPlace, battleKey, hasBattle, battleOptions, battleName} from './map/battle.js';
import {renderWarMapDirectory} from './components/battle-directory.js';
import {renderDetail} from './components/detail.js';
import {mountFloatingPanel} from './components/floating-panel.js';
import {novelChapter} from './utils/novel-format.js';
import {mountMap} from './map/view.js';
import {mountSearch} from './search/view.js';
import {matchesTime} from './timeline/model.js';
import {mountTimeline} from './timeline/view.js';
import {historyStages} from './timeline/stages.js';
import {byId, element, icon} from './utils/dom.js';
import {isLiterary, yearText} from './utils/date.js';
import {eventHref} from './utils/links.js';
import {importLocalPlaces, validPlaceAtTime, placeSubtitle, placeLayer} from './utils/local-places.js';
import {matchesPlaceQuery, groupPlaceRows, placeTitle} from './search/index.js';

export async function startWorld(config,worlds) {
  const catalog=await loadWorld({config});
  const params=new URLSearchParams(location.search);
  const state=createAtlasState(config,params);
  let interactive=false, timeline;
  const syncRoute=()=>{if(interactive)shareState(state,catalog.chapterLimit);};
  const topic=byId('atlas-topic'), topicQuery=byId('topic-query');
  const featured=new Set(config.overview??[]);
  let page=1;
  const pageSize=48;
  let detailRequest=0;
  const detailReady=new WeakSet();
  const mobile = matchMedia('(max-width: 760px)');
  const explore = byId('explore');
  const detail=byId('detail');
  const detailBody=byId('detail-content');
  const floatingDetail=mountFloatingPanel({panel:detail,body:detailBody,handle:byId('detail-drag'),
    toggle:byId('toggle-detail'),collapsed:mobile.matches,onExpand:open=>{state.panels.detailExpanded=open;}});
  const novel=catalog.world==='shaosong';
  document.body.classList.toggle('novel-world',novel);
  const listToggle=byId('toggle-event-list'), eventList=byId('event-list');
  const listExpanded={overview:true,events:true,places:true,people:true,chapters:true,wars:true};
  const listMode=()=>state.mode;
  function syncListDisclosure() {
    const expanded=listExpanded[listMode()];
    state.panels.list=expanded;
    eventList.hidden=!expanded;
    listToggle.setAttribute('aria-expanded',String(expanded));
  }
  listToggle.onclick=()=>{
    const key=listMode();
    listExpanded[key]=!listExpanded[key];applyFilters();
  };
  const sidebarGrip=byId('explore-resize');
  let sidebarDrag=null;
  function resizeExplore(width) {
    const max=Math.max(220,Math.min(620,window.innerWidth-160));
    const next=Math.max(220,Math.min(max,width));
    explore.style.setProperty('--explore-width',`${next}px`);
    sidebarGrip.setAttribute('aria-valuenow',String(Math.round(next)));
  }
  sidebarGrip.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    sidebarDrag={id:e.pointerId,x:e.clientX,w:explore.offsetWidth};
    sidebarGrip.setPointerCapture(e.pointerId);e.preventDefault();
  });
  sidebarGrip.addEventListener('pointermove',e=>{
    if(sidebarDrag?.id===e.pointerId)resizeExplore(sidebarDrag.w+e.clientX-sidebarDrag.x);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])sidebarGrip.addEventListener(type,()=>{sidebarDrag=null;});
  sidebarGrip.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();resizeExplore(explore.offsetWidth+(e.key==='ArrowRight'?16:-16));
  });
  window.addEventListener('resize',()=>{if(explore.style.getPropertyValue('--explore-width')&&!mobile.matches)resizeExplore(parseFloat(explore.style.getPropertyValue('--explore-width')));});

  const about = byId('about');
  const category = byId('category');
  const polity = byId('polity');
  const personFilter = byId('person-filter');
  const region = byId('region');
  const battleOnly=byId("battle-only");
  byId('battle-filter-label').hidden=true;
  battleOnly.onchange=()=>setBrowseMode(battleOnly.checked?'wars':'events');
  const facets = [category, polity, personFilter, region];
  const types = byId('source-filters');

  const linked = catalog.eventIndex.get(params.get('event'));
  const linkedPerson = catalog.personIndex.get(params.get('person'));
  const linkedPlace = catalog.gazetteer.places.get(params.get('place'));
  catalog.importedPlaces=[];
  let matchedPlaces=[], placeLimit=48;
  const placeQuery=byId('place-query'), placeSource=byId('place-source'), placeLevel=byId('place-level'), placeStatus=byId('place-status');
  const placeParents = new Map(catalog.places.map(place=>[place.id,place]));
  const sceneGroups = new Map(groupPlaceRows(catalog.places).filter(group=>group.children.length).map(group=>[group.parent.id,group.children]));
  const mentionsIds=new Set(catalog.gazetteer.indexedNames.map(place=>place.id));
  let sourceType = config.literary ? 'literary' : '';
  document.body.classList.remove('atlas-home');
  let shown=[],inRange=[];
  state.selection = linked ? {kind:'event', data:linked} : linkedPerson ? {kind:'person', data:linkedPerson} :
    linkedPlace ? {kind:'ancient', data:linkedPlace} : null;
  const activeStage=historyStages.find(stage=>stage.id===config.id);
  const chapterLimit = byId('chapter-limit');
  const getArchive=()=>config.wars?archiveIndex(catalog):null;
  const expandedWarMaps=new Set();
  let activeWarMapContext=null;
  const embeddedWarMap=novel&&params.get('embed')==='war-map';
  document.body.classList.toggle('war-map-embed',embeddedWarMap);
  const warNav=byId('war-archive-nav');
  if(novel){
    warNav.hidden=false;
    byId('battle-filter-copy').textContent='显示战役地图';
  }
  if (catalog.world) {
    byId('explore-title').textContent = '绍宋纪事';
    topic.querySelector('[value=events]').textContent='剧情事件';
    byId('place-source').parentElement.hidden=true;
    byId('place-level').parentElement.hidden=true;
    byId('place-status').parentElement.hidden=true;
    document.querySelector('.private-import').hidden=true;
    byId('about-geography').hidden=true;
    byId('about-attribution').hidden=true;
    byId('ancient-search').textContent='地点';
    byId('historical-places-layer').parentElement.hidden=true;
    chapterLimit.hidden = false;
    chapterLimit.append(new Option('全部已录章回',''));
    const groups = new Map();
    for (const chapter of catalog.chapters) {
      const volume = chapter.volume ?? 1;
      if (!groups.has(volume)) {
        const group = element('optgroup');
        group.label = `第${volume}卷`;
        groups.set(volume, group);
        chapterLimit.append(group);
      }
      groups.get(volume).append(new Option(chapter.title ?? chapter.reference.label, String(chapter.number)));
    }
    byId('open-chapters').hidden = true;
    byId('open-chapters').onclick = () => {
      byId('chapter-index-title').parentElement.open = true;
      about.showModal();
      byId('chapter-index-title').scrollIntoView({block:'start'});
    };
    const through=Number(params.get('through'));
    if(Number.isInteger(through)&&through>0){
      const available=catalog.chapters.filter(chapter=>chapter.number<=through).at(-1)?.number;
      if(available)chapterLimit.value=String(available);
    }
    function syncArchiveProgress(){
      catalog.chapterLimit=Number(chapterLimit.value);
      warNav.querySelector('a').href=archiveHref(null,null,catalog.chapterLimit);
    }
    syncArchiveProgress();
    chapterLimit.onchange = () => { map.clearBattle();syncArchiveProgress();state.chapter=null;state.selection=null;applyFilters();syncRoute(); };
  }
  const corpusNav = byId('stage-source-nav');
  corpusNav.hidden = !activeStage?.source;
  if (activeStage?.source) {
    corpusNav.textContent = activeStage.source.label;
    corpusNav.href = activeStage.source.href;
  }
  byId('atlas-years').textContent = `公元 ${catalog.periods[0].startYear}—${catalog.periods.at(-1).endYear} 年`;

  const map = mountMap({
    modern:catalog.modern,
    people:catalog.people,
    historicalPlaces:catalog.gazetteer.reviewed,
    prepareBattle:catalog.prepareBattle,
    onMapState(change){Object.assign(state,change);if('battle' in change){state.panels.battle=Boolean(change.battle);document.body.classList.toggle('in-battle',state.panels.battle);if(change.battle)timeline?.stop();syncRoute();}},
    scenePlaces:novel?catalog.places:[],
    chapterLabel:novel?event=>novelChapter(event,catalog):undefined,
    archiveNavigation:config.wars?key=>mapArchiveNavigation(getArchive(),key,{
      warId:activeWarMapContext?.warId??params.get('war'),
      campaignId:activeWarMapContext?.campaignId??params.get('campaign'),
      limit:catalog.chapterLimit,embed:embeddedWarMap,withinMap:activeWarMapContext!==null,
      visibleIds:activeWarMapContext?new Set(shown.map(event=>event.id)):undefined,
    }):undefined,
    onPlace(place, events) {
      if (sceneGroups.has(place.id) || battleForPlace(shown,place.id)) select('ancient',place);
      else if (events.length === 1) chooseEvent(events[0]);
      else select('ancient', place);
    },
    onCluster(groups) { select('cluster', groups.map(group => group.place)); },
    onEmpty({lat, lng}, name) {
      if (name) { select('point', {lat, lon:lng, name}); return; }
      select(null);
      return false;
    },
  });

  function openBattle(event,context=null) {
    if(!shown.some(e=>e.id===event.id))return;
    activeWarMapContext=context;
    const saved=state.selection, wasOpen=!explore.hidden, scroll=detailBody.scrollTop;
    const list=byId('event-list'), listScroll=list.scrollTop;
    select(null);setExplore(false);
    map.showBattle(event,state.mode==='overview'?inRange:shown,()=>{
      activeWarMapContext=null;
      setExplore(wasOpen);state.selection=saved;refreshDetail();markSelected();refreshMap();
      detailBody.scrollTop=scroll;list.scrollTop=listScroll;syncRoute();
    });
  }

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
    renderDetail(selected,catalog,shown,event=>chooseEvent(event,true),choosePlace,openBattle);
    detailBody.scrollTop=before;floatingDetail.clamp();
  }

  function refreshMap() {
    const activePlace = state.selection?.kind === 'event' ? state.selection.data.placeId : state.selection?.kind === 'ancient' ? state.selection.data.id : '';
    if(state.mode==='places') {
      timeline?.setRecords(shown);
      map.setHistoricalPlaces(matchedPlaces,true);
      map.setEvents([],activePlace);
    } else {
      map.setHistoricalPlaces(catalog.gazetteer.reviewed);
      let mapEvents=shown;
      if(state.selection?.kind==='person')mapEvents=shown.filter(e=>e.personIds.includes(state.selection.data.id));
      if(state.selection?.kind==='war'){
        const ids=new Set(state.selection.data.events.map(e=>e.id));
        mapEvents=shown.filter(e=>ids.has(e.id));
      }
      timeline?.setRecords(mapEvents);
      map.setEvents(mapEvents,activePlace);
    }
  }

  function markSelected() {
    for (const row of byId('event-list').children) {
      if (row.dataset.eventId) row.setAttribute('aria-current', String(state.selection?.kind === 'event' && row.dataset.eventId === state.selection.data.id));
      if (row.dataset.battleKey) row.setAttribute('aria-current',String(state.selection?.kind==='event'&&battleKey(state.selection.data)===row.dataset.battleKey));
      if (row.dataset.placeId) row.setAttribute('aria-current', String(state.selection?.kind==='ancient'&&row.dataset.placeId===state.selection.data.id));
    }
  }

  function select(kind, data) {
    if(kind) map.clearBattle();
    state.selection = kind && {kind, data};state.panels.detail=Boolean(kind);
    if (!['modern', 'point'].includes(kind)) map.clearSelectionPoint();
    refreshDetail();
    detailBody.scrollTop = 0;
    markSelected();
    refreshMap();syncRoute();
  }

  function chooseEvent(event, focus = false) {
    if(!['events','overview','chapters'].includes(state.mode))setBrowseMode('events');
    if (mobile.matches) setExplore(false);
    select('event', event);
    if (focus) map.focusPlace(event.place);
  }

  function choosePlace(place) {
    if(state.mode!=='places')setBrowseMode('places');
    if(!validPlaceAtTime(place,state.time))timeline.reset();
    if(!matchedPlaces.some(item=>item.id===place.id)){
      placeQuery.value=placeSource.value=placeLevel.value=placeStatus.value='';
      placeLimit=48;applyFilters();
    }
    if(mobile.matches)setExplore(false);
    select('ancient',place);
    if(sceneGroups.has(place.id)) map.fitPlaces([place,...sceneGroups.get(place.id)]);
    else map.focusPlace(place);
  }
  function renderPlaceList() {
    const list=byId('event-list');
    list.replaceChildren();
    const count=matchedPlaces.filter(place=>place.anchor).length;
    byId('event-count').textContent=novel?`${matchedPlaces.length} 处`:`${matchedPlaces.length} 条 · ${count} 有候选点`;
    if(!matchedPlaces.length)list.append(element('p','empty','当前筛选暂无地名。'));
    const groups=groupPlaceRows(matchedPlaces,catalog.places.concat(catalog.gazetteer.indexedNames,catalog.importedPlaces));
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
      more.type='button';more.onclick=()=>{placeLimit+=48;renderPlaceList();markSelected();};
      list.append(more);
    }
  }
  function filterPlaces(){
    return [...catalog.places,...catalog.gazetteer.indexedNames,...catalog.importedPlaces].filter(place=>{
      const source=place.localPlace?'localPlace':mentionsIds.has(place.id)?'mentions':'public';
      return validPlaceAtTime(place,state.time)&&matchesPlaceQuery(place,placeQuery.value,placeParents.get(place.parentPlaceId))&&
        (!placeSource.value||placeSource.value===source)&&(!placeLevel.value||placeLevel.value===placeLayer(place))&&
        (!placeStatus.value||(placeStatus.value==='mapped')===Boolean(place.anchor));
    }).sort((a,b)=>a.ancientName.localeCompare(b.ancientName,'zh-CN')||
      (a.localPlace?.startYear??0)-(b.localPlace?.startYear??0));
  }
  function syncTopic(){
    const mode=state.mode;
    topic.value=mode;
    byId('event-controls').hidden=mode!=='events';
    byId('place-controls').hidden=mode!=='places';
    topicQuery.hidden=!['events','people','chapters','wars'].includes(mode);
    byId('world-polities').hidden=mode!=='overview';
    byId('explore-title').textContent=config.label;
    byId('event-list-label').textContent=mode==='places'?'地名记录':'事件';
    battleOnly.checked=mode==='wars';
  }
  function setBrowseMode(mode){
    state.mode=mode;state.chapter=null;state.selection=null;
    map.clearBattle();page=1;placeLimit=pageSize;
    topicQuery.value='';syncTopic();applyFilters();syncRoute();
  }
  function more(total){
    if(page*pageSize>=total)return;
    const button=element('button','filter list-more','显示更多');
    button.onclick=()=>{page++;applyFilters();};
    eventList.append(button);
  }
  function topicRow(title,hint,choose){
    const button=element('button','event-row place-row');
    const copy=element('span');
    copy.append(element('strong','',title),element('small','',hint));
    button.append(copy,icon('chevron'));button.onclick=choose;
    eventList.append(button);
  }
  function showChapter(chapter){
    state.chapter=chapter.sourceId;page=1;state.selection=null;
    topicQuery.value='';applyFilters();syncRoute();
  }

  function renderFilters() {
    for (const button of types.children) button.setAttribute('aria-pressed', String(button.dataset.sourceType === sourceType));
  }

  function applyFilters() {
    syncListDisclosure();
    syncPersonOptions();
    shown = catalog.events.filter(event => matchesTime(event, state.time) &&
      (state.mode!=='wars'||(config.wars?hasBattle(event,{includeArchiveMaps:true}):['战事','军事行动','军事部署'].includes(event.category))) &&
      (!chapterLimit.value || event.chapter <= Number(chapterLimit.value)) &&
      (!sourceType || event.kind === sourceType) && (!category.value || event.category === category.value) &&
      (!polity.value || event.polityIds.includes(polity.value)) &&
      (!personFilter.value || event.personIds.includes(personFilter.value)) &&
      (!region.value || event.place.region === region.value));
    inRange=shown;
    const query=topicQuery.value.trim().toLocaleLowerCase();
    const matches=text=>!query||String(text??'').toLocaleLowerCase().includes(query);
    if(state.mode==='chapters')shown=shown.filter(isLiterary);
    const chapter=state.mode==='chapters'&&catalog.chapters.find(c=>c.sourceId===state.chapter);
    if(chapter)shown=shown.filter(e=>e.sourceIds?.includes(chapter.sourceId));
    if((state.mode==='events'||state.mode==='wars'&&!config.wars)&&query)shown=shown.filter(e=>matches(e.title));
    if(state.mode==='overview'){
      const candidates=shown.filter(e=>featured.has(e.id));
      shown=candidates.length?candidates:shown.filter(e=>e.place.anchor).slice(0,6);
    }
    if(state.mode==='people'){
      const ids=new Set(shown.flatMap(e=>e.personIds));
      const allDates=state.time.start<=catalog.periods[0].startYear&&state.time.end>=catalog.periods.at(-1).endYear&&!catalog.chapterLimit&&!personFilter.value&&!polity.value;
      const rows=sortedPeople.filter(p=>(ids.has(p.id)||allDates)&&[p.name,...p.aliases].some(matches));
      shown=shown.filter(e=>e.people.some(p=>[p.name,...p.aliases].some(matches)));
      byId('event-list-label').textContent='人物档案';byId('event-count').textContent=rows.length+' 人';
      eventList.replaceChildren();
      if(!eventList.hidden){
        for(const p of rows.slice(0,page*pageSize))topicRow(p.name,p.aliases.join(' · '),()=>{
          select('person',p);if(mobile.matches)setExplore(false);
          map.fitPlaces(shown.filter(e=>e.personIds.includes(p.id)).map(e=>e.place));
        });
        more(rows.length);
      }
      markSelected();refreshDetail();refreshMap();return;
    }
    if(state.mode==='chapters'&&!chapter){
      const sourceIds=new Set(shown.flatMap(e=>e.sourceIds??[]));
      const rows=catalog.chapters.filter(c=>sourceIds.has(c.sourceId)&&matches(c.reference.label));
      const matchingSources=new Set(rows.map(c=>c.sourceId));
      shown=shown.filter(e=>e.sourceIds?.some(id=>matchingSources.has(id)));
      byId('event-list-label').textContent='文学章回';byId('event-count').textContent=rows.length+' 章';
      eventList.replaceChildren();
      if(!eventList.hidden){
        for(const c of rows.slice(0,page*pageSize))topicRow(c.title??c.reference.label,c.volume?'第'+c.volume+'卷':'',()=>showChapter(c));
        more(rows.length);
      }
      refreshDetail();refreshMap();return;
    }
    if(state.mode==='places'){
      matchedPlaces=filterPlaces();
      if(!eventList.hidden)renderPlaceList();renderFilters();markSelected();refreshDetail();refreshMap();return;
    }
    if(state.mode==='wars'&&config.wars){
      if(query)shown=shown.filter(e=>matches(e.title)||matches(e.place.ancientName)||battleOptions(e).some(b=>matches(battleName(b)))||getArchive()?.forEvent(e.id).some(r=>matches(r.war.name)||r.matches.some(c=>matches(c.name))));
      byId('event-list-label').textContent='战争索引';
      const archive=getArchive();
      const count=renderWarMapDirectory(eventList,shown,{archive,expanded:expandedWarMaps,openBattle,
        selectWar:id=>{const war=archive.wars.get(id);select('war',war);if(mobile.matches)setExplore(false);}});
      byId('event-count').textContent=count+' 个专题';
      renderFilters();markSelected();refreshDetail();refreshMap();return;
    }
    byId('event-list-label').textContent=novel?'剧情事件':'历史记录';
    if(state.mode==='wars')byId('event-list-label').textContent='军事事件';
    if(state.mode==='overview')byId('event-list-label').textContent='代表事件';
    if(chapter)byId('event-list-label').textContent=chapter.title??chapter.reference.label;
    const list = byId('event-list');
    list.replaceChildren();
    const mapped = new Set(shown.filter(event => event.place.anchor).map(event => event.placeId)).size;
    const unlocated = shown.filter(event => !event.place.anchor).length;
    byId('event-count').textContent = novel?`${shown.length} 条 · ${mapped} 地`:`${shown.length} 条 · ${mapped} 地${unlocated ? ` · ${unlocated} 条待定位` : ''}`;
    if(chapter){
      const back=element('button','text-button','‹ 全部章回');back.onclick=()=>setBrowseMode('chapters');list.append(back);
    }
    if (!shown.length) list.append(element('p','empty','当前筛选条件下暂无记录。'));
    for (const event of list.hidden?[]:shown.slice(0,page*pageSize)) {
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
      row.onclick = () => chooseEvent(event, true);
      list.append(row);
    }
    if(!list.hidden)more(shown.length);
    renderFilters();
    markSelected();
    refreshDetail();
    refreshMap();
  }

  types.hidden=novel;
  for (const [type,label] of novel?[]:[['','全部史料'],['historical','历史文献'],['literary','文学演义']]) {
    const button = element('button', 'filter', label);
    button.type = 'button';
    button.dataset.sourceType = type;
    button.onclick = () => {
      sourceType = type;
      applyFilters();
    };
    types.append(button);
  }
  function fillOptions(select, options) {
    for (const [id,label] of options) {
      const option = element('option','',label);
      option.value = id;
      select.append(option);
    }
    select.onchange = applyFilters;
  }
  const identicalOptions = values => [...new Set(values)].map(value => [value,value]);
  fillOptions(category, identicalOptions(catalog.events.map(event => event.category)));
  fillOptions(region, identicalOptions(catalog.places.map(place => place.region)));
  fillOptions(polity, catalog.polities.map(value => [value.id,value.label]));
  const sortedPeople=[...catalog.people].sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
  const peopleByPolity=new Map();
  for(const event of catalog.events)for(const id of event.polityIds){
    if(!peopleByPolity.has(id))peopleByPolity.set(id,new Set());
    for(const personId of event.personIds)peopleByPolity.get(id).add(personId);
  }
  let lastPersonPolity=null;
  function syncPersonOptions(){
    if(lastPersonPolity===polity.value)return;
    lastPersonPolity=polity.value;
    const previous=personFilter.value;
    const allowed=polity.value?(peopleByPolity.get(polity.value)??new Set()):null;
    personFilter.replaceChildren(new Option('全部人物',''));
    fillOptions(personFilter,sortedPeople.filter(p=>!allowed||allowed.has(p.id)).map(p=>[p.id,p.name]));
    personFilter.value=(!allowed||allowed.has(previous))?previous:'';
    if(personFilter.selectedIndex<0)personFilter.value='';
  }
  syncPersonOptions();
  byId('clear-facets').onclick = () => {
    for (const facet of facets) facet.value = '';
    battleOnly.checked=false;
    sourceType = '';
    applyFilters();
  };
  if (linkedPerson) {
    personFilter.value = linkedPerson.id;
    byId('extra-filters').open = true;
  }

  syncTopic();
  timeline = mountTimeline(catalog, range => {
    state.time = range;
    map.setTime(range);
    applyFilters();
  },undefined,undefined,open=>{state.panels.timeline=open;});
  byId('history-toggle').hidden=true;
  topic.onchange=()=>{for(const facet of facets)facet.value='';sourceType=config.literary?'literary':'';setBrowseMode(topic.value);};
  topicQuery.oninput=()=>{page=1;applyFilters();};
  const polities=byId('world-polities');
  for(const p of catalog.polities){
    const button=element('button','text-button',p.label);
    button.onclick=()=>{polity.value=p.id;setBrowseMode('events');};
    polities.append(button);
  }
  placeQuery.oninput=()=>{placeLimit=48;if(placeQuery.value.trim())listExpanded.places=true;applyFilters();};
  for(const field of [placeSource,placeLevel,placeStatus])field.onchange=()=>{placeLimit=48;applyFilters();};
  const localPlaceFile=byId('localPlace-file'), localPlaceButton=byId('import-localPlace'), localPlaceStatus=byId('localPlace-status');
  localPlaceButton.onclick=()=>localPlaceFile.click();
  localPlaceFile.onchange=async()=>{
    const file=localPlaceFile.files?.[0];
    if(!file)return;
    localPlaceButton.disabled=true;
    localPlaceStatus.textContent='正在读取本地文件…';
    try {
      if(file.size>15*1024*1024)throw Error('文件过大，请选择转换脚本生成的三国时期 CSV。');
      const data=importLocalPlaces(await file.text(),catalog.periods[0].startYear,catalog.periods.at(-1).endYear);
      catalog.importedPlaces=data;
      state.selection=null;
      placeQuery.value=placeLevel.value=placeStatus.value='';
      placeSource.value='localPlace';
      byId('clear-localPlace').hidden=false;
      map.useRelief();
      timeline.reset();setBrowseMode('places');
      localPlaceStatus.textContent=`已载入 ${data.length} 条私有记录；${data.filter(p=>p.anchor).length} 条可作为地图候选点。未上传文件。`;
    } catch (error) {
      localPlaceStatus.textContent=`读取失败：${error.message}${catalog.importedPlaces.length?'（保留上次载入的数据）':''}`;
    } finally {localPlaceButton.disabled=false;localPlaceFile.value='';}
  };
  byId('clear-localPlace').onclick=()=>{
    catalog.importedPlaces=[];
    if(state.selection?.data?.localPlace)state.selection=null;
    if(state.selection?.kind==='cluster')state.selection=null;
    byId('clear-localPlace').hidden=true;
    localPlaceStatus.textContent='已卸载私有数据。选择 CSV 可以重新载入。';
    if(placeSource.value==='localPlace')placeSource.value='';
    applyFilters();
  };

  function allowResult(predicate) {
    if (shown.some(predicate) || !catalog.events.some(predicate)) return;
    sourceType = '';
    for (const facet of facets) facet.value = '';
    battleOnly.checked=false;
    timeline.reset();
  }

  mountSearch(catalog, result => {
    const {kind, data} = result;
    if(result.href){location.assign(new URL(result.href,location.href));return;}
    if (mobile.matches) setExplore(false);
    if (kind === 'modern') {
      select(kind, data);
      map.focusModern(data);
      return;
    }
    if (kind === 'event') {
      allowResult(event => event.id === data.id);
      if(!shown.includes(data))setBrowseMode('events');
      chooseEvent(data, true);
      return;
    }
    if (kind === 'person') {
      allowResult(event => event.personIds.includes(data.id));
      setBrowseMode('people');select(kind, data);
      return;
    }
    choosePlace(data);
  },async(q,scope)=>{
    if(!scope && !catalog.textIndex)catalog.textIndex=new Map(await catalog.loadText());
    const local=searchCatalog(catalog,q,scope);
    const global=(await globalResults(q,scope,worlds)).filter(r=>r.worldId!==config.id &&
      !local.some(l=>l.kind===r.kind&&l.data.id===r.data.id));
    return [...local,...global.slice(0,6)];
  });

  function setExplore(open) {
    explore.hidden = !open;
    const reopen = byId('reopen-explore');
    reopen.hidden = open;state.panels.explore=open;
    reopen.setAttribute('aria-expanded', String(open));
    byId('reopen-explore-label').textContent = config.label+'专题';
    byId('toggle-explore').setAttribute('aria-expanded', String(open));
    if (!open && explore.contains(document.activeElement)) byId('toggle-explore').focus();
  }

  setExplore(!mobile.matches);
  mobile.addEventListener('change',event=>{setExplore(!event.matches);floatingDetail.clamp();});
  byId('toggle-explore').onclick = () => { setExplore(explore.hidden); };
  byId('close-explore').onclick = () => { setExplore(false); if (!byId('reopen-explore').hidden) byId('reopen-explore').focus(); };
  byId('reopen-explore').onclick = () => { setExplore(true); byId('close-explore').focus(); };
  byId('close-detail').onclick = () => {
    select(null);
    byId('map').focus({preventScroll:true});
  };
  byId('open-about').onclick = () => about.showModal();
  byId('catalog-about').textContent = catalog.world ? `《绍宋》已收录 ${catalog.chapters.length} 章、${catalog.events.length} 条事件。` : `三国数据库收录 ${catalog.historicalEvents.length} 条历史事件与 ${catalog.stories.length} 条文学故事。年代未详的条目可从搜索、人物档案及《三国志》文献目录阅读。`;
  byId('stage-source-nav').hidden=!activeStage?.source;
  byId('chapter-index-title').parentElement.hidden=true;
  byId('battle-filter-label').hidden=true;
  byId('open-chapters').hidden=true;
  map.resetOverview();
  syncTopic();timeline.showOverview(false);
  byId('history-toggle').hidden=true;
  const modern=catalog.modern.find(p=>(p.id??p.name)===params.get('modern'));
  if(modern){select('modern',modern);map.focusModern(modern);}
  if (linked) map.focusPlace(linked.place);
  if (linkedPlace) map.focusPlace(linkedPlace);
  if (linkedPerson) map.fitPlaces(shown.filter(event => catalog.world === 'shaosong' || !isLiterary(event)).map(event => event.place));
  if(config.wars&&params.has('war')&&!params.has('battle')){
    const war=getArchive().wars.get(params.get('war'));
    if(war)select('war',war);
  }
  interactive=true;
  if(config.wars&&params.has('battle')){
    const archive=getArchive();
    const mapEntry=archive.maps.get(params.get('battle'));
    const visibleIds=new Set(shown.map(event=>event.id));
    const scenes=mapEntry?.events.filter(event=>visibleIds.has(event.id))??[];
    const scene=scenes.find(event=>event.id===params.get('event'))??scenes[0];
    if(scene)openBattle(scene);
    else{
      const message=byId('app-error');
      message.textContent='当前阅读进度没有可用的战事地图节点。';
      message.hidden=false;
    }
  }
}
