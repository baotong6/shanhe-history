import {renderDetail} from './components/detail.js';
import {mountMap} from './map/view.js';
import {mountSearch} from './search/view.js';
import {matchesTime} from './timeline/model.js';
import {mountTimeline} from './timeline/view.js';
import {byId, element, icon} from './utils/dom.js';
import {isLiterary, loadCatalog, SOURCE_TYPES, yearText} from './utils/catalog.js';

async function start() {
  const catalog = await loadCatalog();
  const mobile = matchMedia('(max-width: 760px)');
  const explore = byId('explore');
  const detail = byId('detail');
  const about = byId('about');
  const category = byId('category');
  const types = byId('source-filters');
  let sourceType = '';
  let shown = catalog.events;
  let time;
  let selection = mobile.matches ? null : {kind:'event', data:catalog.events.find(event => event.id === 'battle-red-cliffs')};

  const map = mountMap({
    modern:catalog.modern,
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
      (!sourceType || event.sourceType === sourceType) && (!category.value || event.category === category.value));
    const list = byId('event-list');
    list.replaceChildren();
    byId('event-count').textContent = `${shown.length} 条 · ${new Set(shown.map(event => event.placeId)).size} 地`;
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

  const sourceOptions = ['', ...SOURCE_TYPES.filter(type => catalog.events.some(event => event.sourceType === type))];
  for (const type of sourceOptions) {
    const button = element('button', 'filter', type || '全部史料');
    button.type = 'button';
    button.dataset.sourceType = type;
    button.onclick = () => {
      sourceType = type;
      applyFilters();
    };
    types.append(button);
  }
  for (const type of new Set(catalog.events.map(event => event.category))) {
    category.append(element('option','',type));
  }
  category.onchange = applyFilters;

  const timeline = mountTimeline(catalog, state => {
    time = state;
    map.setTime(state);
    applyFilters();
  });

  function allowResult(predicate) {
    if (shown.some(predicate) || !catalog.events.some(predicate)) return;
    sourceType = '';
    category.value = '';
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
  map.resetOverview();
}

start().catch(error => {
  console.error(error);
  const message = byId('app-error');
  message.hidden = false;
  message.textContent = '地图或历史数据未加载。请通过本地 HTTP 服务预览，或刷新页面重试。';
});
