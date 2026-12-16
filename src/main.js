import {renderDetail} from './components/detail.js';
import {mountMap} from './map/view.js';
import {mountSearch} from './search/view.js';
import {matchesTime} from './timeline/model.js';
import {mountTimeline} from './timeline/view.js';
import {byId, element, icon} from './utils/dom.js';
import {isLiterary, loadCatalog, yearText} from './utils/catalog.js';
import {eventHref} from './utils/links.js';

async function start() {
  const catalog = await loadCatalog();
  const mobile = matchMedia('(max-width: 760px)');
  const explore = byId('explore');
  const detail = byId('detail');
  const about = byId('about');
  const category = byId('category');
  const polity = byId('polity');
  const personFilter = byId('person-filter');
  const region = byId('region');
  const facets = [category, polity, personFilter, region];
  const types = byId('source-filters');
  const params = new URLSearchParams(location.search);
  const linked = catalog.eventIndex.get(params.get('event'));
  const linkedPerson = catalog.personIndex.get(params.get('person'));
  const linkedPlace = catalog.gazetteer.places.get(params.get('place'));
  let sourceType = '';
  let shown = catalog.events;
  let time;
  let selection = linked ? {kind:'event', data:linked} : linkedPerson ? {kind:'person', data:linkedPerson} :
    linkedPlace ? {kind:'ancient', data:linkedPlace} : mobile.matches ? null :
      {kind:'event', data:catalog.eventIndex.get('battle-red-cliffs')};
  byId('atlas-years').textContent = `公元 ${catalog.periods[0].startYear}—${catalog.periods.at(-1).endYear} 年`;

  const map = mountMap({
    modern:catalog.modern,
    historicalPlaces:catalog.gazetteer.reviewed,
    onPlace(place, events) {
      if (events.length === 1) chooseEvent(events[0]);
      else select('ancient', place);
    },
    onCluster(groups) { select('cluster', groups.map(group => group.place)); },
    onEmpty({lat, lng}, name) { select('point', {lat, lon:lng, name}); },
  });

  function refreshDetail() {
    const before = detail.scrollTop;
    renderDetail(selection, catalog, shown, event => chooseEvent(event, true));
    detail.scrollTop = before;
  }

  function refreshMap() {
    const activePlace = selection?.kind === 'event' ? selection.data.placeId : selection?.kind === 'ancient' ? selection.data.id : '';
    map.setEvents(shown, activePlace);
  }

  function markSelected() {
    for (const row of byId('event-list').children) {
      if (row.dataset.eventId) row.setAttribute('aria-current', String(selection?.kind === 'event' && row.dataset.eventId === selection.data.id));
    }
  }

  function select(kind, data) {
    selection = kind && {kind, data};
    if (!['modern', 'point'].includes(kind)) map.clearSelectionPoint();
    refreshDetail();
    detail.scrollTop = 0;
    markSelected();
    refreshMap();
  }

  function chooseEvent(event, focus = false) {
    if (mobile.matches) setExplore(false);
    select('event', event);
    if (focus) map.focusPlace(event.place);
  }

  function renderFilters() {
    for (const button of types.children) button.setAttribute('aria-pressed', String(button.dataset.sourceType === sourceType));
  }

  function applyFilters() {
    shown = catalog.events.filter(event => matchesTime(event, time) &&
      (!sourceType || event.kind === sourceType) && (!category.value || event.category === category.value) &&
      (!polity.value || event.polityIds.includes(polity.value)) &&
      (!personFilter.value || event.personIds.includes(personFilter.value)) &&
      (!region.value || event.place.region === region.value));
    const list = byId('event-list');
    list.replaceChildren();
    const mapped = new Set(shown.filter(event => event.place.anchor).map(event => event.placeId)).size;
    const unlocated = shown.filter(event => !event.place.anchor).length;
    byId('event-count').textContent = `${shown.length} 条 · ${mapped} 地${unlocated ? ` · ${unlocated} 条待定位` : ''}`;
    if (!shown.length) list.append(element('p','empty','当前筛选条件下暂无记录。'));
    for (const event of shown) {
      const row = element('button', `event-row${isLiterary(event) ? ' is-literary' : ''}`);
      row.type = 'button';
      row.dataset.eventId = event.id;
      const copy = element('span');
      copy.append(element('strong','',event.title), element('small','',`${event.place.ancientName} · ${event.sourceType}`));
      const year = element('time','',`${event.time.precision === 'approximate' ? '≈' : ''}${yearText(event.time.startYear)}`);
      row.append(year, copy, icon('chevron'));
      row.onclick = () => chooseEvent(event, true);
      list.append(row);
    }
    renderFilters();
    markSelected();
    refreshDetail();
    refreshMap();
  }

  for (const [type,label] of [['','全部史料'],['historical','历史文献'],['literary','文学演义']]) {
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
  fillOptions(personFilter, [...catalog.people].sort((a,b) => a.name.localeCompare(b.name,'zh-CN')).map(value => [value.id,value.name]));
  byId('clear-facets').onclick = () => {
    for (const facet of facets) facet.value = '';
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
  });

  function allowResult(predicate) {
    if (shown.some(predicate) || !catalog.events.some(predicate)) return;
    sourceType = '';
    for (const facet of facets) facet.value = '';
    timeline.reset();
  }

  mountSearch(catalog, result => {
    const {kind, data} = result;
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
    allowResult(event => event.placeId === data.id);
    select(kind, data);
    map.focusPlace(data);
  });

  function setExplore(open) {
    explore.hidden = !open;
    byId('toggle-explore').setAttribute('aria-expanded', String(open));
    if (!open && explore.contains(document.activeElement)) byId('toggle-explore').focus();
  }

  setExplore(!mobile.matches);
  mobile.onchange = event => setExplore(!event.matches);
  byId('toggle-explore').onclick = () => setExplore(explore.hidden);
  byId('close-explore').onclick = () => setExplore(false);
  byId('close-detail').onclick = () => {
    select(null);
    byId('map').focus({preventScroll:true});
  };
  byId('open-about').onclick = () => about.showModal();
  byId('catalog-about').textContent = `三国数据库收录 ${catalog.historicalEvents.length + catalog.sgz.facts.events.length} 条历史事件与 ${catalog.stories.length} 条文学故事。年代未详的条目可从搜索、人物档案及《三国志》文献目录阅读。`;
  for (const chapter of catalog.chapters) {
    const row = element('li');
    const link = element('a','',chapter.reference.label.replace('《三国演义》',''));
    link.href = chapter.reference.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    row.append(link);
    const tales = catalog.stories.filter(story => story.citations.some(citation => citation.sourceId === chapter.sourceId));
    for (const story of tales) {
      const detailLink = element('a','chapter-story',story.title);
      detailLink.href = eventHref(story.id);
      row.append(detailLink);
    }
    byId('chapter-list').append(row);
  }
  map.resetOverview();
  if (linked) map.focusPlace(linked.place);
  if (linkedPlace) map.focusPlace(linkedPlace);
  if (linkedPerson) map.fitPlaces(shown.filter(event => !isLiterary(event)).map(event => event.place));
}

start().catch(error => {
  console.error(error);
  const message = byId('app-error');
  message.hidden = false;
  message.textContent = '地图或历史数据未加载。请通过本地 HTTP 服务预览，或刷新页面重试。';
});
