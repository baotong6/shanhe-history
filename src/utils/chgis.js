// Private, browser-local CHGIS import. Never fetched from the public site.
const suffixes = {
  '县':['县','縣'],'郡':['郡'],'国':['国','國'],'侯国':['侯国','侯國'],
  '公国':['公国','公國'],'州':['州'],'道':['道'],'府':['府'],'邑':['邑'],
};
const required = ['record_key','layer','sys_id','name','traditional_name','pinyin','feature_type',
  'start_year','end_year','modern_location','attribute_longitude','attribute_latitude',
  'shape_longitude','shape_latitude','coordinate_status','coordinate_difference_km'];
const number = value => String(value ?? '').trim() !== '' && Number.isFinite(Number(value)) ? Number(value) : null;

export const yearLabel = year => year < 0 ? `前${-year}` : String(year);
export const intervalLabel = (first,last) => `${yearLabel(first)}—${yearLabel(last)} 年`;

export function parseCSV(input) {
  const text = input.replace(/^\uFEFF/,'');
  const rows = [];
  let row=[], cell='', quoted=false, closed=false;
  for (let i=0;i<text.length;i++) {
    const ch=text[i];
    if (quoted) {
      if (ch==='"') {
        if (text[i+1]==='"') {cell+='"'; i++;}
        else {quoted=false;closed=true;}
      } else cell+=ch;
      continue;
    }
    if (ch==='"' && !cell && !closed) {quoted=true;continue;}
    if (ch===',') {row.push(cell);cell='';closed=false;continue;}
    if (ch==='\n' || ch==='\r') {
      if(ch==='\r' && text[i+1]==='\n')i++;
      row.push(cell);
      if (row.some(Boolean)) rows.push(row);
      row=[];cell='';closed=false;continue;
    }
    if (closed || ch==='"') throw Error('CSV 引号格式有误');
    cell+=ch;
  }
  if (quoted) throw Error('CSV 引号未闭合');
  if (row.length || cell) {row.push(cell);if(row.some(Boolean))rows.push(row);}
  if (!rows.length) throw Error('CSV 文件为空');
  const header = rows.shift();
  if (new Set(header).size!==header.length || required.some(key=>!header.includes(key))) {
    throw Error('请导入 build-chgis-index.py 生成的完整 CHGIS CSV（含时序及两套坐标）');
  }
  return rows.map((r,i)=>{
    if(r.length!==header.length)throw Error(`CSV 第 ${i+2} 行字段数不正确`);
    return Object.fromEntries(header.map((h,j)=>[h,r[j]]));
  });
}
function coordinate(lon,lat) {
  lon=number(lon);lat=number(lat);
  return lon!==null && lat!==null && Math.abs(lon)<=180 && Math.abs(lat)<=90 && (lon!==0 || lat!==0) ? {lon,lat} : null;
}
function distance(a,b) {
  const rad=Math.PI/180;
  const t=Math.sin((a.lat-b.lat)*rad/2)**2 +
    Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((a.lon-b.lon)*rad/2)**2;
  return 12742*Math.asin(Math.min(1,Math.sqrt(Math.max(0,t))));
}
export function importChgis(csv, first=184,last=280) {
  const places=[], keys=new Set();
  for (const r of parseCSV(csv)) {
    const start=number(r.start_year), end=number(r.end_year);
    if (!r.record_key || !r.name || !['county','prefecture'].includes(r.layer) ||
        !Number.isInteger(start)||!Number.isInteger(end)||start===0||end===0||start>end) {
      throw Error(`CHGIS 记录字段无效：${r.record_key || r.name || '未知'}`);
    }
    if (keys.has(r.record_key))throw Error(`CHGIS 重复记录 ID：${r.record_key}`);
    keys.add(r.record_key);
    if (start>last || end<first)continue;
    const attr=coordinate(r.attribute_longitude,r.attribute_latitude);
    const shape=coordinate(r.shape_longitude,r.shape_latitude);
    const diff=attr&&shape?distance(attr,shape):null;
    const okay=diff!==null && diff<=1 && r.coordinate_status==='agreement_within_1km';
    const aliases=new Set([r.traditional_name,r.pinyin].filter(Boolean));
    for (const name of [r.name,r.traditional_name]) {
      for (const tail of suffixes[r.feature_type]??[]) {
        if (name?.endsWith(tail)&&name.length>tail.length)aliases.add(name.slice(0,-tail.length));
      }
    }
    const chgis={...r,startYear:start,endYear:end,attribute:attr,shape,differenceKm:diff};
    places.push({
      id:`chgis:${r.record_key}`,ancientName:r.name,aliases:[...aliases],
      candidates:[],evidence:[],anchor:okay?attr:null,precision:okay?'approximate':'unknown',
      geographyStatus:okay?'CHGIS V6 私有研究候选。两套源坐标相差不超过 1 km；不代表古址已经考证。':
        'CHGIS V6 私有研究记录：坐标缺失或冲突，保留档案，暂不投图。',
      chgis,
    });
  }
  if(!places.length)throw Error('没有与本图册年代相交的记录');
  return places;
}
// Time validity has no inferred beginning/end for public historical entries.
export function validPlaceAtTime(place,time) {
  const valid=place.chgis?[place.chgis.startYear,place.chgis.endYear]:place.gazetteer?.valid;
  return !time||!valid||valid[0]<=time.end&&valid[1]>=time.start;
}
export function placeLayer(place) {
  if(place.chgis)return place.chgis.layer;
  if(place.administration)return ['','province','prefecture','county'][place.administration.level];
  return 'other';
}
export function placeSubtitle(place) {
  if(place.chgis)return `${place.chgis.feature_type || '地名'} · ${intervalLabel(place.chgis.startYear,place.chgis.endYear)} · CHGIS 私有`;
  if(place.administration)return `${place.administration.kind} · 郡国志基准`;
  return place.gazetteer?.kind ?? place.candidates?.[0]?.name ?? '位置待考';
}
