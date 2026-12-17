export function isShaosong(params) {
  return params.get('world') === 'shaosong' || ['event','person','place','id'].some(k=>params.get(k)?.startsWith('shaosong-'));
}
export function novelInput(p) {
  return {events:[],places:p.places,modern:[],people:p.people,
    periods:[{id:'shaosong-1127',label:'建炎元年至二年 · 第一卷',startYear:1127,endYear:p.timeline.endYear}],
    polities:[{id:'shaosong-song',label:'宋'}],
    sources:{works:[{id:'shaosong',title:'绍宋',kind:'文学演义'}],documents:p.chapters.map(c=>({id:c.sourceId,workId:'shaosong',label:c.title,url:null}))},
    literature:{stories:p.events,chapters:p.chapters,parallels:[]},relationships:{participations:p.participations,relationships:[]}};
}
