import {eventMonthBounds} from '../../../src/timeline/model.js';
// Curated physical presence records: [year, month, ...event IDs in narrative order].
// Explicit months override inconsistent year metadata in the Yaoshan chapters.
// A missing month carries the last attested position, not a predicted journey.
const itinerary=[
 [1127,8,1,18],[1127,10,26],[1127,11,34,40],[1127,12,62,70,72,75,78],
 [1128,1,87,92,99,100,101,105,130],[1128,2,133,134,152,157,178,186,192,195],
 [1128,3,202,229,238,262,263,264],[1128,4,301,308,318,327,369],
 [1128,7,436],[1128,10,530],[1128,11,564],[1128,12,686],
 [1129,1,720,763,797,798],[1129,2,849,873],[1129,4,938],
 [1129,6,1026,1029,1047,1116],[1129,8,1132],[1129,11,1165,1170],[1129,12,1200],
 [1130,1,1288],[1130,4,1304,1307],[1130,5,1328,1329,1338,1382],
 [1130,6,1397],[1130,8,1402],[1130,9,1405,1416],[1130,10,1424],
 [1131,1,1459],[1131,3,1512],[1131,4,1606],[1131,8,1231],
 [1132,1,1829],[1132,3,1849,1858],[1132,4,1945,1973,1990],
 [1132,5,2007,2009,2030],[1132,6,2055],[1132,7,2065],[1132,8,2080],
 [1132,11,2102],[1132,12,2132,2136,2139],[1133,10,2198],
 [1134,7,2253],[1134,8,2254,2256],[1134,9,2262,2263],
 [1134,10,2265,2267,2269,2274],[1135,1,2286],[1135,6,2299,2300],
 [1135,7,2307,2308,2309],[1135,8,2311],[1135,9,2324,2335],
 [1135,10,2336,2373,2378,2379,2380,2392],[1135,12,2452,2457,2459,2461,2462,2482,2484],
 [1136,1,2498],[1136,2,2505,2519],[1136,3,2523],
 [1136,7,2546,2548],[1136,8,2549,2555]
];
const id=n=>'shaosong-event-'+String(n).padStart(3,'0');
export function imperialEvent(events,time,limit){
  if(!time)return null;
  const index=new Map(events.map(e=>[e.id,e]));
  const target=time.end*12+(time.endMonth??12);
  for(const [y,m,...ids] of [...itinerary].reverse()){
    if(y*12+m>target)continue;
    const stops=ids.map(n=>index.get(id(n))).filter(e=>e?.place?.anchor&&(!limit||e.chapter<=limit));
    if(stops.length)return {...stops.at(-1),imperialStops:stops,imperialMonth:`${y}年${m}月`,imperialCarried:y*12+m!==target};
  }
  return null;
}
const milestones=new Set([41,915,1688,1911,2055,2484,2513,2542].map(id));
export function overviewEvents(events,time){
  return events.filter(e=>milestones.has(e.id)&&(!time?.endMonth||(()=>{const [a,b]=eventMonthBounds(e.time);return a!==1||b!==12;})()));
}
