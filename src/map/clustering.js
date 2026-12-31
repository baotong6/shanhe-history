// Several distinct place records can share one geographic anchor.
export function groupByAnchor(points) {
  const groups = new Map();
  for (const item of points) {
    const {lat, lon} = item.place.anchor;
    const key = `${lat},${lon}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return [...groups.values()];
}
// Collapse just literary scene groups at overview scale; keep the exact scene
// when selected. The input map is freshly built from current filters.
export function collapseSceneGroups(byPlace, sceneIndex, zoom, selected, matchedOnly=false) {
  if(zoom>=10)return byPlace;
  for(const [id,entry] of [...byPlace]) {
    const parent=sceneIndex.get(entry.place.parentPlaceId);
    if(!parent?.anchor || id===selected || (matchedOnly&&!byPlace.has(parent.id)))continue;
    if(!byPlace.has(parent.id))byPlace.set(parent.id,{place:parent,events:[]});
    byPlace.get(parent.id).events.push(...entry.events);
    byPlace.delete(id);
  }
  return byPlace;
}
