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
