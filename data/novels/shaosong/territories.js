// Schematic political geography of the novel, not surveyed borders.
// Coordinates are longitude/latitude. Shared frontiers are reused in reverse.
const coast=[[121,37],[122,36.8],[120,35],[120.5,32],[122,30],[120,27],[117,24],[114,22.3],[110,20],[108,21.5],[106,22]];
const south=[[104,23],[102,25],[104,28],[101,30],[103,33],[105,34.5]];
const fronts=[[[105,34.5],[108,35],[110,35],[112,35.5],[115,35.8],[118,36.5],[121,37]],[[105,35.5],[108,35.7],[110,35.2],[113,35.3],[116,36],[118,36.5],[121,37]],[[105,36],[107,36.1],[109,36.2],[110,36],[112,35.9],[114,36.2],[116,37.1],[117,37.5],[119,38],[121,37]]];
const north=[[121,39],[124,40],[126,42],[130,43],[133,46],[131,49],[125,51],[120,49],[116,46],[113,43],[110,41],[108,39]];
const xia=[[96,40],[99,42],[104,42],[108,41],[109,39],[110,38],[108,36.5],[105,36],[102,36],[99,38]];
const mongol=[[94,46],[98,50],[106,52],[115,50],[120,47],[116,44],[110,43],[103,44],[98,43]];
const liaoEarly=[[82,43],[87,47],[94,48],[98,45],[95,42],[90,41],[85,41]];
const liaoWest=[[72,39],[75,43],[81,46],[89,47],[95,44],[96,40],[93,38],[87,39],[80,37],[75,37]];
const corridor=[[96,40],[99,42],[104,42],[104,39],[102,36],[99,38]];
const loop=[[104,42],[108,42],[110,41],[109,39],[106,39],[104,40]];
const qi=[[115.5,36.1],[118,36.5],[121,37],[122,37.5],[120,38],[117,37.8],[115.5,37]];
const finalFront=[[105,36],[108,39],[110,41],[114,42],[118,42],[121,42],[124,44],[126,44],[127,42],[124,40],[121,39],[121,37]];
const qing=[[126,44],[124,47],[126,50],[130,49],[133,47],[132,44],[129,43]];
// Round each vertex gently, then densify edges. Keep displacement small
// relative to the original schematic control points.
function soften(ring){
  const rounded=[];
  for(let i=0;i<ring.length;i++){
    const a=ring[(i+ring.length-1)%ring.length],b=ring[i],c=ring[(i+1)%ring.length];
    const mix=(p,q,t)=>p.map((v,j)=>v+(q[j]-v)*t);
    const entry=mix(b,a,.12),exit=mix(b,c,.12);
    for(let k=0;k<=5;k++){
      const t=k/5;rounded.push(mix(mix(entry,b,t),mix(b,exit,t),t));
    }
  }
  return rounded;
}
function feature(side,ring,label, name){return {type:'Feature',properties:{side,label,name},geometry:{type:'Polygon',coordinates:[[...ring,ring[0]]]}};}
export function shaosongTerritories(time){
  const date=(time?.end??1127)*12+(time?.endMonth??1);
  const after=(y,m=1)=>date>=y*12+m;
  const late=after(1136,6), xiaGone=after(1132,7), qiAlive=after(1129,5)&&!after(1131,7);
  const front=late?finalFront:fronts[after(1131,7)?2:after(1129)?1:0];
  const songFront=late?front:[...front];
  const song=feature('song',[...songFront,...coast.slice(1),...south], [112,29]);
  const jin=late?feature('jin',qing,[129,47],'清（女真）'):feature('jin',[...front,...north], [121,44]);
  const features=[song,jin,feature('mongol',mongol,[105,47]),feature('liao',after(1132)?liaoWest:liaoEarly,[87,43])];
  if(!xiaGone)features.push(feature('xia',xia,[103,39]));
  else features.push(feature('liao',corridor,null),feature('liao',loop,null),feature('song',[[104,39],[106,39],[109,39],[110,38],[108,36.5],[105,36],[102,36]],null));
  if(qiAlive)features.push(feature('qi',qi,[118.5,37.2]));
  return {type:'FeatureCollection',features};
}
