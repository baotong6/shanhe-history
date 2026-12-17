// Schematic coordinates are illustrative, not surveyed historical geography.
export function schematicGeometry(event) {
  const d=event.schematic, a=event.place?.anchor;
  if(!d || !a || !Number.isFinite(a.lat) || !Number.isFinite(a.lon)) return null;
  const width=d.widthKm ?? 4;
  const origin=d.origin ?? [170,95];
  const project=([x,y])=>[a.lat-(y-origin[1])*width/340/111.2,a.lon+(x-origin[0])*width/340/(111.2*Math.cos(a.lat*Math.PI/180))];
  return {bounds:[project([0,190]),project([340,0])],river:d.river?.map(project),routes:(d.routes??[]).map(r=>r.map(project)),nodes:(d.nodes??[]).map(([x,y,label])=>({point:project([x,y]),label}))};
}

// A shared reading region, independent of the currently selected event.
export function battleKey(event) {
  if (!event.schematic) return null;
  return ['shaosong-xiacai','shaosong-bagong'].includes(event.placeId) ? 'huai' : event.placeId;
}
export function battleSeries(events, event) {
  const key=battleKey(event);
  return key ? events.filter(e=>battleKey(e)===key).sort((a,b)=>(a.chapter??0)-(b.chapter??0)||a.id.localeCompare(b.id)) : [];
}
export function battleName(event) {return battleKey(event)==='huai'?'下蔡—八公山战场':event.schematic.title;}
export function battleForPlace(events, id) {return events.find(e=>e.schematic&&(e.placeId===id||(battleKey(e)==='huai'&&['shaosong-xiacai','shaosong-bagong'].includes(id))));}
// All Huai scenes use the same illustrative coordinate frame.
export function sharedGeometry(event) {
  if(battleKey(event)!=='huai') return schematicGeometry(event);
  return schematicGeometry({...event,place:{anchor:{lat:32.71,lon:116.71}},schematic:{...event.schematic,widthKm:36,origin:[130,65],river:[[0,125],[85,120],[155,130],[230,125],[340,140]]}});
}
