import {byId, element, icon} from '../utils/dom.js';
import {isLiterary, yearText} from '../utils/catalog.js';
import {historyStages, novelStages, stageRange} from './stages.js';
import {nearestHandle, nextPlaybackYear} from './model.js';

export function mountTimeline(catalog, onChange, onLiterary = () => {}, onOverview = () => {}) {
  const first = Math.min(...catalog.periods.map(period => period.startYear));
  const last = Math.max(...catalog.periods.map(period => period.endYear));
  const mode = byId('time-mode');
  const start = byId('year-start');
  const end = byId('year-end');
  const play = byId('play');
  const periods = byId('periods');
  const scrubber = byId('scrubber');
  const track = byId('time-track');
  const yearNumber = value => Number(value) || 1;
  const position = year => (year - first) / Math.max(1,last - first) * 100;
  const ticks = [first, 184, 200, 220, 240, 260, last].filter(year => year >= first && year <= last);
  let periodId = '';
  let timer;
  const toggle = byId('history-toggle');
  const overview = byId('history-overview');
  const local = byId('local-timeline');
  const options = mode.closest('.time-options');
  const collapseButton=byId('toggle-timeline');
  const timeline=collapseButton.closest('.timeline');
  let collapsed=matchMedia('(max-width: 760px)').matches;
  function syncVisibility() {
    timeline.classList.toggle('is-collapsed',collapsed);
    overview.hidden=collapsed||!overviewOpen;
    local.hidden=collapsed||overviewOpen;
    options.hidden=collapsed||overviewOpen;
    collapseButton.setAttribute('aria-expanded',String(!collapsed));
    collapseButton.textContent=collapsed?'展开 ▴':'收起 ▾';
  }
  function setCollapsed(value) {
    collapsed=Boolean(value);
    if(collapsed)stop();
    syncVisibility();
  }
  collapseButton.onclick=()=>setCollapsed(!collapsed);
  let overviewOpen = false;
  let overviewMode = catalog.world ? 'novels' : 'history';
  const historyButton = byId('overview-history');
  const novelsButton = byId('overview-novels');
  function renderOverview() {
    const novels = overviewMode === 'novels';
    historyButton.setAttribute('aria-pressed', String(!novels));
    novelsButton.setAttribute('aria-pressed', String(novels));
    byId('year-display').textContent = novels ? '历史小说 · 文学世界' : '中国历史 · 前770—1912年';
    byId('overview-note').textContent = novels ? '文学故事与正史分开收录 · 灰色专题待建设' : '选择已开放的历史阶段 · 灰色阶段待建设 · 各阶段为预设浏览范围';
    const stages = byId('history-stages');
    stages.replaceChildren();
    for (const stage of novels ? novelStages : historyStages) {
      const button = element('button', 'history-stage');
      const range = novels ? stage.setting : stageRange(stage);
      button.type = 'button';
      button.disabled = !stage.available;
      button.title = `${stage.label} · ${range}${stage.available ? '' : ' · 待建设'}`;
      button.append(element('strong', '', stage.label), element('small', '', range), element('small', 'stage-status', stage.available ? '当前开放' : '待建设'));
      if (stage.available) button.onclick = () => {
        if (stage.action === 'shaosong') { location.href = './?world=shaosong'; return; }
        if (catalog.world) { location.href = './' + (novels ? '?literary=1' : '?stage=three-kingdoms'); return; }
        showOverview(false);
        if (novels && stage.action === 'literary-filter') { reset(); onLiterary(); }
        toggle.focus();
      };
      stages.append(button);
    }
  }
  historyButton.onclick = () => { overviewMode = 'history'; renderOverview(); };
  novelsButton.onclick = () => { overviewMode = 'novels'; renderOverview(); };
  function showOverview(open) {
    stop();
    const wasOverview=overviewOpen;
    overviewOpen = open;
    // The landing overview is a navigation choice, not hidden on first entry.
    if(open)collapsed=false;
    else if(wasOverview&&matchMedia('(max-width: 760px)').matches)collapsed=true;
    syncVisibility();
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? '历史总览' : '历史总览 ↗';
    toggle.hidden = open;
    onOverview(open);
    if (open) renderOverview();
    else update();
  }
  toggle.onclick = () => showOverview(!overviewOpen);
  overview.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !toggle.hidden) { showOverview(false); toggle.focus(); }
  });

  for (const range of [start, end]) {
    range.min = first;
    range.max = last;
  }
  periods.style.gridTemplateColumns = catalog.periods.map(p => `minmax(0, ${p.endYear - p.startYear + 1}fr)`).join(' ');
  for (const period of catalog.periods) {
    const button = element('button', 'period', period.label);
    button.type = 'button';
    button.dataset.period = period.id;
    button.title = `${period.startYear}—${period.endYear} 年`;
    button.onclick = () => {
      if (periodId === period.id) return reset();
      stop();
      periodId = period.id;
      mode.value = 'range';
      start.value = period.startYear;
      end.value = period.endYear;
      update();
    };
    periods.append(button);
  }
  for (const year of new Set(ticks)) {
    const tick = element('span', year === 200 || year === 260 ? 'minor' : '', yearText(year));
    tick.style.left = `${position(year)}%`;
    byId('year-ticks').append(tick);
  }
  for (const event of catalog.events) {
    const length = position(event.time.endYear) - position(event.time.startYear);
    const dot = element('i', `time-event${isLiterary(event) ? ' literary' : ''}${length > 0 ? ` time-span ${event.time.kind}` : ''}`);
    if (event.time.inferredWindow) dot.classList.add('estimated-window');
    dot.style.left = `${position(event.time.startYear)}%`;
    if (length > 0) dot.style.width = `${length}%`;
    byId('time-events').append(dot);
  }

  function update() {
    const upper = yearNumber(end.value);
    const lower = mode.value === 'year' ? upper : mode.value === 'through' ? first : yearNumber(start.value);
    const low = position(lower);
    const high = position(upper);
    start.hidden = mode.value !== 'range';
    end.setAttribute('aria-label', mode.value === 'range' ? '结束年份' : '所选年份');
    start.setAttribute('aria-valuetext', yearText(lower));
    end.setAttribute('aria-valuetext', yearText(upper));
    track.style.background = `linear-gradient(90deg, #576a5c ${low}%, #a4c49b ${low}% ${high}%, #576a5c ${high}%)`;
    if (!overviewOpen) byId('year-display').textContent = lower === upper ? `公元 ${yearText(upper)} 年` :
      mode.value === 'through' ? `截至 ${yearText(upper)} 年` : `公元 ${yearText(lower)} — ${yearText(upper)} 年`;
    for (const button of periods.children) button.setAttribute('aria-pressed', String(button.dataset.period === periodId));
    onChange({mode: mode.value, start: lower, end: upper, periodId});
  }

  function stop() {
    clearInterval(timer);
    timer = undefined;
    play.replaceChildren(icon('play'));
    play.title = '播放时间轴';
    play.setAttribute('aria-label', play.title);
  }

  function reset() {
    stop();
    periodId = '';
    mode.value = 'range';
    start.value = first;
    end.value = last;
    update();
  }

  function input(active) {
    stop();
    periodId = '';
    active.value = yearNumber(active.value);
    if (Number(start.value) > Number(end.value)) (active === start ? end : start).value = active.value;
    update();
  }

  for (const range of [start, end]) range.oninput = () => input(range);
  mode.onchange = () => input(end);
  byId('reset-time').onclick = reset;
  scrubber.addEventListener('pointerdown', event => {
    if (event.target instanceof HTMLInputElement || event.button !== 0) return;
    const box = scrubber.getBoundingClientRect();
    const year = yearNumber(Math.round(first + (event.clientX - box.left) / box.width * (last - first)));
    const nearStart = mode.value === 'range' && nearestHandle(year, Number(start.value), Number(end.value)) === 'start';
    const active = nearStart ? start : end;
    active.value = year;
    active.focus({preventScroll: true});
    input(active);
  });
  play.onclick = () => {
    if (timer) return stop();
    const playbackPeriod = catalog.periods.find(p => p.id === periodId);
    const lower = playbackPeriod?.startYear ?? (mode.value === 'range' ? Number(start.value) : first);
    const upper = playbackPeriod?.endYear ?? (mode.value === 'range' ? Number(end.value) : last);
    if (mode.value !== 'through') mode.value = 'year';
    if (!playbackPeriod && lower === upper) {
      end.value = lower === last ? first : lower;
    } else if (Number(end.value) >= upper) {
      end.value = lower;
    }
    const finalYear = lower === upper && !playbackPeriod ? last : upper;
    play.replaceChildren(icon('pause'));
    play.title = '暂停时间轴';
    play.setAttribute('aria-label', play.title);
    update();
    timer = setInterval(() => {
      const year = Number(end.value);
      if (year >= finalYear) return stop();
      end.value = nextPlaybackYear(year);
      update();
    }, 360);
  };

  reset();
  return {reset, stop, showOverview, setCollapsed};
}
