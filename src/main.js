import {associatedMapRecords, getActivities, getPersonItinerary, personMapRecords} from './utils/activities.js';
import {imperialEvent,overviewEvents} from '../data/novels/shaosong/overview.js';
import {shaosongTerritories} from '../data/novels/shaosong/territories.js';
import {loadWorld} from './atlas/world.js';
import {createAtlasState, shareState} from './atlas/state.js';
import {globalResults} from './atlas/search.js';
import {searchCatalog} from './search/index.js';
import {archiveHref, archiveIndex, mapArchiveNavigation} from './utils/wars.js';
import {battleForPlace, battleKey, battleOptions, battleName} from './map/battle.js';
import {renderWarMapDirectory} from './components/battle-directory.js';
import {createDetailController} from './components/detail-controller.js';
import {mountFloatingPanel} from './components/floating-panel.js';
import {novelChapter, novelDate} from './utils/novel-format.js';
import {mountMap} from './map/view.js';
import {mountSearch} from './search/view.js';
import {queryAtlasEvents,queryPlaces} from './atlas/query.js';
import {mountSidebarResize} from './components/sidebar-resize.js';
import {eventRow} from './components/event-row.js';
import {mountTimeline} from './timeline/view.js';
import {historyStages} from './timeline/stages.js';
import {byId, element, icon} from './utils/dom.js';
import {dateText, isLiterary} from './utils/date.js';
import {importLocalPlaces, nearbyPlaces, validPlaceAtTime} from './utils/local-places.js';
import {groupPlaceRows} from './search/index.js';
import {renderPlaceList as renderPlaceRows} from './components/place-list.js';

export async function startWorld(config,worlds) {
  const catalog=await loadWorld({config});
  const params=new URLSearchParams(location.search);
  const state=createAtlasState(config,params);
  let interactive=false, timeline;
  const syncRoute=()=>{if(interactive)shareState(state,catalog.chapterLimit);};
  const topic=byId('atlas-topic'), topicQuery=byId('topic-query');

  let page=1;
  const pageSize=48;
  const mobile = matchMedia('(max-width: 760px)');
  const explore = byId('explore');
  const detail=byId('detail');
  const detailBody=byId('detail-content');
  const floatingDetail=mountFloatingPanel({panel:detail,body:detailBody,handle:byId('detail-drag'),
    toggle:byId('toggle-detail'),collapsed:mobile.matches,onDragEnd:()=>map.revealSelection(),onExpand:open=>{state.panels.detailExpanded=open;}});
  const novel=catalog.world==='shaosong';
  document.body.classList.toggle('novel-world',novel);
  const listToggle=byId('toggle-event-list'), eventList=byId('event-list');
  const listExpanded=state.panels.listByTopic;
  function syncListDisclosure() {
    const expanded=listExpanded[state.mode];
    state.panels.list=expanded;
    eventList.hidden=!expanded;
    listToggle.setAttribute('aria-expanded',String(expanded));
  }
  listToggle.onclick=()=>{
    const key=state.mode;
    listExpanded[key]=!listExpanded[key];applyFilters();
  };
  mountSidebarResize(explore,byId('explore-resize'),mobile);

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
  const linkedPerson = catalog.personIndex.get(params.get('person')??state.routePerson);
  const routePerson = catalog.personIndex.get(state.routePerson);
  if(routePerson) {
    await catalog.hydrate('person',routePerson);
    state.routePerson=routePerson.id;
    byId('person-route-panel').hidden=false;
    byId('person-route-name').textContent=routePerson.name;
    const routeOptions=byId('toggle-route-options');
    routeOptions.onclick=()=>routeOptions.setAttribute('aria-expanded',String(routeOptions.getAttribute('aria-expanded')==='false'));
    byId('person-route-visible').onchange=()=>{
      state.routePerson=byId('person-route-visible').checked?routePerson.id:null;
      refreshMap();syncRoute();
    };
    byId('person-route-fit').onclick=()=>{
      byId('person-route-visible').checked=true;state.routePerson=routePerson.id;
      refreshMap();
      map.fitPlaces(getActivities(shown,routePerson.id).map(event=>event.place));
      syncRoute();
    };
  } else state.routePerson=null;
  const linkedPlace = catalog.gazetteer.places.get(params.get('place'));
  catalog.importedPlaces=[];
  let matchedPlaces=[], placeLimit=48, nearbyOrigin=null, nearestPlace=null;
  const nearbyControls=byId('nearby-controls'), nearbyResult=byId('nearby-result');
  function clearNearby(){
    nearbyOrigin=nearestPlace=null;
    nearbyControls.hidden=true;
    map.clearSelectionPoint();
  }
  byId('clear-nearby').onclick=()=>{clearNearby();applyFilters();};
  byId('nearest-place').onclick=()=>{
    const place=nearestPlace;
    if(place){clearNearby();applyFilters();choosePlace(place);}
  };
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
    corpusNav.querySelector('span').textContent = activeStage.source.label;
    corpusNav.setAttribute('aria-label', activeStage.source.label);
    corpusNav.title = activeStage.source.label;
    corpusNav.href = activeStage.source.href;
  }
  byId('atlas-years').textContent = `公元 ${catalog.periods[0].startYear}—${catalog.periods.at(-1).endYear} 年`;

  const historicalTerritories=config.id==='three-kingdoms';
  const boundaryProvider=historicalTerritories
    ? (await import('../data/history/three-kingdoms/territories.js')).threeKingdomsTerritories
    : novel ? shaosongTerritories : undefined;
  const territoryToggle=byId('kingdoms-territory-layer');
  territoryToggle.parentElement.hidden=!historicalTerritories;
  const showTerritories=()=>historicalTerritories
    ? territoryToggle.checked && ['overview','events'].includes(state.mode)
    : state.mode==='overview';
  territoryToggle.onchange=()=>map.setTerritoryVisible(showTerritories()&&!state.battle);
  const map = mountMap({
    modern:catalog.modern,selectionPanel:detail,
    boundaryProvider,
    people:catalog.people,
    historicalPlaces:catalog.gazetteer.reviewed,
    prepareBattle:catalog.prepareBattle,
    onMapState(change){Object.assign(state,change);if('battle' in change){state.panels.battle=Boolean(change.battle);document.body.classList.toggle('in-battle',state.panels.battle);if(change.battle){timeline?.stop();map.setPersonRoute([]);}byId('person-route-panel').hidden=!routePerson||Boolean(change.battle);map.setTerritoryVisible(showTerritories()&&!change.battle);syncRoute();}},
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
      else if (events.length === 1 && (novel || catalog.eventIndex.get(events[0].id)?.placeId === place.id)) chooseEvent(novel ? events[0] : catalog.eventIndex.get(events[0].id));
      else select('ancient', place);
    },
    onCluster(groups) { select('cluster', groups.map(group => group.place)); },
    onLocate(origin){
      nearbyOrigin=origin;
      placeQuery.value=placeSource.value=placeLevel.value=placeStatus.value='';
      listExpanded.places=true;
      setBrowseMode('places');
      if(!mobile.matches)setExplore(true);
      return nearbyResult.textContent;
    },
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

  const refreshDetail=createDetailController({state,catalog,detail,detailBody,floatingDetail,getShown:()=>shown,chooseEvent,choosePlace,openBattle});

  function refreshMap() {
    map.setTerritoryVisible(showTerritories()&&!state.battle);
    const imperialOverview=novel&&state.mode==='overview'&&!state.battle;
    map.setImperialPosition(imperialOverview?imperialEvent(catalog.events,state.time, catalog.chapterLimit):null);
    const activePlace = state.selection?.kind === 'event' ? state.selection.data.placeId : state.selection?.kind === 'ancient' ? state.selection.data.id : '';
    if(state.mode==='places') {
      timeline?.setRecords(shown);
      map.setHistoricalPlaces(matchedPlaces,true);
      map.setEvents([],activePlace);
    } else {
      map.setHistoricalPlaces(imperialOverview?[]:catalog.gazetteer.reviewed);
      let mapEvents=imperialOverview?overviewEvents(shown,state.time):shown;
      if(state.selection?.kind==='person')mapEvents=shown.filter(e=>e.personIds.includes(state.selection.data.id));
      if(state.selection?.kind==='war'&&state.mode!=='overview'){
        const ids=new Set(state.selection.data.events.map(e=>e.id));
        mapEvents=shown.filter(e=>ids.has(e.id));
      }
      timeline?.setRecords(imperialOverview?shown:mapEvents);
      const plotted = !novel && personFilter.value
        ? associatedMapRecords(catalog,mapEvents)
        : !novel && state.selection?.kind==='person'
          ? personMapRecords(catalog,state.selection.data.id,mapEvents) : mapEvents;
      map.setEvents(plotted,activePlace);
    }
    const activities=routePerson?getActivities(shown,routePerson.id):[];
    const itinerary=getPersonItinerary(activities,{novel});
    const routeShown=Boolean(state.routePerson)&&!state.battle&&state.mode!=='places';
    const when=event=>novel?novelDate(event)+' · '+novelChapter(event,catalog):dateText(event.activityTime??event.time);
    map.setPersonRoute(routeShown?itinerary.legs.map(leg=>({...leg,
      timeLabel:when(leg.from.events.at(-1))+' → '+when(leg.to.events[0]),
    })):[]);
    if(routePerson)byId('person-route-count').textContent=routeShown?
      `${itinerary.groups.length} 个时间节点 · ${itinerary.legs.length} 段连线`:'轨迹已隐藏';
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
    if (focus) map.focusPlace(event.place,true);
  }

  function choosePlace(place) {
    if(nearbyOrigin&&!matchedPlaces.some(item=>item.id===place.id)){clearNearby();applyFilters();}
    if(state.mode!=='places')setBrowseMode('places');
    if(!validPlaceAtTime(place,state.time))timeline.reset();
    if(!matchedPlaces.some(item=>item.id===place.id)){
      placeQuery.value=placeSource.value=placeLevel.value=placeStatus.value='';
      placeLimit=48;applyFilters();
    }
    if(mobile.matches)setExplore(false);
    select('ancient',place);
    if(sceneGroups.has(place.id)) map.fitPlaces([place,...sceneGroups.get(place.id)]);
    else map.focusPlace(place,true);
  }
  function renderPlaceList(){
    renderPlaceRows({matchedPlaces,catalog,novel,sceneGroups,mentionsIds,placeLimit,choosePlace,nearby:Boolean(nearbyOrigin),
      onMore:()=>{placeLimit+=48;renderPlaceList();markSelected();}});
  }
  function syncTopic(){
    const mode=state.mode;
    topic.value=mode;
    byId('event-controls').hidden=mode!=='events';
    byId('place-controls').hidden=mode!=='places';
    topicQuery.hidden=!['events','people','chapters','wars'].includes(mode);
    byId('world-polities-disclosure').hidden=mode!=='overview';
    explore.classList.toggle('overview-mode',mode==='overview');
    byId('explore-title').textContent=config.label;
    byId('event-list-label').textContent=mode==='places'?'地名记录':'事件';
    battleOnly.checked=mode==='wars';
  }
  function setBrowseMode(mode){
    if(mode!=='places'&&nearbyOrigin)clearNearby();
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
    shown=queryAtlasEvents(catalog,{time:state.time,mode:state.mode,warMaps:config.wars,
      through:Number(chapterLimit.value),source:sourceType,category:category.value,polity:polity.value,
      person:personFilter.value,region:region.value});
    inRange=shown;
    renderTopic();
    renderFilters();
    markSelected();
    refreshDetail();
    refreshMap();
  }

  function renderTopic(){
    const query=topicQuery.value.trim().toLocaleLowerCase();
    const matches=text=>!query||String(text??'').toLocaleLowerCase().includes(query);
    if(state.mode==='chapters')shown=shown.filter(isLiterary);
    const chapter=state.mode==='chapters'&&catalog.chapters.find(c=>c.sourceId===state.chapter);
    if(chapter)shown=shown.filter(e=>e.sourceIds?.includes(chapter.sourceId));
    if((state.mode==='events'||state.mode==='wars'&&!config.wars)&&query)shown=shown.filter(e=>matches(e.title));
    if(state.mode==='overview'){
      const eligible=new Map(shown.map(e=>[e.id,e]));
      const archive=getArchive();
      const rows=(config.overview??[]).flatMap(entry=>{
        const event=eligible.get(entry.eventId);
        const war=entry.warId?archive?.wars.get(entry.warId):null;
        if(entry.warId&&!war)return [];
        const active=war?war.events.filter(e=>eligible.has(e.id)):[];
        if(!event&&!active.length)return [];
        return [{event:event??active[0],war,title:entry.title}];
      });
      shown=[...new Map(rows.map(row=>[row.event.id,row.event])).values()];
      byId('event-list-label').textContent='历史主线';
      byId('event-count').textContent=rows.length+' 项';
      eventList.replaceChildren();
      if(!eventList.hidden){
        if(!rows.length)eventList.append(element('p','empty','当前时间范围暂无已配置的主线节点。'));
        for(const {event,war,title} of rows){
          const start=war?.start?.time.startYear??event.time.startYear;
          const end=war?.end?.time.endYear??event.time.endYear;
          const years=start===end?String(start):`${start}—${end}`;
          topicRow(title??war?.name??event.title,`${years} · ${war?'战争专题':event.place.ancientName}`,()=>{
            if(war){select('war',war);floatingDetail.setCollapsed(false);if(mobile.matches)setExplore(false);}
            else chooseEvent(event,true);
          });
        }
      }
      return;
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
          if(!novel&&!config.literary){focusHistoricalPerson(p);if(mobile.matches)setExplore(false);return;}
          select('person',p);if(mobile.matches)setExplore(false);
          map.fitPlaces((novel?shown.filter(e=>e.personIds.includes(p.id)):personMapRecords(catalog,p.id,shown)).map(e=>e.place));
        });
        more(rows.length);
      }
      return;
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
      return;
    }
    if(state.mode==='places'){
      matchedPlaces=queryPlaces(catalog,{time:state.time,text:placeQuery.value,source:placeSource.value,
        level:placeLevel.value,status:placeStatus.value},placeParents,mentionsIds);
      if(nearbyOrigin){
        const result=nearbyPlaces(matchedPlaces,nearbyOrigin);
        matchedPlaces=result.within;
        const ids=new Set(matchedPlaces.map(place=>place.id));
        shown=shown.filter(event=>ids.has(event.placeId));
        nearestPlace=matchedPlaces.length?null:result.nearest;
        nearbyControls.hidden=false;
        byId('nearest-place').hidden=!nearestPlace;
        nearbyResult.textContent=result.message;
      }
      if(!eventList.hidden)renderPlaceList();
      return;
    }
    if(state.mode==='wars'&&config.wars){
      if(query)shown=shown.filter(e=>matches(e.title)||matches(e.place.ancientName)||battleOptions(e).some(b=>matches(battleName(b)))||getArchive()?.forEvent(e.id).some(r=>matches(r.war.name)||r.matches.some(c=>matches(c.name))));
      byId('event-list-label').textContent='战争索引';
      const archive=getArchive();
      const count=renderWarMapDirectory(eventList,shown,{archive,expanded:expandedWarMaps,openBattle,
        selectWar:id=>{const war=archive.wars.get(id);select('war',war);if(mobile.matches)setExplore(false);}});
      byId('event-count').textContent=count+' 个专题';
      return;
    }
    byId('event-list-label').textContent=novel?'剧情事件':'历史记录';
    if(state.mode==='wars')byId('event-list-label').textContent='军事事件';
    if(chapter)byId('event-list-label').textContent=chapter.title??chapter.reference.label;
    const list = byId('event-list');
    list.replaceChildren();
    const personGeography = !novel && Boolean(personFilter.value);
    const plotted = personGeography ? associatedMapRecords(catalog,shown) : shown.filter(event => event.place.anchor);
    const mapped = new Set(plotted.map(event => event.placeId)).size;
    const unlocated = shown.filter(event => !event.place.anchor).length;
    const undated = personGeography ? shown.filter(event=>!Number.isInteger(event.time.startYear)||!Number.isInteger(event.time.endYear)).length : 0;
    byId('event-count').textContent = novel?`${shown.length} 条 · ${mapped} 地`:`${shown.length} 条 · ${mapped} ${personGeography?'关联地点':'地'}${unlocated ? ` · ${unlocated} 条${personGeography?'主地点待考':'待定位'}` : ''}${undated ? ` · ${undated} 条年代未详` : ''}`;
    if(chapter){
      const back=element('button','text-button','‹ 全部章回');back.onclick=()=>setBrowseMode('chapters');list.append(back);
    }
    if (!shown.length) list.append(element('p','empty','当前筛选条件下暂无记录。'));
    for (const event of list.hidden?[]:shown.slice(0,page*pageSize)) {
      list.append(eventRow(event,catalog,novel,event=>chooseEvent(event,true),personGeography));
    }
    if(!list.hidden)more(shown.length);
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
  for(const event of !novel&&!config.literary?catalog.records:catalog.events)for(const id of event.polityIds){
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
    if(!novel&&!config.literary&&previous&&!personFilter.value&&state.selection?.kind==='person')state.selection=null;
    personFilter.onchange=()=>{
      if(state.selection?.kind==='person' && state.selection.data.id!==personFilter.value)state.selection=null;
      if(!novel&&!config.literary&&personFilter.value&&state.selection?.kind!=='person')state.selection=null;
      applyFilters();
      if(!novel && !config.literary && personFilter.value && ['events','people'].includes(state.mode)){
        // A newly selected person starts in the full-life view, not the default era.
        timeline?.reset();
        map.fitPlaces(associatedMapRecords(catalog,shown).map(e=>e.place));
      }
    };
    if(personFilter.selectedIndex<0)personFilter.value='';
  }
  syncPersonOptions();
  byId('clear-facets').onclick = () => {
    if(state.selection?.kind==='person')state.selection=null;
    for (const facet of facets) facet.value = '';
    battleOnly.checked=false;
    sourceType = '';
    applyFilters();
  };
  if (linkedPerson) {
    if(!novel&&!config.literary)sourceType='historical';
    personFilter.value = linkedPerson.id;
    byId('extra-filters').open = true;
  }

  syncTopic();
  const objectLink = ['event','id','person','place','modern','war','battle','chapter'].some(key=>params.has(key));
  timeline = mountTimeline(catalog, range => {
    state.time = range;
    map.setTime(range);
    applyFilters();
    syncRoute();
  },undefined,undefined,open=>{state.panels.timeline=open;},{defaultPeriod:!objectLink&&['overview','events'].includes(state.mode)?config.defaultPeriod:null,startAtBeginning:state.mode==='overview'&&!params.has('war')&&!params.has('modern'),at:params.get('at')});
  byId('history-toggle').hidden=true;
  topic.onchange=()=>{for(const facet of facets)facet.value='';sourceType=config.literary?'literary':'';setBrowseMode(topic.value);};
  topicQuery.oninput=()=>{page=1;applyFilters();};
  const polities=byId('world-polities');
  byId('world-polities-label').textContent=`政权与势力（${catalog.polities.length}）`;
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

  function focusHistoricalPerson(person){
    for(const facet of facets)facet.value='';
    sourceType='historical';
    syncPersonOptions();
    personFilter.value=person.id;
    byId('extra-filters').open=true;
    setBrowseMode('events');
    timeline.reset();
    select('person',person);
    map.fitPlaces(associatedMapRecords(catalog,shown).map(e=>e.place));
  }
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
      if(!novel&&!config.literary){focusHistoricalPerson(data);return;}
      allowResult(event => event.personIds.includes(data.id));
      setBrowseMode('people');select(kind, data);
      if(!novel)map.fitPlaces(personMapRecords(catalog,data.id,shown).map(e=>e.place));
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
  byId('catalog-about').textContent = catalog.world ? `《绍宋》已收录 ${catalog.chapters.length} 章、${catalog.events.length} 条事件。` : `三国数据库收录 ${catalog.historicalEvents.length} 条历史事件与 ${catalog.stories.length} 条文学故事。年代未详的条目可从完整人物筛选、搜索、人物档案及《三国志》文献目录阅读。`;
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
  if (linkedPerson) map.fitPlaces((novel?shown:config.literary?personMapRecords(catalog,linkedPerson.id,shown):associatedMapRecords(catalog,shown)).map(event => event.place));
  if (routePerson) map.fitPlaces(getActivities(shown,routePerson.id).map(event=>event.place));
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
