export function isShaosong(params) {
  return params.get('world') === 'shaosong' || ['event','person','place','id'].some(k=>params.get(k)?.startsWith('shaosong-'));
}
export function novelInput(p) {
  return {events:[],places:p.places,modern:[],people:p.people,
    periods:[{id:'shaosong-1127',label:'建炎元年至二年 · 第一卷',startYear:1127,endYear:p.timeline.endYear},
      ...(p.chapters.some(c=>c.volume===2)?[{id:'shaosong-v2-1128',label:'建炎初年 · 第二卷（含追述）',startYear:1127,endYear:p.timeline.endYear}]:[])],
    polities:[{id:'shaosong-song',label:'宋'},{id:'shaosong-jin',label:'金'}],
    sources:{works:[{id:'shaosong',title:'绍宋',kind:'文学演义'}],documents:p.chapters.map(c=>({id:c.sourceId,workId:'shaosong',label:c.volume===2?`第二卷 · ${c.title}`:c.title,url:null}))},
    literature:{stories:p.events,chapters:p.chapters,parallels:[]},relationships:{participations:p.participations,relationships:[]}};
}
