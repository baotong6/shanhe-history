import {archiveHref, archiveIndex, mapArchiveNavigation} from './utils/wars.js';
import {battleForPlace, battleKey, hasBattle} from './map/battle.js';
import {renderBattleDirectory, renderWarMapDirectory} from './components/battle-directory.js';
import {renderDetail} from './components/detail.js';
import {mountFloatingPanel} from './components/floating-panel.js';
import {novelChapter} from './utils/novel.js';
import {mountMap} from './map/view.js';
import {mountSearch} from './search/view.js';
import {matchesTime} from './timeline/model.js';
import {mountTimeline} from './timeline/view.js';
import {historyStages} from './timeline/stages.js';
import {byId, element, icon} from './utils/dom.js';
import {isLiterary, loadCatalog, yearText} from './utils/catalog.js';
import {eventHref} from './utils/links.js';
import {importLocalPlaces, validPlaceAtTime, placeSubtitle, placeLayer} from './utils/local-places.js';
import {matchesPlaceQuery, groupPlaceRows, placeTitle} from './search/index.js';

async function start() {
  const catalog = await loadCatalog();
  const mobile = matchMedia('(max-width: 760px)');
  const explore = byId('explore');
  const detail=byId('detail');
  const detailBody=byId('detail-content');
  const floatingDetail=mountFloatingPanel({panel:detail,body:detailBody,handle:byId('detail-drag'),
    toggle:byId('toggle-detail'),collapsed:mobile.matches});
  const novel=catalog.world==='shaosong';
  document.body.classList.toggle('novel-world',novel);
  const listToggle=byId('toggle-event-list'), eventList=byId('event-list');
  const listExpanded={events:!novel,places:!novel,battles:true};
  const listMode=()=>browseMode==='places'?'places':battleOnly.checked?'battles':'events';
  function syncListDisclosure() {
    const expanded=listExpanded[listMode()];
    eventList.hidden=!expanded;
    listToggle.setAttribute('aria-expanded',String(expanded));
  }
  listToggle.onclick=()=>{
    const key=listMode();
    listExpanded[key]=!listExpanded[key];syncListDisclosure();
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
  byId("battle-filter-label").hidden=!catalog.events.some(hasBattle);
  battleOnly.onchange=applyFilters;
  const facets = [category, polity, personFilter, region];
  const types = byId('source-filters');
  const params = new URLSearchParams(location.search);
  const linked = catalog.eventIndex.get(params.get('event'));
  const linkedPerson = catalog.personIndex.get(params.get('person'));
  const linkedPlace = catalog.gazetteer.places.get(params.get('place'));
  catalog.importedPlaces=[];
  let browseMode=linkedPlace?'places':'events', matchedPlaces=[], placeLimit=100;
  const placeQuery=byId('place-query'), placeSource=byId('place-source'), placeLevel=byId('place-level'), placeStatus=byId('place-status');
  const placeParents = new Map(catalog.places.map(place=>[place.id,place]));
  const sceneGroups = new Map(groupPlaceRows(catalog.places).filter(group=>group.children.length).map(group=>[group.parent.id,group.children]));
  const mentionsIds=new Set(catalog.gazetteer.indexedNames.map(place=>place.id));
  let sourceType = params.get('literary') ? 'literary' : '';
  let home = !catalog.world && !linked && !linkedPerson && !linkedPlace && !params.has('literary') && !params.has('stage');
  document.body.classList.toggle('atlas-home', home);
  let shown = catalog.events;
  let time;
  let selection = linked ? {kind:'event', data:linked} : linkedPerson ? {kind:'person', data:linkedPerson} :
    linkedPlace ? {kind:'ancient', data:linkedPlace} : null;
  const activeStage = catalog.world ? null : historyStages.find(stage => stage.available);
  const chapterLimit = byId('chapter-limit');
  const archive=novel?archiveIndex(catalog):null;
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
    byId('mode-events').textContent='事件';
    byId('mode-places').textContent='地点';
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
    byId('open-chapters').hidden = false;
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
    chapterLimit.onchange = () => { syncArchiveProgress(); selection = null; applyFilters(); };
  }
  const corpusNav = byId('stage-source-nav');
  corpusNav.hidden = home || !activeStage?.source;
  if (activeStage?.source) {
    corpusNav.textContent = activeStage.source.label;
    corpusNav.href = activeStage.source.href;
  }
  byId('atlas-years').textContent = `公元 ${catalog.periods[0].startYear}—${catalog.periods.at(-1).endYear} 年`;

  const map = mountMap({
    modern:catalog.modern,
    people:catalog.people,
    historicalPlaces:home ? [] : catalog.gazetteer.reviewed,
    scenePlaces:novel?catalog.places:[],
    chapterLabel:novel?event=>novelChapter(event,catalog):undefined,
    archiveNavigation:archive?key=>mapArchiveNavigation(archive,key,{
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
    const saved=selection, wasOpen=!explore.hidden, scroll=detailBody.scrollTop;
    const list=byId('event-list'), listScroll=list.scrollTop;
    select(null);setExplore(false);
    map.showBattle(event,shown,()=>{
      activeWarMapContext=null;
      setExplore(wasOpen);selection=saved;refreshDetail();markSelected();refreshMap();
      detailBody.scrollTop=scroll;list.scrollTop=listScroll;
    });
  }

  function refreshDetail() {
    const before = detailBody.scrollTop;
    renderDetail(selection, catalog, shown, event => chooseEvent(event, true), choosePlace, openBattle);
    detailBody.scrollTop = before;
    floatingDetail.clamp();
  }

  function refreshMap() {
    if (home) { map.setHistoricalPlaces([]); map.setEvents([], ''); map.setTrajectory([]); return; }
    const activePlace = selection?.kind === 'event' ? selection.data.placeId : selection?.kind === 'ancient' ? selection.data.id : '';
    if(browseMode==='places') {
      map.setHistoricalPlaces(matchedPlaces,true);
      map.setEvents([],activePlace);
    } else {
      map.setHistoricalPlaces(catalog.gazetteer.reviewed);
      map.setEvents(shown, activePlace);
    }
  }

  function markSelected() {
    for (const row of byId('event-list').children) {
      if (row.dataset.eventId) row.setAttribute('aria-current', String(selection?.kind === 'event' && row.dataset.eventId === selection.data.id));
      if (row.dataset.battleKey) row.setAttribute('aria-current',String(selection?.kind==='event'&&battleKey(selection.data)===row.dataset.battleKey));
      if (row.dataset.placeId) row.setAttribute('aria-current', String(selection?.kind==='ancient'&&row.dataset.placeId===selection.data.id));
    }
  }

  function select(kind, data) {
    if(kind) map.clearBattle();
    selection = kind && {kind, data};
    if (!['modern', 'point'].includes(kind)) map.clearSelectionPoint();
    refreshDetail();
    detailBody.scrollTop = 0;
    markSelected();
    refreshMap();
  }

  function chooseEvent(event, focus = false) {
    if(browseMode!=='events')setBrowseMode('events');
    if (mobile.matches) setExplore(false);
    select('event', event);
    if (focus) map.focusPlace(event.place);
  }

  function choosePlace(place) {
    if(browseMode!=='places')setBrowseMode('places');
    if(!validPlaceAtTime(place,time))timeline.reset();
    if(!matchedPlaces.some(item=>item.id===place.id)){
      placeQuery.value=placeSource.value=placeLevel.value=placeStatus.value='';
      placeLimit=100;applyFilters();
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
      more.type='button';more.onclick=()=>{placeLimit+=100;renderPlaceList();markSelected();};
      list.append(more);
    }
  }
  function filterPlaces(){
    return [...catalog.places,...catalog.gazetteer.indexedNames,...catalog.importedPlaces].filter(place=>{
      const source=place.localPlace?'localPlace':mentionsIds.has(place.id)?'mentions':'public';
      return validPlaceAtTime(place,time)&&matchesPlaceQuery(place,placeQuery.value,placeParents.get(place.parentPlaceId))&&
        (!placeSource.value||placeSource.value===source)&&(!placeLevel.value||placeLevel.value===placeLayer(place))&&
        (!placeStatus.value||(placeStatus.value==='mapped')===Boolean(place.anchor));
    }).sort((a,b)=>a.ancientName.localeCompare(b.ancientName,'zh-CN')||
      (a.localPlace?.startYear??0)-(b.localPlace?.startYear??0));
  }
  function setBrowseMode(mode){
    browseMode=mode;
    placeLimit=100;
    byId('event-controls').hidden=mode==='places';
    byId('place-controls').hidden=mode!=='places';
    byId('mode-events').setAttribute('aria-pressed',String(mode==='events'));
    byId('mode-places').setAttribute('aria-pressed',String(mode==='places'));
    byId('explore-title').textContent=mode==='places'?(novel?'地点':'历史地名'):catalog.world?'绍宋纪事':'三国纪事';
    byId('event-list-label').textContent=mode==='places'?'地名记录':novel?'剧情事件':'历史记录';
    applyFilters();
  }

  function renderFilters() {
    for (const button of types.children) button.setAttribute('aria-pressed', String(button.dataset.sourceType === sourceType));
  }

  function applyFilters() {
    syncListDisclosure();
    syncPersonOptions();
    shown = catalog.events.filter(event => matchesTime(event, time) &&
      (!battleOnly.checked || hasBattle(event,{includeArchiveMaps:novel})) &&
      (!chapterLimit.value || event.chapter <= Number(chapterLimit.value)) &&
      (!sourceType || event.kind === sourceType) && (!category.value || event.category === category.value) &&
      (!polity.value || event.polityIds.includes(polity.value)) &&
      (!personFilter.value || event.personIds.includes(personFilter.value)) &&
      (!region.value || event.place.region === region.value));
    if(browseMode==='places'){
      matchedPlaces=filterPlaces();
      renderPlaceList();renderFilters();markSelected();refreshDetail();refreshMap();return;
    }
    if(battleOnly.checked){
      byId('event-list-label').textContent=novel?'战役地图':'局部战场';
      const count=novel?renderWarMapDirectory(byId('event-list'),shown,{
        archive,expanded:expandedWarMaps,openBattle,
      }):renderBattleDirectory(byId('event-list'),shown,{
        chapterLabel:event=>yearText(event.time.startYear),openBattle,
      });
      byId('event-count').textContent=novel?`${count} 个战争专题`:`${count} 个战场`;
      renderFilters();markSelected();refreshDetail();refreshMap();return;
    }
    byId('event-list-label').textContent=novel?'剧情事件':'历史记录';
    const list = byId('event-list');
    list.replaceChildren();
    const mapped = new Set(shown.filter(event => event.place.anchor).map(event => event.placeId)).size;
    const unlocated = shown.filter(event => !event.place.anchor).length;
    byId('event-count').textContent = novel?`${shown.length} 条 · ${mapped} 地`:`${shown.length} 条 · ${mapped} 地${unlocated ? ` · ${unlocated} 条待定位` : ''}`;
    if (!shown.length) list.append(element('p','empty','当前筛选条件下暂无记录。'));
    for (const event of shown) {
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

  const timeline = mountTimeline(catalog, state => {
    time = state;
    map.setTime(state);
    applyFilters();
  }, () => {
    for (const facet of facets) facet.value = '';
    battleOnly.checked=false;
    sourceType = 'literary';
    selection = null;
    setBrowseMode('events');
    applyFilters();
  }, open => {
    home = open;
    document.body.classList.toggle('atlas-home', open);
    corpusNav.hidden = open || !activeStage?.source;
    if (open) { selection = null; map.clearBattle(); map.clearSelectionPoint(); setExplore(false); map.resetOverview(); }
    else setExplore(!mobile.matches);
    refreshDetail(); refreshMap();
  });
  byId('mode-events').onclick=()=>setBrowseMode('events');
  byId('mode-places').onclick=()=>setBrowseMode('places');
  placeQuery.oninput=()=>{placeLimit=100;if(placeQuery.value.trim())listExpanded.places=true;applyFilters();};
  for(const field of [placeSource,placeLevel,placeStatus])field.onchange=()=>{placeLimit=100;applyFilters();};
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
      selection=null;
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
    if(selection?.data?.localPlace)selection=null;
    if(selection?.kind==='cluster')selection=null;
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
    if (home && kind !== 'modern') timeline.showOverview(false);
    if (mobile.matches) setExplore(false);
    if (kind === 'modern') {
      select(kind, data);
      map.focusModern(data);
      return;
    }
    if (kind === 'event') {
      allowResult(event => event.id === data.id);
      chooseEvent(data, true);
      return;
    }
    if (kind === 'person') {
      allowResult(event => event.personIds.includes(data.id));
      select(kind, data);
      return;
    }
    choosePlace(data);
  });

  function setExplore(open) {
    explore.hidden = !open;
    const reopen = byId('reopen-explore');
    reopen.hidden = open || home;
    reopen.setAttribute('aria-expanded', String(open));
    byId('reopen-explore-label').textContent = catalog.world ? '绍宋纪事' : '三国纪事';
    byId('toggle-explore').setAttribute('aria-expanded', String(open));
    if (!open && explore.contains(document.activeElement)) byId('toggle-explore').focus();
  }

  setExplore(!home && !mobile.matches);
  mobile.addEventListener('change',event=>{setExplore(!home && !event.matches);floatingDetail.clamp();});
  byId('toggle-explore').onclick = () => { if (home) timeline.showOverview(false); else setExplore(explore.hidden); };
  byId('close-explore').onclick = () => { setExplore(false); if (!byId('reopen-explore').hidden) byId('reopen-explore').focus(); };
  byId('reopen-explore').onclick = () => { setExplore(true); byId('close-explore').focus(); };
  byId('close-detail').onclick = () => {
    select(null);
    byId('map').focus({preventScroll:true});
  };
  byId('open-about').onclick = () => about.showModal();
  byId('catalog-about').textContent = catalog.world ? `《绍宋》已收录 ${catalog.chapters.length} 章、${catalog.events.length} 条事件。` : `三国数据库收录 ${catalog.historicalEvents.length + catalog.sgz.facts.events.length} 条历史事件与 ${catalog.stories.length} 条文学故事。年代未详的条目可从搜索、人物档案及《三国志》文献目录阅读。`;
  const chapterWork = catalog.chapters[0]?.reference;
  const chapterWorkTitle = chapterWork?.workTitle;
  byId('chapter-index-title').textContent = chapterWorkTitle ? `《${chapterWorkTitle}》章回索引` : '章回索引';
  const chapterLists = new Map();
  const chapterList = byId('chapter-list');
  if (catalog.world === 'shaosong') chapterList.classList.add('volume-index');
  for (const chapter of catalog.chapters) {
    let target = chapterList;
    if (catalog.world === 'shaosong') {
      const volume = chapter.volume ?? 1;
      if (!chapterLists.has(volume)) {
        const wrapper = element('li','chapter-volume');
        const disclosure = element('details');
        disclosure.open = chapterLists.size === 0;
        const count = catalog.chapters.filter(c => (c.volume ?? 1) === volume).length;
        disclosure.append(element('summary','',`第${volume}卷 · ${count}章`));
        const list = element('ol','volume-chapters');
        disclosure.append(list);
        wrapper.append(disclosure);
        chapterList.append(wrapper);
        chapterLists.set(volume,list);
      }
      target = chapterLists.get(volume);
    }
    const row = element('li');
    const link = element('a','',chapterWorkTitle ? chapter.reference.label.replace(`《${chapterWorkTitle}》`, '') : chapter.reference.label);
    if (chapter.reference.url) link.href = chapter.reference.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    row.append(link);
    const tales = catalog.stories.filter(story => story.citations.some(citation => citation.sourceId === chapter.sourceId));
    for (const story of tales) {
      const detailLink = element('a','chapter-story',story.title);
      detailLink.href = eventHref(story.id);
      row.append(detailLink);
    }
    target.append(row);
  }
  if (catalog.world === 'shaosong' && !chapterLists.has(2)) {
    chapterList.append(element('li','chapter-volume-pending','第2卷 · 待收录'));
  }
  map.resetOverview();
  timeline.showOverview(home);
  if(linkedPlace)setBrowseMode('places');
  if (linked) map.focusPlace(linked.place);
  if (linkedPlace) map.focusPlace(linkedPlace);
  if (linkedPerson) map.fitPlaces(shown.filter(event => catalog.world === 'shaosong' || !isLiterary(event)).map(event => event.place));
  if(archive&&params.has('battle')){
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

start().catch(error => {
  console.error(error);
  const message = byId('app-error');
  message.hidden = false;
  message.textContent = '地图或历史数据未加载。请通过本地 HTTP 服务预览，或刷新页面重试。';
});
