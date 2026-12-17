// Editorial browsing windows, not exclusive dynastic reign dates.
export const historyStages = [
  ['spring-autumn','春秋战国',-770,-221],
  ['qin','秦与楚汉',-221,-202],
  ['western-han','西汉',-202,9],
  ['eastern-han','新莽与东汉',9,220],
  ['three-kingdoms','三国',150,280,true,{label:'《三国志》',href:'./sgz.html'}],
  ['jin','两晋南北朝',265,589],
  ['sui-tang','隋唐',581,907],
  ['five-dynasties','五代十国',907,960],
  ['song','宋辽金夏',960,1279],
  ['yuan','元',1271,1368],
  ['ming','明',1368,1644],
  ['qing','清',1644,1912],
].map(([id,label,startYear,endYear,available=false,source=null])=>({id,label,startYear,endYear,available,source}));
export function stageRange({startYear,endYear}) {
  const year = n => n < 0 ? `前${-n}` : String(n);
  return `${year(startYear)}—${year(endYear)}`;
}

// Literary worlds are separate from historical browsing windows.
export const novelStages = [
  {id:'three-kingdoms-romance',label:'三国演义',setting:'汉末三国',available:true,action:'literary-filter'},
  {id:'shaosong',label:'绍宋',setting:'南宋初年',available:true,action:'shaosong'},
];
