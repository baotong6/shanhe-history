import {byId, element, icon} from '../utils/dom.js';
import {isLiterary, yearText} from '../utils/date.js';
import {historyStages, novelStages, stageRange} from './stages.js';
import {nearestHandle, nextPlaybackYear, monthIndex, fromMonthIndex, monthLabel, eventMonthBounds} from './model.js';

export function mountTimeline(catalog, onChange, onLiterary = () => {}, onOverview = () => {}, onExpand = () => {}, initial = {}) {
  const monthly = catalog.world === 'shaosong';
  const bounds = monthly ? catalog.events.map(event => event.time) : catalog.periods;
  const first = Math.min(...bounds.map(item => item.startYear));
  const last = Math.max(...bounds.map(item => item.endYear));
  const min = monthly ? monthIndex(first,1) : first;
  const max = monthly ? monthIndex(last,12) : last;
  const encode = (year,month=1) => monthly ? monthIndex(year,month) : year;
  const decode = value => monthly ? fromMonthIndex(value) : {year:value};
  const label = value => { const d=decode(value); return monthly ? `${d.year}年${monthLabel(d.month)}` : yearText(value); };
  const mode = byId('time-mode');
  const start = byId('year-start');
  const end = byId('year-end');
  const play = byId('play');
  const periods = byId('periods');
  const scrubber = byId('scrubber');
  const track = byId('time-track');
  const yearNumber = value => Number(value) || 1;
  const position = year => (year - min) / Math.max(1,max - min) * 100;
  const ticks = monthly ? Array.from({length:last-first+1},(_,i)=>first+i) : [first, 184, 200, 220, 240, 260, last].filter(year => year >= first && year <= last);
  if(monthly) {
    mode.options[1].textContent='具体月份';
    mode.options[2].textContent='截至月份';
  }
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
    onExpand(!collapsed);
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
    range.min = min;
    range.max = max;
    range.step = 1;
  }
  periods.hidden = monthly;
  periods.replaceChildren();
  periods.style.gridTemplateColumns = catalog.periods.map(p => `minmax(0, ${p.endYear - p.startYear + 1}fr)`).join(' ');
  function selectPeriod(period) {
    stop();
    periodId = period.id;
    mode.value = 'range';
    start.value = encode(period.startYear);
    end.value = encode(period.endYear,12);
    update();
  }
  for (const period of monthly ? [] : catalog.periods) {
    const button = element('button', 'period', period.label);
    button.type = 'button';
    button.dataset.period = period.id;
    button.title = `${period.startYear}—${period.endYear} 年`;
    button.onclick = () => {
      if (periodId === period.id) return reset();
      selectPeriod(period);
    };
    periods.append(button);
  }
  for (const year of new Set(ticks)) {
    const tick = element('span', year === 200 || year === 260 ? 'minor' : '', yearText(year));
    tick.style.left = `${position(encode(year))}%`;
    byId('year-ticks').append(tick);
  }
  let previousRecords;
  function setRecords(records){
    if(records===previousRecords)return;
    previousRecords=records;
    const seen=new Set(),dots=[];
    for (const event of records) {
      // Undated and pre/post-era biographical evidence has no position on this axis.
      if(!Number.isInteger(event.time.startYear)||!Number.isInteger(event.time.endYear)||
        event.time.endYear<first||event.time.startYear>last)continue;
      const [a,b] = monthly ? eventMonthBounds(event.time) : [1,12];
      const eventStart=encode(event.time.startYear,a), eventEnd=encode(event.time.endYear,b);
      const length = position(eventEnd) - position(eventStart);
      const key=[eventStart,eventEnd,event.kind,event.time.kind,Boolean(event.time.inferredWindow)].join('/');
      if(seen.has(key))continue;
      seen.add(key);
      const dot = element('i', `time-event${isLiterary(event) ? ' literary' : ''}${length > 0 ? ` time-span ${event.time.kind}` : ''}`);
      if (event.time.inferredWindow) dot.classList.add('estimated-window');
      dot.style.left = `${position(eventStart)}%`;
      if (length > 0) dot.style.width = `${length}%`;
      dots.push(dot);
    }
    byId('time-events').replaceChildren(...dots);
  }
  setRecords(catalog.config?[]:catalog.events);

  function update() {
    const upper = yearNumber(end.value);
    const lower = mode.value === 'year' ? upper : mode.value === 'through' ? min : yearNumber(start.value);
    const low = position(lower);
    const high = position(upper);
    // Mark the full-range preset while both handles cover the novel.
    if(monthly)byId('reset-time').setAttribute('aria-pressed',String(mode.value==='range'&&!periodId&&lower===min&&upper===max));
    start.hidden = mode.value !== 'range';
    end.setAttribute('aria-label', mode.value === 'range' ? (monthly?'结束月份':'结束年份') : (monthly?'所选月份':'所选年份'));
    start.setAttribute('aria-valuetext', label(lower));
    end.setAttribute('aria-valuetext', label(upper));
    track.style.background = `linear-gradient(90deg, #576a5c ${low}%, #a4c49b ${low}% ${high}%, #576a5c ${high}%)`;
    if (!overviewOpen && monthly) byId('year-display').textContent = mode.value === 'through' ? `截至 ${label(upper)}` : lower === upper ? label(upper) : `${label(lower)} — ${label(upper)}`;
    else if (!overviewOpen) byId('year-display').textContent = lower === upper ? `公元 ${label(upper)} 年` :
      mode.value === 'through' ? `截至 ${label(upper)} 年` : `公元 ${label(lower)} — ${label(upper)} 年`;
    for (const button of periods.children) button.setAttribute('aria-pressed', String(button.dataset.period === periodId));
    const a=decode(lower), b=decode(upper);
    onChange({mode: mode.value, start:a.year, end:b.year, periodId,
      ...(monthly ? {startMonth:a.month,endMonth:b.month} : {})});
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
    start.value = min;
    end.value = max;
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
    const year = yearNumber(Math.round(min + (event.clientX - box.left) / box.width * (max - min)));
    const nearStart = mode.value === 'range' && nearestHandle(year, Number(start.value), Number(end.value)) === 'start';
    const active = nearStart ? start : end;
    active.value = year;
    active.focus({preventScroll: true});
    input(active);
  });
  play.onclick = () => {
    if (timer) return stop();
    const playbackPeriod = catalog.periods.find(p => p.id === periodId);
    const lower = playbackPeriod ? encode(playbackPeriod.startYear) : (mode.value === 'range' ? Number(start.value) : min);
    const upper = playbackPeriod ? encode(playbackPeriod.endYear,12) : (mode.value === 'range' ? Number(end.value) : max);
    if (mode.value !== 'through') mode.value = 'year';
    if (!playbackPeriod && lower === upper) {
      end.value = lower === max ? min : lower;
    } else if (Number(end.value) >= upper) {
      end.value = lower;
    }
    const finalYear = lower === upper && !playbackPeriod ? max : upper;
    play.replaceChildren(icon('pause'));
    play.title = '暂停时间轴';
    play.setAttribute('aria-label', play.title);
    update();
    timer = setInterval(() => {
      const year = Number(end.value);
      if (year >= finalYear) return stop();
      end.value = monthly ? year+1 : nextPlaybackYear(year);
      update();
    }, 360);
  };

  const defaultPeriod = catalog.periods.find(period => period.id === initial.defaultPeriod);
  if(initial.at && /^-?\d+(?:-\d{1,2})?$/.test(initial.at)) {
    const parts=initial.at.match(/^(-?\d+)(?:-(\d{1,2}))?$/);
    const value=encode(Number(parts[1]),Math.max(1,Math.min(12,Number(parts[2])||1)));
    mode.value='year';start.value=min;end.value=Math.max(min,Math.min(max,value));update();
  } else if(monthly) {
    // Entering the novel starts with every published month and chapter
    // visible. Explicit moment links above still take precedence.
    reset();
  } else if(defaultPeriod) {
    selectPeriod(defaultPeriod);
  } else if(initial.startAtBeginning) {
    mode.value='year';start.value=min;end.value=min;update();
  } else reset();
  return {reset, stop, showOverview, setCollapsed,setRecords};
}
