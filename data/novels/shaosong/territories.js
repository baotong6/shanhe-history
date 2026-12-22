// Editorial territorial topology for the novel (WGS84 lon, lat).
// Cells express the existing narrative's successive areas of control, not
// surveyed historical frontiers. Curve each shared edge exactly once, then
// dissolve cells by owner. Never smooth a completed polity independently.
const A=[105,34.5], B=[110,35], C=[114.8,35.5], D=[119.35,34.85];
const F=[105,36.8], G=[110.2,38.2], H=[114.4,37.8], I=[117.67,38.42];
const J=[103.5,40.5], K=[108,41.5], L=[111.7,41], M=[116.5,42], N=[120.2,42.4], O=[124.2,40.1];
const P=[96,40], Q=[99,42], R=[104,44], S=[110,44.5], T=[116,45], U=[120,47];
const V=[95,45], W=[90,47], X=[82,46], Z=[108.4,50.4], K2=[108.32,42.17];
const pointKey=p=>p.join(',');
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const lerp=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];

// Round the interior corners using a bounded quadratic arc. Endpoints
// are retained verbatim (in particular, the three-way frontier junctions).
// No spline overshoot: each rounded corner stays inside its local triangle.
function edge(...points){
  const result=[points[0]];
  const cut=.36, steps=6;
  for(let i=1;i<points.length-1;i++){
    const p=points[i], a=lerp(p,points[i-1],cut), b=lerp(p,points[i+1],cut);
    result.push(a);
    for(let n=1;n<steps;n++){
      const t=n/steps, s=1-t;
      result.push([s*s*a[0]+2*s*t*p[0]+t*t*b[0],s*s*a[1]+2*s*t*p[1]+t*t*b[1]]);
    }
    result.push(b);
  }
  result.push(points.at(-1));
  return result.filter((p,i)=>!i||!same(p,result[i-1]));
}
const rev=p=>[...p].reverse();
const ring=(...edges)=>edges.flatMap((e,i)=>i?e.slice(1):e);

const ab=edge(A,[105.65,34.57],[106.25,34.87],[106.9,34.91],[107.5,34.69],[108.1,34.83],[108.75,35.13],[109.4,35.04],B);
const bc=edge(B,[110.65,34.84],[111.3,34.92],[111.95,35.05],[112.52,35.04],[113.15,35.34],[113.9,35.57],C);
const cd=edge(C,[115.35,35.32],[115.9,35.05],[116.55,35.27],[117.1,35.03],[117.75,34.91],[118.45,35.12],[118.93,35.02],D);
const fg=edge(F,[105.7,37.12],[106.25,37.08],[106.85,37.37],[107.43,37.68],[108.1,37.74],[108.82,37.98],[109.45,38.17],G);
const gh=edge(G,[110.85,37.99],[111.45,37.73],[112.04,37.84],[112.62,38.03],[113.3,37.65],[113.84,37.61],H);
const hi=edge(H,[115.03,38.06],[115.65,38.13],[116.35,37.92],[116.8,38.05],[117.2,38.18],I);
const af=edge(A,[104.87,35.02],[104.7,35.43],[104.89,35.82],[105.2,36.14],[105.08,36.48],F);
const bg=edge(B,[110.19,35.58],[110.13,36.12],[109.88,36.61],[109.83,37.15],[110.06,37.62],G);
const ch=edge(C,[115.03,35.95],[115.15,36.41],[114.86,36.86],[114.7,37.2],[114.5,37.54],H);
const di=edge(D,[119.01,35.43],[118.91,36.02],[119.02,36.56],[118.88,37.02],[118.43,37.39],[117.85,37.72],I);
const fj=edge(F,[104.82,37.46],[104.52,38.01],[104.33,38.67],[103.99,39.28],[103.79,39.94],J);
const gk=edge(G,[109.7,38.62],[109.1,39.15],[108.56,39.83],[108.32,40.44],[108.12,40.96],K);
const hl=edge(H,[113.99,38.43],[113.51,39.0],[113.26,39.55],[112.72,40.06],[112.21,40.63],L);
const im=edge(I,[117.34,38.78],[117.25,39.32],[117.05,39.95],[116.98,40.52],[116.8,41.23],M);
const jk=edge(J,[104.22,40.54],[105,40.83],[105.8,40.92],[106.51,41.1],[107.3,41.36],K);
const kl=edge(K,[108.77,41.63],[109.42,41.64],[110.12,41.25],[110.8,41.12],L);
const lm=edge(L,[112.43,41.04],[113.16,41.28],[114.08,41.37],[114.88,41.75],[115.74,41.84],M);
const mn=edge(M,[117.39,42.04],[118.21,42.25],[119.08,42.21],N);
const no=edge(N,[121.03,42.02],[121.83,41.64],[122.63,41.12],[123.37,40.61],O);

// A single Shandong coastal cell replaces the old "peninsula" with the
// same ownership dates; its former internal diagonal crossed the coast.
// Bohai Bay is open water, not a straight connection between peninsulas.
const dToI=edge(D,[119.39,35.2],[119.66,35.58],[120.1,35.96],[120.62,36.25],
 [120.86,36.59],[121.55,36.76],[122.16,36.86],[122.51,37.28],[122.06,37.43],
 [121.36,37.53],[120.7,37.78],[120.27,37.64],[119.95,37.23],[119.47,37.12],[119.04,37.26],[118.65,37.74],[118.03,37.99],I);
const iToO=edge(I,[117.57,38.85],[117.76,39.24],
 [118.31,39.42],[118.93,39.32],[119.49,39.84],[119.78,40.12],[120.28,40.3],[120.82,40.78],
 [121.56,40.86],[121.91,40.43],[121.63,40.13],[121.57,39.76],[121.16,39.34],
 [121.34,38.92],[121.82,39.02],[122.26,39.41],[122.96,39.59],[123.54,39.87],O);
const southOuter=edge(D,[119.52,34.42],[119.82,34.03],[120.22,33.62],[120.47,33.15],
 [120.55,32.57],[120.75,32.05],[121.16,31.68],[121.63,31.32],[121.7,30.93],
 [121.24,30.76],[120.68,30.42],[120.26,30.31],[120.61,30.1],[121.18,30.25],[121.65,29.99],
 [121.82,29.55],[121.51,29.13],[121.55,28.69],[121.16,28.33],[120.86,27.97],
 [120.52,27.5],[120.18,27.15],[119.92,26.78],[119.6,26.23],[119.44,25.98],[119.58,25.62],
 [119.19,25.51],[118.99,25.2],[118.66,24.89],[118.55,24.57],[118.11,24.45],
 [117.85,24.12],[117.47,23.9],[117.12,23.57],[116.69,23.36],[116.48,23.11],
 [115.86,22.88],[115.29,22.77],[114.75,22.82],[114.49,22.61],[114.12,22.55],
 [113.83,22.74],[113.55,22.9],[113.42,22.42],[113.13,22.05],[112.64,21.85],
 [112.16,21.91],[111.83,21.58],[111.4,21.48],[110.93,21.46],[110.48,21.23],
 [110.25,20.77],[110.15,20.38],[109.92,20.52],[109.79,21.13],[109.62,21.49],
 [109.14,21.51],[108.73,21.72],[108.3,21.59],[107.7,21.96],[107.05,22.46],
 [106.39,22.68],[105.76,23.02],[105.15,23.12],[104.51,22.9],[103.92,23.02],
 [103.45,23.48],[103.14,24.14],[102.53,24.43],[102.16,25.02],[101.87,25.65],
 [101.81,26.27],[102.13,26.95],[102.47,27.53],[102.13,28.13],[101.94,28.77],
 [102.16,29.49],[102.4,30.21],[102.86,31.02],[103.2,31.79],[103.95,32.91],[104.42,33.64],A);
const jp=edge(J,[102.73,40.16],[101.94,39.73],[101.2,39.47],[100.35,39.43],[99.49,39.56],[98.55,39.71],[97.25,39.82],P);
const pq=edge(P,[96.82,40.48],[97.48,41],[98.17,41.57],Q);
const qj=edge(Q,[99.81,41.87],[100.72,41.53],[101.48,41.23],[102.12,40.96],[102.85,40.73],J);
const qr=edge(Q,[99.8,42.47],[100.9,42.94],[101.73,43.18],[102.49,43.63],[103.24,43.86],R);
// A short common edge at the Yinshan junction keeps the postwar Western
// Liao band connected, instead of two polygons touching at a single point.
const rk=edge(R,[104.7,43.58],[105.52,43.12],[106.31,42.84],[107.03,42.49],[107.68,42.16],K2);
const kk2=edge(K,[108.11,41.86],K2);
const k2s=edge(K2,[108.91,42.94],[109.21,43.57],[109.48,44.22],[109.75,44.45],[109.90,44.5],S);
const sl=edge(S,[110.18,44.5],[110.42,44.35],[110.67,43.99],[110.91,43.12],[111.34,42.42],[111.55,41.71],L);
const st=edge(S,[111.04,44.63],[112.05,44.75],[113.09,44.93],[114.04,44.78],[115.1,44.87],T);
const tm=edge(T,[115.9,44.31],[116.1,43.61],[116.38,42.9],M);
const tu=edge(T,[116.82,45.46],[117.62,45.86],[118.42,46.12],[119.25,46.72],U);
const un=edge(U,[120.29,46.22],[120.4,45.39],[120.11,44.61],[120.09,43.66],N);
const pf=edge(P,[96.55,39.18],[97.23,38.42],[98.08,37.77],[99.11,37.2],[100.12,36.72],[101.13,36.12],
 [102.25,35.83],[103.1,35.7],[104.18,36.14],F);

// The same two segments meet twice along the old steppe/Western Liao
// outline. Split them into explicit shared edges before smoothing.
const sz=edge(S,[109.55,45.4],[109.04,46.16],[108.43,47.02],[108.18,48.09],[108.29,49.28],Z);
const zv=edge(Z,[107.12,50.61],[105.03,50.78],[103.24,50.8],[101.43,50.62],[99.86,50.27],[98.23,49.62],[96.52,47.65],V);
const vq=edge(V,[96.2,44.32],[97.35,43.46],[98.14,42.62],Q);
const uz=edge(U,[119.03,48.28],[117.62,49.36],[116.04,50.18],[114.29,51.25],
 [112.32,51.7],[110.64,51.15],[109.13,50.52],Z);
const vp=edge(V,[93.38,45.41],[91.7,46.32],W,[87.83,47.46],[85.34,47.12],[83.45,46.62],X,
 [80.09,45.53],[78.53,44.86],[77,44],[75.63,42.8],[74.12,41.82],[73,41],
 [73.41,39.36],[74.13,38.0],[75.64,37.27],[77.55,36.49],[79,36],[81,36.24],[83.1,36.79],
 [85,37],[87.18,37.45],[89.2,37.9],[91,38],[92.72,38.65],[94.39,39.36],P);

// Postwar Qing core remains the smaller Shangjing region; Huanglong
// (125.15,44.43) is excluded. No reassignment of the northern frontier.
const NE1=[128,42], NE2=[132,45], NE3=[126,46];
const neSouth=edge(O,[124.64,40.33],[125.2,40.51],[125.6,40.89],[126.2,41.2],[127.04,41.65],NE1);
const neEast=edge(NE1,[128.75,42.09],[129.57,42.38],[130.24,42.77],[130.91,43.38],[131.52,44.2],NE2);
const neNorth=edge(NE2,[133.2,45.78],[133.81,46.86],[133.45,48.03],[132.31,49.18],
 [130.64,50.36],[128.51,50.85],[126.28,51.14],[124.49,50.84],[122.64,49.78],[121.14,48.16],U);
const neDivide=edge(U,[121.31,47.08],[122.29,46.98],[123.81,46.84],[124.88,46.49],NE3);
const neCoreNorth=edge(NE3,[127.04,45.96],[128.17,46.11],[129.43,45.8],[130.71,45.55],NE2);
const neCoreWest=edge(NE1,[127.49,42.62],[127.08,43.3],[126.53,44.19],[126.15,45.08],NE3);

export const shaosongTerritoryCells=[
 ['south',ring(ab,bc,cd,southOuter)],
 ['westFront',ring(ab,bg,rev(fg),rev(af))],
 ['centralFront',ring(bc,ch,rev(gh),rev(bg))],
 ['eastFront',ring(cd,di,rev(hi),rev(ch))],
 ['shandong',ring(dToI,rev(di))],
 ['ordos',ring(fg,gk,rev(jk),rev(fj))],
 ['shanxi',ring(gh,hl,rev(kl),rev(gk))],
 ['hebei',ring(hi,im,rev(lm),rev(hl))],
 ['yan',ring(iToO,rev(no),rev(mn),rev(im))],
 ['xiaCore',ring(pf,fj,jp)],
 ['corridor',ring(pq,qj,jp)],
 ['northLoop',ring(qj,jk,kk2,rev(rk),rev(qr))],
 ['yinshan',ring(kl,rev(sl),rev(k2s),rev(kk2))],
 ['steppeEast',ring(lm,rev(tm),rev(st),sl)],
 ['steppeFarEast',ring(mn,rev(un),rev(tu),tm)],
 ['steppeWest',ring(qr,rk,k2s,sz,zv,vq)],
 ['steppeNorth',ring(st,tu,uz,rev(sz))],
 ['liaoWest',ring(rev(vq),vp,pq)],
 ['liaodong',ring(no,neSouth,neCoreWest,rev(neDivide),un)],
 ['shangjing',ring(neEast,rev(neCoreNorth),rev(neCoreWest))],
 ['northernFrontier',ring(neDivide,neCoreNorth,neNorth)],
];
const labels={song:[112,29],jin:[121,44],qi:[117.4,36.7],xia:[103,38],mongol:[105,47],liao:[87,42]};
const opacity={song:.34,jin:.31,qi:.34,xia:.34,mongol:.20,liao:.30};

const area=p=>p.reduce((sum,a,i)=>{const b=p[(i+1)%p.length];return sum+a[0]*b[1]-b[0]*a[1];},0)/2;
const segmentKey=(a,b)=>{const x=pointKey(a),y=pointKey(b);return x<y?x+'|'+y:y+'|'+x;};

// Index undirected segments once. Each incident cell's edge is oriented
// with its interior to the left. The same shared segment is thus used
// in opposite directions by neighbouring cells, exactly (not approximately).
const segments=new Map();
for(const [cell,raw] of shaosongTerritoryCells){
  const p=raw.slice(0,-1);
  if(area(p)<0)p.reverse();
  for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length],key=segmentKey(a,b);
    if(!segments.has(key))segments.set(key,[]);
    segments.get(key).push({cell,a,b});
  }
}

function contains(ring,p){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const a=ring[i],b=ring[j];
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }
  return inside;
}
function polygonize(edges){
  const outgoing=new Map(),remaining=new Set(edges);
  for(const e of edges){
    const key=pointKey(e.a);
    if(!outgoing.has(key))outgoing.set(key,[]);
    outgoing.get(key).push(e);
  }
  const rings=[];
  while(remaining.size){
    const start=remaining.values().next().value,path=[start.a];let current=start;
    while(current){
      remaining.delete(current);path.push(current.b);
      if(same(current.b,start.a))break;
      const candidates=(outgoing.get(pointKey(current.b))??[]).filter(e=>remaining.has(e));
      const back=Math.atan2(current.a[1]-current.b[1],current.a[0]-current.b[0]);
      const clockwise=e=>(back-Math.atan2(e.b[1]-e.a[1],e.b[0]-e.a[0])+Math.PI*2)%(Math.PI*2);
      current=candidates.sort((a,b)=>clockwise(a)-clockwise(b))[0];
    }
    if(path.length>=4&&same(path[0],path.at(-1)))rings.push(path);
  }
  const polygons=rings.filter(p=>area(p)>0).map(p=>[p]);
  // Negative rings are holes, not additional filled polygons.
  for(const hole of rings.filter(p=>area(p)<0)){
    const shell=polygons.filter(p=>contains(p[0],hole[0])).sort((a,b)=>area(a[0])-area(b[0]))[0];
    if(shell)shell.push(hole);
  }
  return polygons;
}

// Stitch undirected segments into maximal lines. A frontier is painted
// exactly once, including at a three-polity junction.
function stitchLines(edges){
  const neighbors=new Map(),remaining=new Set(edges);
  for(const e of edges)for(const p of [e.a,e.b]){
    const key=pointKey(p);if(!neighbors.has(key))neighbors.set(key,[]);
    neighbors.get(key).push(e);
  }
  const lines=[];
  function walk(start,e){
    const path=[start];let point=start;
    while(e){
      remaining.delete(e);point=same(point,e.a)?e.b:e.a;path.push(point);
      if(same(point,start))break;
      const next=neighbors.get(pointKey(point));
      if(next.length!==2)break;
      e=next.find(item=>remaining.has(item));
    }
    lines.push(path);
  }
  for(const [key,items] of neighbors)if(items.length!==2)
    for(const e of items)if(remaining.has(e))walk(pointKey(e.a)===key?e.a:e.b,e);
  while(remaining.size){const e=remaining.values().next().value;walk(e.a,e);}
  return lines;
}
const frames=new Map();
function frame(owner,late){
  const key=Object.values(owner).join('|');
  if(frames.has(key))return frames.get(key);
  const borders=new Map(),byOwner=new Map(Object.keys(labels).map(side=>[side,[]]));
  for(const uses of segments.values()){
    const sides=uses.map(e=>owner[e.cell]??null);
    if(sides.length===2&&sides[0]===sides[1])continue;
    for(let i=0;i<uses.length;i++)if(sides[i])byOwner.get(sides[i]).push(uses[i]);
    const occupied=sides.filter(Boolean);
    if(!occupied.length)continue;
    const type=occupied.length===2?'shared':occupied[0];
    if(!borders.has(type))borders.set(type,[]);
    borders.get(type).push(uses[0]);
  }
  const features=[];
  for(const [side,edges] of byOwner){
    const polygons=polygonize(edges);
    if(polygons.length)features.push({type:'Feature',
      properties:{kind:'territory',topology:true,side,fillOpacity:opacity[side],label:side==='jin'&&late?[127.8,45.3]:labels[side],name:side==='jin'&&late?'清（女真）':undefined},
      geometry:{type:'MultiPolygon',coordinates:polygons}});
  }
  // Draw outer outlines first and common frontiers last. Fill features are
  // stroke-free, so no double strokes or differently simplified seams.
  for(const [type,edges] of [...borders].sort(([a],[b])=>Number(a==='shared')-Number(b==='shared'))){
    features.push({type:'Feature',properties:{kind:'territory-border',topology:true,border:type==='shared'?'shared':'outer',side:type==='shared'?undefined:type},
      geometry:{type:'MultiLineString',coordinates:stitchLines(edges)}});
  }
  frames.set(key,features);
  return features;
}

export function shaosongTerritories(time){
  const year=time?.end??1127,month=time?.endMonth??1;
  const date=year*12+month, after=(y,m=1)=>date>=y*12+m;
  const qi=after(1129,5)&&!after(1131,7),late=after(1136,6);
  // Ownership dates unchanged from the established narrative.
  const owner={south:'song',westFront:after(1129,1)?'song':'jin',centralFront:after(1129,1)?'song':'jin',eastFront:after(1131,7)?'song':qi?'qi':'jin',shandong:after(1131,7)?'song':qi?'qi':'jin',ordos:after(1132,4)?'song':'xia',shanxi:after(1136,2)?'song':'jin',hebei:after(1136,2)?'song':'jin',yan:after(1136,4)?'song':'jin',xiaCore:after(1132,7)?'song':'xia',corridor:after(1132,6)?'liao':'xia',northLoop:after(1132,6)?'liao':'xia',yinshan:after(1132,6)?'liao':'jin',steppeEast:late?'mongol':'jin',steppeFarEast:late?'mongol':'jin',steppeWest:'mongol',steppeNorth:'mongol',liaoWest:'liao',liaodong:late?'song':'jin',shangjing:'jin',northernFrontier:late?null:'jin'};
  return {type:'FeatureCollection',version:3,caption:`《绍宋》· ${year} 年 ${month} 月疆域示意`,features:frame(owner,late)};
}
