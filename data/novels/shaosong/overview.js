import {eventMonthBounds} from '../../../src/timeline/model.js';
// Selected dated arrivals, not every event mentioning the emperor.
const itinerary=[[1127,8,1],[1127,12,62],[1128,2,157],[1128,3,262],[1129,1,798],[1132,1,1829],[1132,3,1858],[1132,4,1990],[1132,5,2009],[1132,7,2065],[1132,12,2139],[1134,7,2253],[1134,8,2256],[1134,9,2263],[1134,10,2267],[1135,7,2309],[1135,8,2311],[1135,9,2324],[1135,10,2380],[1135,12,2484],[1136,2,2505],[1136,3,2523],[1136,7,2548],[1136,8,2549]];
const id=n=>'shaosong-event-'+String(n).padStart(3,'0');
export function imperialEvent(events,time,limit){
  if(!time)return null;
  const index=new Map(events.map(e=>[e.id,e]));
  for(const [y,m,n] of [...itinerary].reverse()){
    const e=index.get(id(n));
    if(y*12+m<=time.end*12+(time.endMonth??12)&&e?.place?.anchor&&(!limit||e.chapter<=limit))return e;
  }
  return null;
}
const milestones=new Set([41,915,1688,1911,2055,2484,2513,2542].map(id));
export function overviewEvents(events,time){
  return events.filter(e=>milestones.has(e.id)&&(!time?.endMonth||(()=>{const [a,b]=eventMonthBounds(e.time);return a!==1||b!==12;})()));
}
