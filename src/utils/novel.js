import {registerArchiveMaps} from '../map/battlefields.js';

export function isShaosong(params) {
  return params.get('world') === 'shaosong' || ['event','person','place','id'].some(k=>params.get(k)?.startsWith('shaosong-'));
}
export function novelInput(p) {
  registerArchiveMaps(p);
  // A single chronological domain, independent of literary volumes.
  const startYear = Math.min(...p.events.map(event => event.time.startYear));
  const endYear = Math.max(...p.events.map(event => event.time.endYear));
  const periodId = 'shaosong-chronology';
  return {events:[],places:p.places,modern:[],people:p.people,
    periods:[{id:periodId,label:'绍宋纪事',startYear,endYear}],
    polities:[{id:'shaosong-song',label:'宋'},{id:'shaosong-jin',label:'金'},...(p.polities??[])],
    sources:{works:[{id:'shaosong',title:'绍宋',kind:'文学演义'}],documents:p.chapters.map(c=>({id:c.sourceId,workId:'shaosong',label:`第${c.volume??1}卷 · ${c.title}`,url:null}))},
    literature:{stories:p.events.map(event=>({...event,periodId})),chapters:p.chapters,parallels:[]},relationships:{participations:p.participations,relationships:[]}};
}

// Reader-facing dates and chapter labels; the catalog retains the original
// editorial time and geographic metadata for internal indexing.
export function novelDate(event) {
  const t=event.time;
  if(t.original){
    return t.original.replace(/；[^；]*索引.*$/,'')
      .replace(/（[^）]*(?:追述|倒推|推定|日未详|据次章|回溯)[^）]*）/g,'').trim();
  }
  return t.startYear===t.endYear?`${t.startYear}年`:`${t.startYear}—${t.endYear}年`;
}
export function novelChapter(event,catalog) {
  const c=catalog.chapters.find(ch=>ch.number===event.chapter);
  return c?`第${c.volume??1}卷 · 第${c.volumeChapter??c.number}章`:`第${event.chapter}章`;
}
export function novelBio(bio) {
  if(!bio||bio==='《绍宋》小说人物；本档案仅依据已录入章回。')return '';
  return bio.replace(/（小说人物档案，非正史定论。）/g,'').replace(/（小说人物档案，非正史定论）/g,'').trim();
}
