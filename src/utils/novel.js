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
    sources:{works:[{id:'shaosong',title:'绍宋',kind:'文学演义'}],documents:p.chapters.map(c=>({id:c.sourceId,workId:'shaosong',label:`第${["一","二","三","四","五","六"][((c.volume??1)-1)]??(c.volume??1)}卷 · ${c.title}`,url:null}))},
    literature:{stories:p.events.map(event=>({...event,periodId})),chapters:p.chapters,parallels:[]},relationships:{participations:p.participations,relationships:[]}};
}

export {novelDate, novelChapter, novelBio} from './novel-format.js';
