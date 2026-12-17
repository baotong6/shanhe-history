// Schematic coordinates are illustrative, not surveyed historical geography.
export function schematicGeometry(event) {
  const d=event.schematic, a=event.place?.anchor;
  if(!d || !a || !Number.isFinite(a.lat) || !Number.isFinite(a.lon)) return null;
  const width=d.widthKm ?? 4;
  const origin=d.origin ?? [170,95];
  const project=([x,y])=>[a.lat-(y-origin[1])*width/340/111.2,a.lon+(x-origin[0])*width/340/(111.2*Math.cos(a.lat*Math.PI/180))];
  return {bounds:[project([0,190]),project([340,0])],river:d.river?.map(project),routes:(d.routes??[]).map(r=>r.map(project)),nodes:(d.nodes??[]).map(([x,y,label])=>({point:project([x,y]),label}))};
}
