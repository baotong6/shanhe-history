import {isLiterary} from './catalog.js';

export function getActivities(events, personId) {
  return events.flatMap(event => {
    if (!event.place.anchor || (isLiterary(event) && !event.id.startsWith('shaosong-'))) return [];
    const participant = event.participations.find(edge => edge.personId === personId && edge.presence === 'attested');
    return participant ? [{...event,activityTime:participant.activityTime}] : [];
  });
}

// Only connect successive, unambiguous year groups. Multiple stops in one year
// and approximate or overlapping periods cannot establish an order for a line.
export function getTrajectory(activities) {
  const years = new Map();
  for (const event of activities) {
    const {startYear, endYear, precision} = event.activityTime ?? event.time;
    if (!Number.isInteger(startYear)) continue;
    if (!years.has(startYear)) years.set(startYear, {year:startYear, latest:startYear, uncertain:false, places:new Map()});
    const group = years.get(startYear);
    group.places.set(event.placeId, event.place);
    group.latest = Math.max(group.latest, endYear);
    group.uncertain ||= precision === 'approximate' || Boolean((event.activityTime ?? event.time).inferredWindow);
  }
  const ordered = [...years.values()].sort((a,b) => a.year - b.year);
  const segments = [];
  for (let index = 1; index < ordered.length; index++) {
    const from = ordered[index - 1];
    const to = ordered[index];
    const [origin] = from.places.values();
    const [destination] = to.places.values();
    if (!from.uncertain && !to.uncertain && from.latest < to.year &&
        from.places.size === 1 && to.places.size === 1 && origin.id !== destination.id) {
      segments.push([origin.anchor, destination.anchor]);
    }
  }
  return segments;
}

// Chapter order is narrative order, not a reconstruction of actual travel.
export function getNovelTrajectory(activities) {
  const chapters = new Map();
  for (const event of activities) {
    if (!Number.isInteger(event.chapter)) continue;
    if (!chapters.has(event.chapter)) chapters.set(event.chapter,new Map());
    chapters.get(event.chapter).set(event.placeId,event.place);
  }
  const groups = [...chapters].sort((a,b)=>a[0]-b[0]);
  const segments = [];
  for (let i=1;i<groups.length;i++) {
    const a=groups[i-1][1], b=groups[i][1];
    if (a.size!==1 || b.size!==1) continue;
    const [from]=a.values(), [to]=b.values();
    if (from.id!==to.id) segments.push([from.anchor,to.anchor]);
  }
  return segments;
}
