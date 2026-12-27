// A screen-space radius follows the displayed scale, independently of regional precision.
export function clusterPoints(items, radius) {
  const groups = [];
  const bins = new Map();
  const key = (x, y) => `${x}:${y}`;
  for (const item of items) {
    const x = Math.floor(item.x / radius);
    const y = Math.floor(item.y / radius);
    let closest;
    let distance = radius;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        for (const group of bins.get(key(x + dx, y + dy)) ?? []) {
          const gap = Math.hypot(item.x - group.x, item.y - group.y);
          if (gap < distance) {
            closest = group;
            distance = gap;
          }
        }
      }
    }
    if (closest) {
      closest.items.push(item);
      continue;
    }
    const group = {x: item.x, y: item.y, items: [item]};
    groups.push(group);
    const cell = key(x, y);
    if (!bins.has(cell)) bins.set(cell, []);
    bins.get(cell).push(group);
  }
  return groups;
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
