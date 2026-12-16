import {referenceList} from './components/references.js';
import {mountMap} from './map/view.js';
import {getActivities, getTrajectory} from './utils/activities.js';
import {dateText, isLiterary, loadCatalog} from './utils/catalog.js';
import {byId, element} from './utils/dom.js';
import {eventHref, personHref} from './utils/links.js';
import {placeHref} from './utils/gazetteer.js';
import {biographyHref, paragraphHref} from './utils/sgz.js';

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
  const catalog = await loadCatalog();
  const person = catalog.personIndex.get(new URLSearchParams(location.search).get('id'));
  if (!person) {
    byId('profile-error').textContent = '未找到该人物。可返回探索地图搜索人物。';
    byId('profile-error').hidden = false;
    return;
  }

  document.title = `${person.name} · 人物档案 · 千古舆图 · ChronoAtlas`;
  const profile = catalog.sgz.profilesByPerson.get(person.id);
  byId('person-name').textContent = person.name;
  byId('person-aliases').textContent = (person.aliases ?? []).join(' · ');
  byId('person-bio').textContent = person.bio ?? (profile ?
    `《三国志》${profile.category}人物。档案依卷内原文与已提取史事整理。` : '现有档案按下列可追溯的史事整理。');
  if (profile) showBiography(profile);
  byId('person-atlas').href = `./?person=${encodeURIComponent(person.id)}`;
  if (person.citations?.length) byId('person-sources').append(referenceList(person.citations.map(catalog.resolveCitation)));

  const records = catalog.eventsByPerson.get(person.id) ?? [];
  const historical = records.filter(event => !isLiterary(event));
  const literature = records.filter(isLiterary);
  const activities = getActivities(records, person.id);
  const segments = getTrajectory(activities);
  const visited = new Set(activities.map(event => event.placeId));
  byId('life-range').textContent = historical.length ? `数据库关联 ${historical.length} 条历史记录。` : '当前暂无已录入的历史记录。';
  byId('activity-summary').textContent = visited.size ?
    `${visited.size} 处可上图地点 · ${activities.length} 条有在地依据的记录` : '当前暂无同时具备在地依据和地图坐标的记录。';
  for (const story of literature) {
    const row = element('li'); row.append(eventLink(story));
    byId('literature-list').append(row);
  }
  byId('person-literature').hidden = !literature.length;

  for (const edge of catalog.relationships) {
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
  map.setEvents(activities, '');
  map.setTrajectory(segments);
  const recenter = () => visited.size ? map.fitPlaces(activities.map(event => event.place)) : map.resetOverview();
  byId('home-map').onclick = recenter;
  recenter();

  const activityIds = new Set(activities.map(event => event.id));
  for (const event of historical) {
    const row = element('li');
    const copy = element('div','life-copy');
    copy.append(eventLink(event), element('span','profile-muted',event.place.ancientName));
    for (const {place,role} of catalog.gazetteer.linksByEvent.get(event.id) ?? []) {
      const location = element('a','profile-muted',`${role} · ${place.ancientName}`);
      location.href = placeHref(place.id);
      copy.append(location);
    }
    const roles = event.participations.find(edge => edge.personId === person.id)?.roles;
    if (roles?.length) copy.append(element('span','profile-muted',roles.join(' · ')));
    if (['range','unknown','sequence'].includes(event.time.precision) && event.time.original) {
      copy.append(element('span','profile-muted',event.time.original));
    }
    row.append(element('time','',dateText(event.time)), copy);
    if (activityIds.has(event.id)) {
      const locate = element('button','text-button life-location','定位');
      locate.type = 'button';
      locate.setAttribute('aria-label',`在活动地图查看 ${event.title}`);
      locate.onclick = () => {
        map.focusPlace(event.place);
        map.setEvents(activities, event.placeId);
        revealPlace(event.place.ancientName, activities.filter(item => item.placeId === event.placeId));
        if (matchMedia('(max-width: 760px)').matches) byId('activity-title').scrollIntoView();
      };
      row.append(locate);
    }
    byId(event.time.startYear === null ? 'person-undated-list' : 'person-events').append(row);
    if (['任官','辞免','离任','封立'].includes(event.category)) {
      const office = element('li');
      office.append(element('time','profile-muted',dateText(event.time) + ' · '),eventLink(event));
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
