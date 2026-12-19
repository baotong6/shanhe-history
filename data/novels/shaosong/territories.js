// Editorial, schematic territorial topology for the novel (lon, lat).
// Each cell has one owner; changing ownership never moves its shared edges.
const A=[105,34.5], B=[110,35], C=[114.8,35.5], D=[119.2,35.1], E=[121.9,37.4];
const F=[105,36.8], G=[110.2,38.2], H=[114.4,37.8], I=[119,38.1];
const J=[103.5,40.5], K=[108,41.5], L=[111.7,41], M=[116.5,42], N=[120.2,42.4], O=[124.2,40.1];
const P=[96,40], Q=[99,42], R=[104,44], S=[110,44.5], T=[116,45], U=[120,47];
const V=[95,45], W=[90,47], X=[82,46];
const edge=(...p)=>p;
const rev=p=>[...p].reverse();
const ring=(...edges)=>edges.flatMap((e,i)=>i?e.slice(1):e);
const ab=edge(A,[106.1,34.8],[107.5,34.7],[108.5,35.1],B);
const bc=edge(B,[111.2,34.9],[112.4,35.1],[113.4,35.4],C);
const cd=edge(C,[115.7,35.1],[116.6,35.3],[117.7,35.0],[118.5,35.2],D);
const de=edge(D,[120.1,35.7],[120.7,36.1],[121.1,36.8],E);
const fg=edge(F,[106.4,37.1],[107.5,37.7],[109,38.0],G);
const gh=edge(G,[111.4,37.7],[112.5,37.9],[113.4,37.5],H);
const hi=edge(H,[115.4,38.1],[116.4,37.9],[117.5,38.2],I);
const ie=edge(I,[119.5,37.8],[120.2,37.6],[120.8,37.8],E);
const af=edge(A,[104.7,35.3],[105.2,36.1],F), bg=edge(B,[110.1,36.1],[109.8,37.1],G), ch=edge(C,[115.1,36.2],[114.7,37],H), di=edge(D,[118.8,36.2],[119.1,37.1],I);
const fj=edge(F,[104.6,38],[104,39.2],J), gk=edge(G,[109.1,39],[108.3,40.2],K), hl=edge(H,[113.5,39],[112.7,40],L), im=edge(I,[118,39.5],[117.3,41],M);
const jk=edge(J,[105,40.8],[106.5,41.1],K), kl=edge(K,[109.4,41.6],[110.5,41.2],L), lm=edge(L,[113.2,41.2],[114.8,41.7],M), mn=edge(M,[118.2,42.1],N), no=edge(N,[121.8,41.6],[123.1,40.8],O);
const eo=edge(E,[121.4,38.5],[121.2,39],[122.2,39.1],[123.1,39.7],O);
const jp=edge(J,[102,39.7],[100.4,39.4],[98.5,39.7],P), pq=edge(P,[97.5,41],Q), qj=edge(Q,[100.7,41.5],[102.1,41],J);
const qr=edge(Q,[101,43],[102.5,43.6],R), rk=edge(R,[105.5,43],[107,42.5],K), ks=edge(K,[109,43],S), sl=edge(S,[111,43],[111.4,42],L), st=edge(S,[113,44.8],T), tm=edge(T,[116.1,43.5],M), tu=edge(T,[118.2,46],U), un=edge(U,[120.4,45],[120.1,43.6],N);
const coast=edge(E,[122.5,37.1],[122.1,36.8],[121.5,36.6],[120.7,36.4],[120.3,36.0],[119.4,35.4],D,[119.2,34.7],[119.8,34.3],[120.3,33.5],[120.9,32.6],[121.9,31.6],[121.5,31.1],[120.9,30.5],[121.8,29.9],[121.5,28.8],[120.6,28],[120.3,27.1],[119.6,26.2],[119.1,25.4],[118.2,24.5],[117.3,23.7],[116.5,23.2],[115.3,22.8],[114.2,22.4],[113.5,22.1],[112.4,21.8],[111.1,21.4],[110.4,20.2],[109.8,20.3],[109.5,21.5],[108.3,21.6],[107.4,22.3],[106.5,22.5],[105.2,23.1],[104,22.8],[103.2,23.8],[102.1,24.8],[101.7,26.3],[102.5,27.5],[101.8,29],[102.3,30.5],[103.1,32],[104,33.2],A);
// Southern coast starts at D; the peninsula is part of the eastern cell.
const dc=coast.slice(coast.indexOf(D));
const edCoast=coast.slice(0,coast.indexOf(D)+1);
// Postwar partition: the Qing core is a schematic Shangjing region,
// excluding Huanglong (125.15,44.43). Northern frontier remains unassigned.
const NE1=[128,42], NE2=[132,45], NE3=[126,46];
const neSouth=edge(O,[125,39.8],[126,41],NE1);
const neEast=edge(NE1,[130,42.5],NE2);
const neNorth=edge(NE2,[134,47],[132,49],[128,51],[124,51],U);
const neDivide=edge(U,[122,47],[124,46.8],NE3);
const neCoreNorth=edge(NE3,[128,46],[130,45.8],NE2);
const neCoreWest=edge(NE1,[127.1,43.2],[126.5,44.2],[126.1,45.1],NE3);
const cells=[
 ['south',ring(ab,bc,cd,dc)],
 ['peninsula',ring(de,edCoast)],
 ['westFront',ring(ab,bg,rev(fg),rev(af))],
 ['centralFront',ring(bc,ch,rev(gh),rev(bg))],
 ['eastFront',ring(cd,di,rev(hi),rev(ch))],
 ['shandong',ring(de,rev(ie),rev(di))],
 ['ordos',ring(fg,gk,rev(jk),rev(fj))],
 ['shanxi',ring(gh,hl,rev(kl),rev(gk))],
 ['hebei',ring(hi,im,rev(lm),rev(hl))],
 ['yan',ring(ie,eo,rev(no),rev(mn),rev(im))],
 ['xiaCore',ring(edge(P,[97.2,37.8],[99.3,36.8],[101.2,36.1],[103,35.7],F),fj,jp)],
 ['corridor',ring(pq,qj,jp)],
 ['northLoop',ring(qj,jk,rev(rk),rev(qr))],
 ['yinshan',ring(kl,rev(sl),rev(ks))],
 ['steppeEast',ring(lm,rev(tm),rev(st),sl)],
 ['steppeFarEast',ring(mn,rev(un),rev(tu),tm)],
 ['steppeWest',ring(qr,rk,ks,edge(S,[108,49],[103,51],[98,50],V,Q))],
 ['steppeNorth',ring(st,tu,edge(U,[116,50],[110,52],[108,49],S))],
 ['liaoWest',ring(edge(Q,V,W,X,[77,44],[73,41],[74,38],[79,36],[85,37],[91,38],P),pq)],
 ['liaodong',ring(no,neSouth,neCoreWest,rev(neDivide),un)],
 ['shangjing',ring(neEast,rev(neCoreNorth),rev(neCoreWest))],
 ['northernFrontier',ring(neDivide,neCoreNorth,neNorth)],
];
const labels={song:[112,29],jin:[121,44],qi:[117.4,36.7],xia:[103,38],mongol:[105,47],liao:[87,42]};
export function shaosongTerritories(time){
 const date=(time?.end??1127)*12+(time?.endMonth??1), after=(y,m=1)=>date>=y*12+m;
 const qi=after(1129,5)&&!after(1131,7), late=after(1136,6);
 const owner={south:'song',peninsula:after(1131,7)?'song':qi?'qi':'jin',westFront:after(1129,1)?'song':'jin',centralFront:after(1129,1)?'song':'jin',eastFront:after(1131,7)?'song':qi?'qi':'jin',shandong:after(1131,7)?'song':qi?'qi':'jin',ordos:after(1132,4)?'song':'xia',shanxi:after(1136,2)?'song':'jin',hebei:after(1136,2)?'song':'jin',yan:after(1136,4)?'song':'jin',xiaCore:after(1132,7)?'song':'xia',corridor:after(1132,6)?'liao':'xia',northLoop:after(1132,6)?'liao':'xia',yinshan:after(1132,6)?'liao':'jin',steppeEast:late?'mongol':'jin',steppeFarEast:late?'mongol':'jin',steppeWest:'mongol',steppeNorth:'mongol',liaoWest:'liao',liaodong:late?'song':'jin',shangjing:'jin',northernFrontier:late?null:'jin'};
 // Group cells into one feature per polity; cancel internal edges before tracing rings.
 const features=[];
 for(const side of Object.keys(labels)){
  const edges=new Map();
  for(const [id,raw] of cells){if(owner[id]!==side)continue;
   let p=raw.slice();if(p[0].join()===p.at(-1).join())p.pop();
   const area=p.reduce((s,a,i)=>{const b=p[(i+1)%p.length];return s+a[0]*b[1]-b[0]*a[1]},0);if(area<0)p.reverse();
   for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],k=a.join()+'|'+b.join(),r=b.join()+'|'+a.join();if(edges.has(r))edges.delete(r);else edges.set(k,[a,b]);}
  }
  const polygons=[];
  while(edges.size){const [key,[a,b]]=edges.entries().next().value;edges.delete(key);const path=[a,b];while(path.at(-1).join()!==a.join()){const next=[...edges].find(([,e])=>e[0].join()===path.at(-1).join());if(!next)break;edges.delete(next[0]);path.push(next[1][1]);}if(path.length>=4&&path[0].join()===path.at(-1).join())polygons.push([path]);}
  if(polygons.length)features.push({type:'Feature',properties:{side,label:side==='jin'&&late?[127.8,45.3]:labels[side],name:side==='jin'&&late?'清（女真）':undefined},geometry:{type:'MultiPolygon',coordinates:polygons}});
 }
 return {type:'FeatureCollection',features};
}
