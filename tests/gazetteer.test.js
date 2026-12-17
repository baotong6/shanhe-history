import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {readDatasets} from '../scripts/validate-data.js';
import {readSgzData} from '../scripts/validate-sgz.js';
import {createCatalog} from '../src/utils/catalog.js';
import {addSgz} from '../src/utils/sgz.js';
import {addGazetteer} from '../src/utils/gazetteer.js';
import {addAdministrative} from '../src/utils/administrative.js';
import {importLocalPlaces,parseCSV,validPlaceAtTime,placeLayer} from '../src/utils/local-places.js';
import {searchCatalog,matchesPlaceQuery} from '../src/search/index.js';

const read = async name=> JSON.parse(await readFile(new URL('../data/gazetteer/'+name+'.json',import.meta.url),'utf8'));
const legacy = await readDatasets();
const sgz = await Promise.all(['manifest','profiles','events','profile-evidence','section-review','relationships'].map(readSgzData));
const base = addSgz(createCatalog(legacy),...sgz);
const catalog = addGazetteer(base,...await Promise.all(['review','mentions','coverage'].map(read)));
const administrative=await read('administrative');

test('independent source transcription: hierarchy, source locators, reuse and partial coverage',async()=>{
  const rows=new Map(administrative.places.map(row=>[row.id,row]));
  assert.equal(rows.size,administrative.places.length);
  assert.deepEqual([1,2,3].map(n=>administrative.places.filter(p=>p.level===n).length),[2,9,95]);
  for(const row of rows.values()){
    assert.ok(administrative.sources[row.sourceId]);
    assert.ok(row.locator);
    assert.equal(Boolean(catalog.gazetteer.places.get(row.id)),Boolean(row.reuseExisting));
    if(row.parentId)assert.equal(rows.get(row.parentId)?.level,row.level-1);
    if(row.expectedChildren!==undefined)assert.equal(administrative.places.filter(r=>r.parentId===row.id).length,row.expectedChildren);
    if(row.seatId){
      let seat=rows.get(row.seatId);
      assert.ok(seat);
      while(seat.parentId&&seat.parentId!==row.id)seat=rows.get(seat.parentId);
      assert.equal(seat.parentId,row.id);
    }
  }
  assert.equal(rows.get('eh-ji-zhou').partialCoverage,true);
  for(const change of administrative.changes){
    assert.ok(rows.has(change.fromParentId)&&rows.has(change.toParentId));
    for(const id of change.placeIds)assert.equal(rows.get(id)?.parentId,change.fromParentId);
    const volume=await readSgzData('corpus/'+change.reference.paragraphId.slice(5,7));
    assert.ok(volume.paragraphs.some(p=>p.id===change.reference.paragraphId));
  }
  const oldCount=catalog.places.length;
  addAdministrative(catalog,administrative);
  assert.equal(catalog.places.length,oldCount+95);
  for(const row of administrative.places.filter(p=>!p.reuseExisting)){
    const place=catalog.gazetteer.places.get(row.id);
    assert.equal(place.anchor,null);
    assert.equal(place.administration.source.locator,row.locator);
  }
  assert.ok(catalog.gazetteer.places.get('dunqiu').administration.changes.some(ch=>ch.year===212));
  assert.ok(searchCatalog(catalog,'頓丘',true).some(r=>r.data.id==='dunqiu'));
});

// Synthetic test rows; no actual local gazetteer records are redistributed.
const header='record_key,layer,sys_id,name,traditional_name,pinyin,feature_type,start_year,end_year,modern_location,attribute_longitude,attribute_latitude,shape_longitude,shape_latitude,coordinate_status,coordinate_difference_km';
const row=(id,start,end,shapeLon,status='agreement_within_1km')=>
  [id,'county',id,'测试县','測試縣','test','县',start,end,'"假设地点, 非真实地名"',100,20,shapeLon,20,status,''].join(',');
const csv=lines=>[header,...lines].join('\r\n');

test('local CSV preserves temporal records, aliases and uncertain coordinates',()=>{
  const input='\uFEFF'+csv([row('a',180,200,100.001),row('b',201,290,101,'conflict'),row('c',1,10,100)]);
  const records=importLocalPlaces(input);
  assert.equal(records.length,2);
  assert.notEqual(records[0].id,records[1].id);
  assert.deepEqual(records[0].anchor,{lon:100,lat:20});
  assert.equal(records[1].anchor,null);
  assert.equal(records[1].localPlace.shape.lon,101);
  assert.ok(records[1].localPlace.differenceKm>1);
  assert.ok(matchesPlaceQuery(records[0],'測試'));
  assert.ok(matchesPlaceQuery(records[1],'假设地点'));
  assert.equal(placeLayer(records[0]),'county');
  assert.equal(validPlaceAtTime(records[0],{start:200,end:200}),true);
  assert.equal(validPlaceAtTime(records[0],{start:201,end:201}),false);
  assert.equal(validPlaceAtTime(records[1],{start:201,end:201}),true);
  const local={places:[],people:[],modern:[],events:[],importedPlaces:records};
  assert.equal(searchCatalog(local,'测试',true).length,2);
  assert.equal(parseCSV(input)[0].modern_location,'假设地点, 非真实地名');
});
test('local import rejects malformed or duplicated data and does not trust a conflicting status',()=>{
  assert.throws(()=>importLocalPlaces(csv([row('x',200,190,100)])));
  assert.throws(()=>importLocalPlaces(csv([row('x',180,200,100),row('x',201,250,100)])),/重复/);
  assert.throws(()=>parseCSV(header+'\n"unclosed'),/引号/);
  assert.equal(importLocalPlaces(csv([row('x',180,200,101)]))[0].anchor,null);
  assert.equal(importLocalPlaces(csv([row('x',180,200,100,'conflict')]))[0].anchor,null);
});
