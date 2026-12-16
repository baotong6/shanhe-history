import {referenceList} from './components/references.js';
import {mountMap} from './map/view.js';
import {getActivities, getTrajectory} from './utils/activities.js';
import {dateText, isLiterary, loadCatalog} from './utils/catalog.js';
import {byId, element} from './utils/dom.js';
import {eventHref, personHref} from './utils/links.js';

const eventLink = event => {
  const link = element('a','',event.title);
  link.href = eventHref(event.id);
  return link;
};

async function start() {
  const catalog = await loadCatalog();
  const person = catalog.personIndex.get(new URLSearchParams(location.search).get('id'));
  if (!person) {
    byId('profile-error').textContent = '未找到该人物。可返回探索地图搜索人物。';
    byId('profile-error').hidden = false;
    return;
  }

  document.title = `${person.name} · 人物档案 · 千古舆图 · ChronoAtlas`;
  byId('person-name').textContent = person.name;
  byId('person-aliases').textContent = (person.aliases ?? []).join(' · ');
  byId('person-bio').textContent = person.bio ?? '现有档案按下列可追溯的史事整理。';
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
    byId('person-events').append(row);
  }
}

start().catch(error => {
  console.error(error);
  const notice = byId('profile-error');
  notice.textContent = '人物档案或地图未能加载。请刷新页面重试。';
  notice.hidden = false;
});
