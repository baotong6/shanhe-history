import {resolveArchivePlace} from '../../data/novels/shaosong/archive-maps.js';

// Reuse the regional reading indexes already used by the novel's war maps.
// The editorial place keeps its null anchor; a derived activity marker can
// use a documented regional index or its explicit parent's index.
export function resolveActivityPlace(place, places, novel=false) {
  if(!novel || !place || place.anchor)return place;
  const index=resolveArchivePlace(place.id,places);
  return index?{...place,ancientName:index.label,anchor:{lat:index.point[0],lon:index.point[1]},activityIndex:'regional'}:place;
}
