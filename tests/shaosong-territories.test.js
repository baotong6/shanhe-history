import test from 'node:test';
import assert from 'node:assert/strict';
import {shaosongTerritoryCells,shaosongTerritories} from '../data/novels/shaosong/territories.js';

const phases=[[1127,1],[1129,1],[1129,5],[1131,7],[1132,4],[1132,6],[1132,7],[1136,2],[1136,4],[1136,6]];
const key=p=>p.join(',');
const segmentKey=(a,b)=>[key(a),key(b)].sort().join('|');
const segments=ring=>ring.slice(1).map((b,i)=>[ring[i],b]);
const signedArea=ring=>segments(ring).reduce((sum,[a,b])=>sum+a[0]*b[1]-b[0]*a[1],0)/2;
const absArea=ring=>Math.abs(signedArea(ring));
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const opposite=(a,b)=>a>1e-10&&b< -1e-10||a< -1e-10&&b>1e-10;
const properCross=([a,b],[c,d])=>opposite(cross(a,b,c),cross(a,b,d))&&opposite(cross(c,d,a),cross(c,d,b));

function inside(ring,p){
  let yes=false;
  for(const [a,b] of segments(ring))
    if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])yes=!yes;
  return yes;
}
const contains=(polygon,p)=>inside(polygon[0],p)&&!polygon.slice(1).some(ring=>inside(ring,p));
const fills=frame=>frame.features.filter(f=>f.properties.kind==='territory');
const ownerAt=(frame,p)=>fills(frame).find(f=>f.geometry.coordinates.some(poly=>contains(poly,p)))?.properties.side;
function insideProbe(ring){
  const [a,b]=segments(ring)[0];
  const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
  // A point just to the left of the oriented exterior edge.
  return [(a[0]+b[0])/2-dy/length*1e-6,(a[1]+b[1])/2+dx/length*1e-6];
}

test('territorial cells are simple closed rings sharing exact, opposite edges',()=>{
  const edgeUse=new Map();
  for(const [name,ring] of shaosongTerritoryCells){
    assert.deepEqual(ring[0],ring.at(-1),name);
    assert.ok(absArea(ring)>.01,name);
    const points=ring.slice(0,-1).map(key);
    assert.equal(new Set(points).size,points.length,name+' repeats a non-closing vertex');
    const edges=segments(ring);
    for(let i=0;i<edges.length;i++)for(let j=i+2;j<edges.length;j++){
      if(i===0&&j===edges.length-1)continue;
      assert.ok(!properCross(edges[i],edges[j]),name+' self-intersection');
    }
    const sign=Math.sign(signedArea(ring));
    for(const [a,b] of edges){
      const k=segmentKey(a,b),direction=(key(a)<key(b)?1:-1)*sign;
      if(!edgeUse.has(k))edgeUse.set(k,[]);
      edgeUse.get(k).push(direction);
    }
  }
  assert.ok([...edgeUse.values()].some(xs=>xs.length===2));
  for(const xs of edgeUse.values()){
    assert.ok(xs.length<=2,'more than two cells on one edge');
    if(xs.length===2)assert.equal(xs[0],-xs[1],'shared edge directions must oppose');
  }
  // No crossing or interior containment between different base cells.
  for(let i=0;i<shaosongTerritoryCells.length;i++)for(let j=i+1;j<shaosongTerritoryCells.length;j++){
    const [a,ra]=shaosongTerritoryCells[i],[b,rb]=shaosongTerritoryCells[j];
    for(const ea of segments(ra))for(const eb of segments(rb))assert.ok(!properCross(ea,eb),a+' crosses '+b);
    const ar=signedArea(ra)>0?ra:[...ra].reverse(),br=signedArea(rb)>0?rb:[...rb].reverse();
    assert.ok(!inside(ra,insideProbe(br))&&!inside(rb,insideProbe(ar)),a+' overlaps '+b);
  }
});

test('each narrative phase dissolves territory without overlap, loss or duplicate frontier strokes',()=>{
  const total=shaosongTerritoryCells.reduce((sum,[,r])=>sum+absArea(r),0);
  const frontier=absArea(shaosongTerritoryCells.find(([name])=>name==='northernFrontier')[1]);
  for(const [end,endMonth] of phases){
    const frame=shaosongTerritories({end,endMonth}),label=end+'-'+endMonth;
    const polygons=fills(frame).flatMap(f=>f.geometry.coordinates.map(p=>({p,side:f.properties.side})));
    const fillEdges=new Map();
    let coveredArea=0;
    for(const {p,side} of polygons){
      assert.ok(signedArea(p[0])>0,label+' '+side+' exterior winding');
      for(const hole of p.slice(1))assert.ok(signedArea(hole)<0,label+' hole winding');
      coveredArea+=p.reduce((sum,r)=>sum+signedArea(r),0);
      for(const r of p)for(const [a,b] of segments(r)){
        const k=segmentKey(a,b);fillEdges.set(k,(fillEdges.get(k)??0)+1);
      }
    }
    const expected=total-(end===1136&&endMonth>=6?frontier:0);
    assert.ok(Math.abs(coveredArea-expected)<1e-7,label+' lost or duplicated area');
    for(let i=0;i<polygons.length;i++)for(let j=i+1;j<polygons.length;j++){
      const a=polygons[i],b=polygons[j];
      assert.ok(!contains(a.p,insideProbe(b.p[0]))&&!contains(b.p,insideProbe(a.p[0])),label+' overlap: '+a.side+'/'+b.side);
      for(const ra of a.p)for(const rb of b.p)for(const ea of segments(ra))for(const eb of segments(rb))
        assert.ok(!properCross(ea,eb),label+' crossing: '+a.side+'/'+b.side);
    }
    const lines=new Map();
    for(const f of frame.features.filter(f=>f.properties.kind==='territory-border')){
      for(const line of f.geometry.coordinates)for(const [a,b] of segments(line)){
        const k=segmentKey(a,b);
        assert.ok(!lines.has(k),label+' frontier drawn twice');
        lines.set(k,f.properties.border);
        assert.equal(fillEdges.get(k),f.properties.border==='shared'?2:1,label+' incorrect frontier incidence');
      }
    }
    assert.equal(lines.size,fillEdges.size,label+' missing boundary segment');
  }
});

test('ownership chronology and restrained postwar Qing core are retained',()=>{
  const at=(end,endMonth)=>shaosongTerritories({end,endMonth});
  assert.equal(ownerAt(at(1127,1),[103,38]),'xia');
  assert.equal(ownerAt(at(1132,7),[103,38]),'song');
  assert.equal(ownerAt(at(1129,5),[117.4,36.7]),'qi');
  assert.equal(ownerAt(at(1131,7),[117.4,36.7]),'song');
  const late=at(1136,6),qing=fills(late).find(f=>f.properties.side==='jin');
  assert.equal(qing.properties.name,'清（女真）');
  assert.equal(ownerAt(late,[127.8,45.3]),'jin');
  assert.notEqual(ownerAt(late,[125.15,44.43]),'jin');
  assert.match(late.caption,/疆域示意/);
});
