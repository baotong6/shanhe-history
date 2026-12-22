import {feedbackButton} from './components/feedback.js';
import {loadWorld} from './atlas/world.js';
import {archiveIndex} from './utils/wars.js';
import {recordWarLinks} from './components/war-links.js';
import {referenceList} from './components/references.js';
import {mountMap} from './map/view.js';
import {getActivities, getPersonItinerary, personMapRecords} from './utils/activities.js';
import {dateText, isLiterary} from './utils/date.js';
import {byId, element} from './utils/dom.js';
import {eventHref, personHref} from './utils/links.js';
import {placeHref} from './utils/gazetteer.js';
import {biographyHref, paragraphHref} from './utils/sgz.js';
import {novelDate,novelChapter,novelBio} from './utils/novel-format.js';

const eventLink = event => {
  const link = element('a','',event.title);
  link.href = eventHref(event.id);
  return link;
};

function showBiography(profile) {
  const facts = byId('person-facts');
  const add = (label, value, paragraph) => {
    const valueCell = element('dd','',value || '待考');
    if (paragraph) {
      const source = element('a','fact-ref','原文');
      const volume = Number(paragraph.slice(5,7));
      source.href = paragraphHref(volume,paragraph);
      valueCell.append(source);
    }
    facts.append(element('dt','',label),valueCell);
  };
  const {birth,death,affiliations} = profile.evidence;
  add('字',profile.courtesyName,profile.courtesyName && profile.openingParagraphId);
  add('籍贯',profile.nativePlace,profile.nativePlace && profile.openingParagraphId);
  add('生年',birth && `${birth.year} 年 · ${birth.note}`,birth?.paragraphId);
  add('卒年',death && `${death.year} 年 · ${death.note}`,death?.paragraphId);
  for (const entry of affiliations ?? [{label:null}]) add('所属政权',entry.label,entry.paragraphId);
  if (!profile.personalNameRecorded) add('名讳','本传使用称号或姓氏');
  facts.hidden = false;
  const link = element('a','',`《三国志》卷${profile.volume} · ${profile.sectionTitle} ↗`);
  link.href = biographyHref(profile);
  byId('person-corpus-link').replaceChildren(link);
  byId('person-corpus-link').hidden = false;
  byId('person-coverage').textContent = profile.review?.status ?? '按现有条目展示，传记逐段提取待推进';
  byId('person-coverage').hidden = false;
}

async function start() {
  const catalog = await loadWorld();
  const person = catalog.personIndex.get(new URLSearchParams(location.search).get('id'));
  if (!person) {
    byId('profile-error').textContent = '未找到该人物。可返回探索地图搜索人物。';
    byId('profile-error').hidden = false;
    return;
  }

  await catalog.hydrate('person',person);
  document.title = `${person.name} · 人物档案 · 千古舆图 · ChronoAtlas`;
  const novel = catalog.config.monthly;
  if(novel){
    const matches=archiveIndex(catalog).forPerson(person.id);
    if(matches.length){
      byId('person-war-links').append(recordWarLinks(matches));
      byId('person-wars').hidden=false;
    }
  }
  const profile = catalog.sgz.profilesByPerson.get(person.id);
  document.body.classList.toggle('novel-world',novel);
  byId('person-name').textContent = person.name;
  byId('person-atlas').after(feedbackButton({kind:'person',id:person.id,name:person.name,world:catalog.config?.id}));
  byId('person-aliases').textContent = (person.aliases ?? []).join(' · ');
  byId('person-bio').textContent = person.bio ?? (profile ?
    `《三国志》${profile.category}人物。档案依卷内原文与已提取史事整理。` : '现有档案按下列可追溯的史事整理。');
  if (profile) showBiography(profile);
  if (novel) {
    document.querySelector('.corpus-nav').hidden = true;
    document.querySelector('.profile-topbar .current').href = './?world=shaosong';
    byId('person-world').textContent = '《绍宋》人物档案';
    byId('life-title').textContent = '小说经历时间轴';
    byId('activity-title').textContent = '小说活动地点与轨迹';
    byId('activity-key').textContent = '箭头按章回叙事先后连接活动地点，重复往返保留；点击线路查看日期。连接线是小说活动示意，并非实际行军道路。';
    byId('person-bio').textContent=novelBio(person.bio);
    byId('person-bio').hidden=!byId('person-bio').textContent;
    const history=person.historicalProfile;
    byId('historical-profile').hidden=!history;
    byId('historical-bio').textContent = history?.bio ?? '';
    for (const [label,key] of [['字','courtesyName'],['籍贯','nativePlace'],['生年','birth'],['卒年','death']]) {
      if (history?.[key]) byId('historical-facts').append(element('dt','',label),element('dd','',String(history[key])));
    }
    if (history?.sources?.length) byId('historical-sources').append(referenceList(history.sources));
  }
  byId('person-atlas').href = novel ? `./?person=${encodeURIComponent(person.id)}` : `./?world=three-kingdoms&topic=events&person=${encodeURIComponent(person.id)}`;
  byId('activity-route-atlas').href = `./?${new URLSearchParams({world:catalog.config.id,topic:'events',person:person.id,'route-person':person.id})}`;
  if (!novel && person.references?.length) byId('person-sources').append(referenceList(person.references));

  const records = catalog.eventsByPerson.get(person.id) ?? [];
  const historical = novel ? [...records].sort((a,b)=>a.chapter-b.chapter) : records.filter(event => !isLiterary(event));
  const literature = novel ? [] : records.filter(isLiterary);
  const activities = getActivities(records, person.id);
  const itinerary = getPersonItinerary(activities,{novel});
  const mapRecords = novel ? activities : personMapRecords(catalog,person.id);
  const visited = new Set(mapRecords.map(event => event.placeId));
  byId('life-range').textContent = historical.length ? `数据库关联 ${historical.length} 条历史记录。` : '当前暂无已录入的历史记录。';
  if (novel) byId('life-range').textContent = `已关联 ${records.length} 条小说记录，展示全部已收录章回。`;
  byId('activity-summary').textContent = visited.size ?
    `${visited.size} 处关联地点 · ${activities.length} 条活动记录` : '当前暂无活动地点。';
  for (const story of literature) {
    const row = element('li'); row.append(eventLink(story));
    byId('literature-list').append(row);
  }
  byId('person-literature').hidden = !literature.length;

  for (const edge of person.relationships) {
    if (![edge.fromPersonId, edge.toPersonId].includes(person.id)) continue;
    const other = catalog.personIndex.get(edge.fromPersonId === person.id ? edge.toPersonId : edge.fromPersonId);
    const row = element('li');
    const relation = element('a','',other.name);
    relation.href = personHref(other.id);
    const references = element('details');
    references.append(element('summary','', '出处'), referenceList(edge.references));
    row.append(relation, element('span','profile-muted',` · ${edge.type}`), references);
    byId('relations-list').append(row);
  }
  byId('person-relations').hidden = !byId('relations-list').children.length;

  byId('profile').hidden = false;
  function revealPlace(label, events) {
    byId('activity-selection-title').textContent = label;
    const links = byId('activity-links');
    links.replaceChildren();
    for (const event of events) {
      const li = element('li');
      li.append(eventLink(event));
      links.append(li);
    }
    byId('activity-selection').hidden = false;
  }
  const map = mountMap({
    modern:catalog.modern,
    onPlace(place, events) { revealPlace(place.ancientName, events); },
    onCluster(groups) { revealPlace(`${groups.length} 处活动地点`, groups.flatMap(group => group.events)); },
    onEmpty() { revealPlace('此位置暂无已收录的在地活动。', []); },
  });
  map.setEvents(mapRecords, '');
  const controls=byId('activity-route-controls'),visibleRoute=byId('activity-route-visible'),
    progress=byId('activity-route-progress'),current=byId('activity-route-current'),
    play=byId('activity-route-play'),all=byId('activity-route-all'),
    routeList=byId('activity-route-list'),stops=byId('activity-route-stops');
  const {groups,legs,undated}=itinerary;
  const last=groups.length-1;
  let timer=null;
  const when=event=>{
    if(novel)return novelDate(event)+' · '+novelChapter(event,catalog);
    const time=event.activityTime??event.time;
    return dateText(!time.original&&['day','month'].includes(time.precision)?{...time,precision:'exact'}:time);
  };
  const eventRange=events=>{
    const a=when(events[0]),b=when(events.at(-1));
    return a===b?a:a+' → '+b;
  };
  const groupLabel=group=>{
    const labels=[...new Set(group.stops.map(stop=>eventRange(stop.events)))];
    return labels.length===1?labels[0]:labels[0]+' 等';
  };
  const routes=legs.map(leg=>({...leg,timeLabel:when(leg.from.events.at(-1))+' → '+when(leg.to.events[0])}));
  function stopPlayback(){
    clearInterval(timer);timer=null;play.textContent='播放';play.setAttribute('aria-label','播放时间轨迹');
  }
  function drawRoute(){
    const index=Number(progress.value),group=groups[index];
    if(!group)return;
    const full=index===last;
    const activeRoutes=routes.filter(leg=>leg.toIndex<=index);
    map.setPersonRoute(visibleRoute.checked?activeRoutes:[],visibleRoute.checked&&!full?group.stops.map(s=>s.place):[]);
    const count=activeRoutes.length;
    const label=full?'全程 · '+groups.length+' 个时间节点 · '+routes.length+' 段连线':
      (index+1)+'/'+groups.length+' · '+groupLabel(group)+' · '+group.stops.map(s=>s.place.ancientName).join('、');
    current.textContent=label+(visibleRoute.checked?'':'（轨迹已隐藏）');
    progress.setAttribute('aria-valuetext',label);
    all.setAttribute('aria-pressed',String(full&&visibleRoute.checked));
    byId('activity-route-list-title').textContent='查看时间轨迹（'+groups.length+' 个时间节点，'+routes.length+' 段）';
    play.disabled=!visibleRoute.checked||groups.length<2;
    progress.disabled=!visibleRoute.checked||groups.length<2;
    if(!full)current.title='当前已显示 '+count+' 段连线';
    else current.removeAttribute('title');
  }
  if(groups.length){
    controls.hidden=false;routeList.hidden=false;
    progress.max=String(last);progress.value=String(last);
    visibleRoute.onchange=()=>{stopPlayback();drawRoute();};
    progress.oninput=()=>{stopPlayback();drawRoute();};
    all.onclick=()=>{stopPlayback();visibleRoute.checked=true;progress.value=String(last);drawRoute();};
    play.onclick=()=>{
      if(timer){stopPlayback();return;}
      if(Number(progress.value)>=last){progress.value='0';drawRoute();}
      play.textContent='暂停';play.setAttribute('aria-label','暂停时间轨迹');
      timer=setInterval(()=>{
        const next=Number(progress.value)+1;
        progress.value=String(Math.min(last,next));drawRoute();
        if(next>=last)stopPlayback();
      },400);
    };
    routeList.addEventListener('toggle',()=>{
      if(!routeList.open||stops.children.length)return;
      for(let i=0;i<groups.length;i++){
        const group=groups[i],row=element('li');
        row.append(element('time','profile-muted',groupLabel(group)));
        if(group.uncertain)row.append(element('span','profile-muted',' · 时间约略或先后未定'));
        const places=element('div','activity-route-stop-places');
        for(const stop of group.stops){
          const button=element('button','text-button',stop.place.ancientName);
          button.type='button';button.title='定位并查看该时段活动';
          button.onclick=()=>{
            stopPlayback();visibleRoute.checked=true;progress.value=String(i);drawRoute();
            map.focusPlace(stop.place);map.setEvents(mapRecords,stop.placeId);
            revealPlace(stop.place.ancientName,stop.events);
          };
          places.append(button);
        }
        row.append(places);stops.append(row);
      }
      if(undated)stops.append(element('li','profile-muted','另有 '+undated+' 条在地活动缺少可排序时间，仅保留地图地点。'));
    });
    if(!legs.length)byId('activity-key').append(element('span','profile-muted',' 当前尚无可判定先后的跨地点连线。'));
    drawRoute();
  }else byId('activity-key').textContent='暂无可按时间排序的在地活动；地图仍保留已收录的关联地点。';
  const recenter = () => visited.size ? map.fitPlaces(mapRecords.map(event => event.place)) : map.resetOverview();
  byId('home-map').onclick = recenter;
  recenter();

  const activityIds = new Set(activities.map(event => event.id));
  const activityIndex = new Map(activities.map(event=>[event.id,event]));
  for (const event of historical) {
    const row = element('li');
    const copy = element('div','life-copy');
    copy.append(eventLink(event), element('span','profile-muted',event.place.ancientName));
    for (const {place,role} of catalog.gazetteer.linksByEvent.get(event.id) ?? []) {
      const location = element('a','profile-muted',`${role} · ${place.ancientName}`);
      location.href = placeHref(place.id);
      copy.append(location);
    }
    if (novel) copy.append(element('span','profile-muted',novelChapter(event,catalog)));
    const roles = event.participations.find(edge => edge.personId === person.id)?.roles;
    if (roles?.length) copy.append(element('span','profile-muted',roles.join(' · ')));
    if (!novel && ['range','unknown','sequence'].includes(event.time.precision) && event.time.original) {
      copy.append(element('span','profile-muted',event.time.original));
    }
    row.append(element('time','',(novel?novelDate(event):dateText(event.time))), copy);
    if (activityIds.has(event.id)) {
      const locate = element('button','text-button life-location','定位');
      locate.type = 'button';
      locate.setAttribute('aria-label',`在活动地图查看 ${event.title}`);
      locate.onclick = () => {
        const activity=activityIndex.get(event.id);
        map.focusPlace(activity.place);
        map.setEvents(mapRecords, activity.placeId);
        revealPlace(activity.place.ancientName, mapRecords.filter(item => item.placeId === activity.placeId));
        if (matchMedia('(max-width: 760px)').matches) byId('activity-title').scrollIntoView();
      };
      row.append(locate);
    }
    byId(event.time.startYear === null ? 'person-undated-list' : 'person-events').append(row);
    if (['任官','辞免','离任','封立'].includes(event.category)) {
      const office = element('li');
      office.append(element('time','profile-muted',(novel?novelDate(event):dateText(event.time)) + ' · '),eventLink(event));
      byId('offices-list').append(office);
    }
  }
  byId('person-undated').hidden = !byId('person-undated-list').children.length;
  byId('person-offices').hidden = !byId('offices-list').children.length;
}

start().catch(error => {
  console.error(error);
  const notice = byId('profile-error');
  notice.textContent = '人物档案或地图未能加载。请刷新页面重试。';
  notice.hidden = false;
});
