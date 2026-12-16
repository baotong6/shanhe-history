// independently transcribed administrative facts, not CHGIS records
export function addAdministrative(catalog,data) {
  const places=catalog.gazetteer.places;
  const rows=new Map(data.places.map(row=>[row.id,row]));
  const children=new Map(), changes=new Map();
  function append(map,id,item){if(!map.has(id))map.set(id,[]);map.get(id).push(item);}
  for(const entry of data.places)if(entry.parentId)append(children,entry.parentId,entry.id);
  for(const change of data.changes)for(const id of new Set([change.fromParentId,change.toParentId,...change.placeIds]))append(changes,id,change);
  const added=[];
  for(const entry of data.places) {
    const existing=places.get(entry.id);
    if(Boolean(existing)!==Boolean(entry.reuseExisting))throw Error(`行政区划 ID 未核对：${entry.id}`);
    const stateId=entry.level===1?entry.id:entry.level===2?entry.parentId:rows.get(entry.parentId)?.parentId;
    const place=existing??{
      id:entry.id,ancientName:entry.name,aliases:[],region:stateId==='eh-ji-zhou'?'河北与河东':'中原',
      anchor:null,candidates:[],evidence:[],precision:'unknown',
      geographyStatus:'区划身份见原典；古城位置、历史边界和有效年代仍待专题考证。',
    };
    place.aliases=[...new Set([...place.aliases,entry.name,...entry.aliases].filter(name=>name!==place.ancientName))];
    place.administration={...entry,source:{...data.sources[entry.sourceId],locator:entry.locator},baseline:data.baseline,
      childIds:children.get(entry.id)??[],changes:changes.get(entry.id)??[]};
    if(!existing){places.set(place.id,place);catalog.places.push(place);}
    added.push(place);
  }
  catalog.gazetteer.administrativePlaces=added;
  return catalog;
}
