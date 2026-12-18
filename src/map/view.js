import {archiveLink} from '../components/war-links.js';
import {battleCampaign} from './battlefields.js';
import {sharedGeometry, battleSeries, battleName, battleForPlace, battleGroups, battlePhase, battleBackground, battleRoster, battleFitPadding, battleDirectory, battleKey} from './battle.js';
import {personHref} from '../utils/links.js';
import {byId, element} from '../utils/dom.js';
import {isLiterary} from '../utils/catalog.js';
import {clusterPoints, collapseSceneGroups} from './clustering.js';
import {placeTitle} from '../search/index.js';
import {validPlaceAtTime} from '../utils/local-places.js';

const NATIONAL = [[17.5, 73], [54, 135]];
const FOCUS = [[24, 98], [44, 124]];
const RELIEF_BOUNDS = [[8, 65], [60, 151]];
const WORLD_BOUNDS = [[-85.05112878, -180], [85.05112878, 180]];
const FEATURES = [
  {name:'青 藏 高 原', lat:32.4, lon:89.5, min:3, max:7},
  {name:'秦 岭', lat:33.9, lon:106.0, min:5, max:8},
  {name:'太 行 山', lat:37.4, lon:113.1, min:5, max:8},
  {name:'黄 河', lat:36.0, lon:110.2, min:4, max:8, water:true},
  {name:'长 江', lat:28.9, lon:109.6, min:4, max:8, water:true},
  {name:'东 海', lat:28.5, lon:126.5, min:3, max:8, water:true},
  {name:'南 海', lat:19.2, lon:115.1, min:3, max:8, water:true},
];

export function mountMap({modern, people=[], historicalPlaces = [], scenePlaces = [], onPlace, onCluster, onEmpty, boundaryProvider, archiveNavigation, chapterLabel=event=>`第${event.chapter??'—'}章`}) {
  const L = globalThis.L;
  const sceneIndex = new Map(scenePlaces.map(place=>[place.id,place]));
  const map = L.map('map', {
    minZoom: 3, maxZoom: 18, zoomSnap: 0.25, zoomDelta: 1,
    zoomControl: false, worldCopyJump: true, doubleClickZoom: true,
  });
  map.attributionControl.setPrefix(false);
  L.control.scale({maxWidth: 105, imperial: false}).addTo(map);
  map.createPane('world-relief').style.zIndex = 185;
  map.createPane('relief').style.zIndex = 190;
  map.createPane('relief-labels').style.zIndex = 515;
  map.getPane('relief-labels').style.pointerEvents = 'none';
  L.imageOverlay(new URL('../../assets/map/world.webp', import.meta.url).href, WORLD_BOUNDS, {
    pane: 'world-relief',
  }).addTo(map);
  const relief = L.imageOverlay(new URL('../../assets/map/relief.webp', import.meta.url).href, RELIEF_BOUNDS, {
    pane: 'relief', attribution: '<a href="https://www.naturalearthdata.com/">地形资料</a>',
  }).addTo(map);
  const streets = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap 贡献者</a>',
  });
  const labels = L.layerGroup().addTo(map);
  const markers = L.layerGroup().addTo(map);
  map.createPane('battle-overlay').style.zIndex = 550;
  map.getPane('battle-overlay').style.pointerEvents = 'none';
  map.createPane('battle-points').style.zIndex = 560;
  const battle = L.layerGroup().addTo(map);
  const battlePanel = byId('battle-panel');
  let missionLegend = null;
  function clearMissionLegend(){if(missionLegend){missionLegend.remove();missionLegend=null;}}
  let battleEvent = null, series = [], previousView = null, onReturn = null;
  let archiveNav=null, battleTimer=null, openArchiveMap=null;
  const playButton=byId('battle-play');
  function stopBattlePlayback(){
    clearInterval(battleTimer);
    battleTimer=null;
    if(playButton)playButton.textContent='播放';
  }
  const closeButton=byId("battle-close");
  function restoreBattle(){const callback=onReturn;clearBattle();callback?.();}
  function clearBattle() { stopBattlePlayback(); archiveNav=null; openArchiveMap=null; cancelAnimationFrame(missionAnimation); missionPrevious=null; flightPrevious=null; clearMissionLegend(); onReturn=null; battle.clearLayers(); battleEvent = null; series = []; if(battlePanel) battlePanel.hidden = true; if(previousView){const v=previousView;previousView=null;map.setView(v.center,v.zoom,{animate:false});drawMarkers();drawLabels();} }
  function battleColor(side){if(battleEvent?.schematic?.battlefield?.startsWith('xia-'))return ({song:'#dc5656',xia:'#a98635',liao:'#5285cc',jin:'#9b79ce',mongol:'#369575'})[side]??'#a98635';return ({song:'#285e89',jin:'#a23f30',qi:'#895069',neutral:'#a36b28'})[side]??'#a36b28';}
  function battleSymbol(kind){
    const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 32 32');svg.setAttribute('aria-hidden','true');
    // Ancient troop silhouettes, shared by every battlefield.
    if (['troops','cavalry','heavyCavalry','archers','guard'].includes(kind)) {
      svg.setAttribute('viewBox','0 0 144 72');
      const horse='M12 32 Q4 27 3 39 L8 34 L13 41 Q25 46 43 39 L50 24 L60 28 L65 23 L58 14 L53 12 L51 5 L47 13 L40 28 Q27 25 12 32Z M16 39 L12 50 L6 56 M23 40 L26 51 L20 58 M39 38 L46 48 L56 48 M43 36 L39 49 L43 58 M13 33 Q2 24 1 43 M30 3 A5 5 0 1 0 30 13 A5 5 0 1 0 30 3 M25 14 L34 14 L38 29 L27 30Z M28 26 L24 39 L34 44 L37 40 L31 35 L35 26Z M32 17 L44 22 L51 20 M38 24 L60 0';
      const mounted=kind==='cavalry'||kind==='heavyCavalry';
      function shape(parent,tag,attrs){const el=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);parent.append(el);return el;}
      for(let col=0;col<(mounted?2:3);col++) {
        const group=shape(svg,'g',{transform:mounted?`translate(${3+col*72} 5)`:`translate(${27+col*44} 34)`,fill:'currentColor',stroke:'currentColor','stroke-linecap':'round','stroke-linejoin':'round'});
        if(mounted){
          shape(group,'path',{d:horse, 'stroke-width':2.5});
          if(kind==='heavyCavalry')shape(group,'path',{d:'M13 30 Q28 26 42 30 L39 43 H15Z M20 30V42 M28 29V43 M35 29V42',fill:'none',stroke:'#fff5dc','stroke-width':2});
        }else{
          shape(group,'circle',{cy:-12,r:7,'stroke-width':2});
          if(kind==='archers'){
            shape(group,'path',{d:'M0 -5V19 M11 -21Q35 -1 11 19Z',fill:'none','stroke-width':3});
          }else{
            shape(group,'rect',{x:-9,y:-2,width:18,height:25,rx:4,'stroke-width':2});
            shape(group,'path',{d:'M15 -27V23',fill:'none','stroke-width':3});
          }
        }
      }
      if(kind==='guard')shape(svg,'path',{d:'M71 45V3H108L99 13L108 23H71',fill:'currentColor',stroke:'#fff5dc','stroke-width':1.5,'stroke-linejoin':'round'});
      return svg;
    }
    const shapes={artillery:'M3 28H29 M7 27L16 10L25 27 M16 10L28 4 M16 10L5 17 M4 17H10V23H4Z M27 4L29 10', siege:'M3 27H29 M5 23V13L16 5L27 13V23Z M8 27a3 3 0 1 0 6 0a3 3 0 1 0 -6 0 M20 27a3 3 0 1 0 6 0a3 3 0 1 0 -6 0', wall:'M2 25V10H7V15H12V10H17V15H22V10H30V25Z', cavalry:'M3 25L9 13L16 16L22 5L28 9L25 17L29 25H23L19 20L13 25Z', platform:'M3 12H29V16H3Z M7 16V28H10V16 M22 16V28H25V16 M16 12V2L27 6L16 8', ship:'M3 21 Q16 34 29 21Z M16 20V3L27 18H16Z',fire:'M16 29C2 27 3 16 12 7Q11 17 17 14L21 3Q35 24 16 29Z',person:'M16 3a5 5 0 1 0 0 10a5 5 0 1 0 0 -10 M6 29V23Q16 10 26 23V29Z',troops:'M4 8H28V25H4Z M4 8L28 25M28 8L4 25',camp:'M2 3H30V29H2Z M4 15L10 6L16 15Z M16 15L22 6L28 15Z M4 26L10 17L16 26Z M16 26L22 17L28 26Z',bridge:'M3 8H29V24H3Z M9 8V24M16 8V24M23 8V24'};
    const path=document.createElementNS(ns,'path');path.setAttribute('d',shapes[kind]??shapes.person);path.setAttribute('fill','currentColor');path.setAttribute('stroke','#fff5dc');path.setAttribute('stroke-width','1.4');path.setAttribute('stroke-linejoin','round');svg.append(path);return svg;
  }
  // Mission progress follows the selected narrative event, not the chapter alone.
  const missionStops={1792:0,1793:0,1794:1,1795:2,1796:3,1797:4,1798:5,1799:9,1800:9,1801:10,1802:10,1803:11,1804:12,1805:13,1806:14,1808:14,1809:14,1810:15,1814:15,1815:15,1816:15,1838:15};
  let missionPrevious=null, missionAnimation=0, flightPrevious=null, legendKey=null;
  function archiveTarget(label,target) {
    if(!archiveNav.withinMap)return archiveLink(label,target.href,archiveNav.embed);
    const button=element('button','',label);
    button.type='button';
    button.onclick=()=>openArchiveMap?.(target.mapKey);
    return button;
  }

  function drawArchiveTargets(geometry){
    if(!archiveNav?.targets.length)return;
    const frame=L.latLngBounds(geometry.bounds);
    for(const [index,target] of archiveNav.targets.entries()){
      if(!target.point)continue;
      const outside=!frame.contains(target.point);
      const inset=(min,max,value)=>Math.max(min+(max-min)*.04,Math.min(max-(max-min)*.04,value));
      const point=outside?[
        inset(frame.getSouth(),frame.getNorth(),target.point[0]),
        inset(frame.getWest(),frame.getEast(),target.point[1]),
      ]:target.point;
      if(target.bounds&&!outside){
        L.rectangle(target.bounds,{pane:'battle-overlay',interactive:false,color:'#f3d288',
          weight:1.2,dashArray:'5 5',fillOpacity:.045}).addTo(battle);
      }
      const link=archiveTarget(outside?`${index+1}↗`:String(index+1),target);
      link.className='archive-map-marker';
      link.title=target.label+(outside?'（图外）':'');
      link.setAttribute('aria-label',target.label);
      L.DomEvent.disableClickPropagation(link);
      L.marker(point,{pane:'battle-points',keyboard:false,zIndexOffset:800,
        icon:L.divIcon({className:'archive-map-target',html:link,iconSize:[28,28],iconAnchor:[14,14]})
      }).addTo(battle);
    }
  }

  function renderArchiveNavigation(key){
    const block=byId('battle-archive-nav');
    archiveNav=archiveNavigation?.(key)??null;
    if(!block)return;
    block.hidden=!archiveNav;
    block.replaceChildren();
    if(!archiveNav)return;
    const breadcrumbs=element('nav','battle-archive-crumbs');
    breadcrumbs.setAttribute('aria-label','战事地图路径');
    if(archiveNav.withinMap){
      for(const [name,mapKey] of archiveNav.mapTrail)
        breadcrumbs.append(archiveTarget(name,{mapKey}),element('span','','›'));
    }else{
      for(const [name,href] of archiveNav.breadcrumbs)
        breadcrumbs.append(archiveLink(name,href,archiveNav.embed),element('span','','›'));
    }
    breadcrumbs.append(element('span','',battleName(series[0])));
    block.append(breadcrumbs);
    if(archiveNav.targets.length){
      const links=element('div','battle-archive-links');
      for(const [index,target] of archiveNav.targets.entries())
        links.append(archiveTarget(`${index+1}. ${target.label}`,target));
      block.append(links);
    }
    closeButton.hidden=archiveNav.embed;
  }

  function drawBattle() {
    cancelAnimationFrame(missionAnimation);
    battle.clearLayers();
    if (!battleEvent) return;
    const g = sharedGeometry(battleEvent);
    drawArchiveTargets(g);
    const opacity = Number(byId('battle-opacity').value)/100;
    const opts = {pane:'battle-overlay',interactive:false,opacity};
    if(!g.geographic)clearMissionLegend();
    if(g.war && g.geographic){
      const key=battleKey(battleEvent), no=Number(battleEvent.id.split('-').at(-1));
      if(legendKey!==key){clearMissionLegend();legendKey=key;}
      if(!missionLegend&&g.legend?.length!==0){missionLegend=L.control({position:'bottomright'});missionLegend.onAdd=()=>{const el=element('div','','');el.style.cssText=`background:${'#203329'};padding:8px;color:#f3e8cd;font-size:12px`;for(const [n,c] of (g.legend??[['宋','#FF5555'],['西夏','#FFD447'],['西辽','#53B9FF'],['金','#D39AFF'],['蒙兀','#FF983D']])){const line=element('div','',n);line.style.color=c;el.append(line);}return el;};missionLegend.addTo(map);}
      const occupied=[]; const bounds=L.latLngBounds(g.bounds);
      function label(point,name,color,person=false){
        const p=map.latLngToLayerPoint(point), w=Math.max(42,name.length*13+12),h=22;
        const candidates=person?[[12,-30],[-w-12,-30],[12,12],[-w-12,12],[12,-56],[-w-12,-56],[12,38],[-w-12,38]]:[[8,-10],[-w-8,-10],[8,14],[-w-8,14],[8,-35],[-w-8,-35]];
        for(let r=65;r<=260;r+=26)for(const x of [12,-w-12])for(const y of [-r,r])candidates.push([x,y]);
        const pos=candidates.find(([x,y])=>!occupied.some(b=>p.x+x<b.x+b.w&&p.x+x+w>b.x&&p.y+y<b.y+b.h&&p.y+y+h>b.y));
        L.circleMarker(point,{...opts,radius:person?5:3,color,fillOpacity:1,weight:2}).addTo(battle);
        if(!byId('battle-names').checked||!pos)return;
        const [x,y]=pos;occupied.push({x:p.x+x,y:p.y+y,w,h});
        const el=element('span','',name);el.style.cssText=`display:block;width:max-content;white-space:nowrap;background:${'#203329'};color:${color};border:1px solid ${color};border-radius:4px;padding:2px 4px;font-size:12px;font-weight:700`;
        L.polyline([point,map.layerPointToLatLng(L.point(p.x+x+(x<0?w:0),p.y+y+10))],{...opts,color,weight:1,opacity:.65}).addTo(battle);
        L.marker(point,{pane:'battle-points',interactive:false,icon:L.divIcon({className:'battle-point-icon',html:el,iconSize:[w,h],iconAnchor:[-x,-y]})}).addTo(battle);
      }
      // Use the same tapered, curved ribbon arrows as the diplomatic routes.
      const regional=key!=='xia-war';
      const strategic=true;
      const palette={song:'#FF5555',xia:'#FFD447',liao:'#53B9FF',jin:'#D39AFF',mongol:'#FF983D'};
      const trackColor=t=>palette[t.side]??t.color;
      if(!regional){
        // Broad campaign influence zones, not surveyed borders or exclusive control.
        const zones=[
          ['song','大宋',[[33.95,94.3],[33.95,114.7],[35.8,114.7],[36.9,110.2],[36.4,107],[35.9,103],[35.5,98],[35.4,94.3]],[34.8,108.5]],
          ['xia','西夏',[[35.9,103],[36.4,107],[36.9,110.2],[39.5,108.8],[40.2,105],[39.8,100],[40.4,94.3],[37.6,94.3],[37.2,99]],[38.3,103.7]],
          ['liao','西辽',[[37.6,94.3],[40.4,94.3],[41.3,98.5],[39.9,99.5],[38.7,97]],[39.6,95.7]],
          ['mongol','蒙兀',[[40.2,99.5],[41.3,98.5],[41.3,110.5],[40.1,109],[39.8,105]],[40.8,104.2]],
          ['jin','金',[[36.9,110.2],[35.8,114.7],[41.3,114.7],[41.3,110.5],[40.1,109],[39.5,108.8]],[39.5,113.1]]
        ];
        for(const [side,name,points,center] of zones){
          const faded=side==='xia'&&no>=2000;
          L.polygon(points,{...opts,color:palette[side],weight:1.5,dashArray:'7 6',opacity:faded?.35:.8,fillColor:palette[side],fillOpacity:faded?.035:.14}).addTo(battle);
          const el=element('span','',faded?'西夏故地':name);el.style.cssText=`white-space:nowrap;font-size:19px;font-weight:800;letter-spacing:3px;color:${palette[side]};text-shadow:0 1px 3px #14251c,1px 0 #14251c,-1px 0 #14251c;opacity:${faded?.55:.9}`;
          L.marker(center,{pane:'battle-overlay',interactive:false,icon:L.divIcon({className:'battle-point-icon',html:el,iconSize:[80,26],iconAnchor:[40,13]})}).addTo(battle);
        }
      }
      const previous=strategic?Number(series[Math.max(0,series.findIndex(e=>e.id===battleEvent.id)-1)]?.id.split('-').at(-1)??0):0;
      function ribbon(a0,b0,color,past){
        const a=map.latLngToLayerPoint(a0),b=map.latLngToLayerPoint(b0),dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
        if(len<5)return;
        const nx=-dy/len,ny=dx/len,bend=Math.min(18,len*.12),width=Math.min(regional?8:10,len*.14),head=Math.min(regional?17:20,len*.32),t=1-head/len;
        const geo=(u,w=0)=>map.layerPointToLatLng(L.point(a.x+dx*u+nx*(4*bend*u*(1-u)+w),a.y+dy*u+ny*(4*bend*u*(1-u)+w)));
        const left=[],right=[];
        for(let j=0;j<=16;j++){const u=t*j/16,w=width*(1-.65*j/16);left.push(geo(u,w));right.push(geo(u,-w));}
        L.polygon([...left,geo(t,width*1.35),geo(1),geo(t,-width*1.35),...right.reverse()],{...opts,color:'#17251d',weight:regional?1.2:1.8,fillColor:color,fillOpacity:regional?opacity*(past?.65:.95):(past?.65:1),opacity:regional?opacity*.95:1}).addTo(battle);
      }
      const active=g.tracks.map(track=>({track,stops:track.stops.filter(s=>s.event<=no)})).filter(x=>x.stops.length);
      if(g.overview){
        for(const {track,stops} of active){
          // Show the vicinity of recorded stops, without inferring borders
          // or painting territory between separated operations.
          const seen=new Set();
          for(const {point} of stops){
            const key=point.join(',');
            if(seen.has(key))continue;
            seen.add(key);
            L.circle(point,{...opts,radius:18000,color:trackColor(track),weight:1,dashArray:'4 5',
              opacity:opacity*.42,fillOpacity:opacity*.08}).addTo(battle);
          }
        }
      }
      if(byId('battle-routes').checked)for(const {track,stops} of active){
        if(strategic){for(let i=1;i<stops.length;i++){if(stops[i].event<=previous&&i<stops.length-1)continue;if(regional&&!bounds.contains(stops[i].point)&&!bounds.contains(stops[i-1].point))continue;ribbon(stops[i-1].point,stops[i].point,trackColor(track),stops[i].event<=previous);}}
        else if(stops.length>1)L.polyline(stops.map(s=>s.point),{...opts,color:track.color,weight:3,dashArray:'7 4'}).addTo(battle);
      }
      const primary=new Set(['沙州（敦煌）','济桑（凉州以东）','兴庆府','镇戎军','灵州','洪州','龙州','盐州','延安府','蒲津西岸宋营','西京·大同','东胜州','兀剌海城','金河泊','阴山','克夷门']);
      const regionalMinor=new Set(['兴庆府城东皇宫','灵州黄河西岸决战区','灵州东北长城据点','盐州后方铁门关','保安军金汤城','贺兰山南行送别山口','宋军后套营地']);
      for(const node of g.nodes)if(regional?!regionalMinor.has(node.label):primary.has(node.label))label(node.point,node.label,'#f3e8cd');
      for(const {track,stops} of active){const current=stops.at(-1);if(bounds.contains(current.point)&&(!strategic||track.label!=='察哥'||no<1985))label(current.point,track.label,trackColor(track),true);}
      return;
    }
    if(g.geographic){
      const mission=battleEvent.schematic?.battlefield==='hongxiu-mission';
      const eventNo=Number(String(battleEvent.id).split('-').at(-1));
      const flight=battleEvent.schematic?.battlefield==='yudu-flight';
      const key=battleEvent.schematic?.battlefield;
      if(legendKey!==key){clearMissionLegend();legendKey=key;}
      const flightStop=({1774:0,1775:1,1776:2,1777:3,1778:4,1779:4,1780:5,1781:6,1782:7,1783:8})[eventNo]??0;
      const flightPath=flight?[...g.geoRoutes[0].points,...g.geoRoutes[1].points.slice(1)]:[];
      const stop=missionStops[eventNo]??0;
      const returning=eventNo>=1838;
      const outbound=g.geoRoutes[0].points;
      const current=returning?g.geoRoutes[1].points.at(-1):outbound[stop];
      const routes=mission?g.geoRoutes.flatMap((r,i)=>{
        if(i===0)return [{...r,points:r.points.slice(0,stop+1),past:returning}];
        if(i===4)return eventNo>=1800?[r]:[];
        return returning?[r]:[];
      }):flight?g.geoRoutes.flatMap((r,i)=>{
        if(i===0)return [{...r,points:r.points.slice(0,Math.min(6,flightStop+1)),past:flightStop>=6}];
        if(i===1)return flightStop>=6?[{...r,points:r.points.slice(0,flightStop-4)}]:[];
        if(i===2)return eventNo===1779||eventNo===1780?[r]:[];
        return eventNo>=1780?[r]:[];
      }):g.geoRoutes;
      if(byId('battle-routes').checked) for(const route of routes){
        for(let i=1;i<route.points.length;i++){
          const a=map.latLngToLayerPoint(route.points[i-1]), b=map.latLngToLayerPoint(route.points[i]);
          const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy); if(len<1)continue;
          const nx=-dy/len,ny=dx/len, bend=Math.min(18,len*.12);
          const width=Math.min(route.dash?3:6,len*.14), head=Math.min(13,len*.32);
          const point=(t,w=0)=>L.point(a.x+dx*t+nx*(4*bend*t*(1-t)+w),a.y+dy*t+ny*(4*bend*t*(1-t)+w));
          const geo=p=>map.layerPointToLatLng(p);
          const center=Array.from({length:17},(_,j)=>geo(point(j/16)));
          if(route.dash){
            L.polyline(center,{...opts,color:route.color,weight:2.5,dashArray:'6 5',opacity:opacity*.85}).addTo(battle);
          }else{
            const t=1-head/len, left=[],right=[];
            for(let j=0;j<=16;j++){const u=t*j/16,w=width*(1-.65*j/16);left.push(geo(point(u,w)));right.push(geo(point(u,-w)));}
            L.polygon([...left,geo(point(t,width*1.35)),geo(b),geo(point(t,-width*1.35)),...right.reverse()],{...opts,color:route.color,weight:.7,fillColor:route.color,fillOpacity:opacity*(route.past?.13:.38),opacity:opacity*(route.past?.35:.8)}).addTo(battle);
          }
          if(route.dash){const t=1-head/len;L.polyline([geo(point(t,width*1.6)),geo(b),geo(point(t,-width*1.6))],{...opts,color:route.color,weight:2}).addTo(battle);}
        }
      }
      if(!missionLegend){
        missionLegend=L.control({position:'bottomright'});
        missionLegend.onAdd=()=>{const panel=element('div','','');panel.style.cssText='background:#fffaf0ed;padding:9px 12px;border:1px solid #b9a98b;border-radius:5px;color:#f3e8cd;font-size:12px;line-height:1.6';panel.append(element('strong','',flight?'逃亡路线图例':'出使路线图例'));for(const route of g.geoRoutes){const line=element('div','','');const sw=element('span','','');sw.style.cssText=`display:inline-block;width:25px;margin-right:7px;vertical-align:middle;border-top:3px ${route.dash?'dashed':'solid'} ${route.color}`;line.append(sw,document.createTextNode(route.label));panel.append(line);}L.DomEvent.disableClickPropagation(panel);return panel;};missionLegend.addTo(map);
      }
      const routePlaceLabels=[];
      for(const node of g.nodes){
        const label=element('span','','● '+node.label);label.style.cssText='white-space:nowrap;font-weight:700;color:#382d20;text-shadow:1px 1px 2px white,-1px -1px 2px white;background:#fff9e6d9;padding:2px 4px;border-radius:3px';
        L.marker(node.point,{pane:'battle-points',icon:L.divIcon({className:'battle-point-icon',html:byId('battle-names').checked?label:element('span','battle-point-dot'),iconSize:[16,16],iconAnchor:[8,8]})}).bindPopup(node.label).addTo(battle);
        if(byId('battle-names').checked)routePlaceLabels.push(label);
      }
      if(mission||flight){
        const peopleLabels=[];
        function layoutPeople(){
          const occupied=routePlaceLabels.filter(el=>el.isConnected).map(el=>el.getBoundingClientRect());
          const frame=map.getContainer().getBoundingClientRect();
          for(const {marker,el,line} of peopleLabels){
            const p=map.latLngToContainerPoint(marker.getLatLng());
            const x=frame.left+p.x,y=frame.top+p.y;
            const w=el.offsetWidth,h=el.offsetHeight;
            const candidates=[];
            for(let r=12;r<=240;r+=16)candidates.push([r,-h-r],[-w-r,-h-r],[r,r],[-w-r,r],[-w/2,-h-r],[-w/2,r],[r,-h/2],[-w-r,-h/2]);
            const fits=([dx,dy])=>!occupied.some(b=>x+dx<b.right+5&&x+dx+w>b.left-5&&y+dy<b.bottom+5&&y+dy+h>b.top-5);
            const inside=([dx,dy])=>x+dx>=frame.left+4&&x+dx+w<=frame.right-4&&y+dy>=frame.top+4&&y+dy+h<=frame.bottom-4;
            const pos=candidates.find(v=>fits(v)&&inside(v))??candidates.find(fits);
            el.style.visibility=pos?'visible':'hidden';
            if(!pos){line.setLatLngs([]);continue;}
            const [dx,dy]=pos;
            el.style.transform=`translate(${dx}px,${dy}px)`;
            occupied.push({left:x+dx,right:x+dx+w,top:y+dy,bottom:y+dy+h});
            line.setLatLngs([marker.getLatLng(),map.containerPointToLatLng(L.point(p.x+Math.max(dx,Math.min(0,dx+w)),p.y+Math.max(dy,Math.min(0,dy+h))))]);
          }
        }
        function person(point,name,color){
          const el=element('span','',name);el.style.cssText=`display:inline-block;white-space:nowrap;background:#fffaf0;border:2px solid ${color};color:${color};border-radius:12px;padding:3px 7px;font-weight:bold;box-shadow:0 1px 4px #0004`;
          const marker=L.marker(point,{pane:'battle-points',zIndexOffset:900,icon:L.divIcon({className:'mission-person',html:el,iconSize:[0,0],iconAnchor:[0,0]})}).addTo(battle);
          const line=L.polyline([],{...opts,color,weight:1.2,opacity:.8}).addTo(battle);
          peopleLabels.push({marker,el,line});
          marker.on('move',layoutPeople);
          layoutPeople();
          return marker;
        }
        if(flight){
          const count=eventNo<=1779?'两三百骑':eventNo===1780?'仅余二三十骑':eventNo>=1782?'二十三名随从':'余部南返';
          const marker=person(flightPath[flightStop],'耶律余睹 · '+count,flightStop>=6?'#167c9b':'#b52f38');
          if(eventNo>=1780)person(g.geoRoutes[3].points[0],'撒八等 · 已离队','#785b90');
          const prev=flightPrevious;flightPrevious=flightStop;
          if(prev!==null&&prev<flightStop&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
            const path=flightPath.slice(prev,flightStop+1), lengths=path.slice(1).map((p,i)=>map.distance(path[i],p)),total=lengths.reduce((a,b)=>a+b,0);let start;
            if(total>0){marker.setLatLng(path[0]);const tick=now=>{start??=now;let d=Math.min(1,(now-start)/900)*total,i=0;while(i<lengths.length-1&&d>lengths[i])d-=lengths[i++];const t=lengths[i]?d/lengths[i]:1;marker.setLatLng(L.latLng(path[i][0]+(path[i+1][0]-path[i][0])*t,path[i][1]+(path[i+1][1]-path[i][1])*t));if(now-start<900)missionAnimation=requestAnimationFrame(tick);};missionAnimation=requestAnimationFrame(tick);}
          }
          return;
        }
        const marker=person(current,returning?'胡闳休 · 卓罗城（最后确认）':'胡闳休',returning?'#167c9b':'#b52f38');
        if(eventNo>=1799)person(outbound[9],eventNo>=1800?'梁嘉颖 · 分队后位置未详':'梁嘉颖','#ad842b');
        if(eventNo>=1816)person(outbound[15],'耶律余睹 · 留高昌','#785b90');
        const prev=missionPrevious;
        missionPrevious={eventNo,stop,returning,current};
        if(prev && prev.eventNo!==eventNo && eventNo>prev.eventNo && !matchMedia('(prefers-reduced-motion: reduce)').matches){
          const path=returning&&!prev.returning?[prev.current,...g.geoRoutes[1].points]:!returning&&!prev.returning?outbound.slice(prev.stop,stop+1):[];
          if(path.length>1){
            const lengths=path.slice(1).map((p,i)=>map.distance(path[i],p));
            const total=lengths.reduce((a,b)=>a+b,0);let start;
            if(total>0){marker.setLatLng(path[0]);const tick=now=>{start??=now;let d=Math.min(1,(now-start)/900)*total;let i=0;while(i<lengths.length-1&&d>lengths[i])d-=lengths[i++];const t=lengths[i]?d/lengths[i]:1;marker.setLatLng(L.latLng(path[i][0]+(path[i+1][0]-path[i][0])*t,path[i][1]+(path[i+1][1]-path[i][1])*t));if(now-start<900)missionAnimation=requestAnimationFrame(tick);};missionAnimation=requestAnimationFrame(tick);}
          }
        }
      }
      return;
    }
    L.rectangle(g.bounds,{...opts,color:'#9c783e',dashArray:'6 5',weight:2,fillOpacity:opacity*.12}).addTo(battle);
    if(battleName(battleEvent)==='梁山泊—缩头滩战场'){L.imageOverlay(new URL(`../../assets/map/liangshan-${battleEvent.schematic.waterStage}.svg`,import.meta.url).href,g.bounds,{pane:'battle-overlay',opacity:opacity*.95,interactive:false}).addTo(battle);}
    if(battleName(battleEvent)==='下蔡—八公山战场'){L.imageOverlay(new URL('../../assets/map/huai-battle.svg',import.meta.url).href,g.bounds,{pane:'battle-overlay',opacity:opacity*.9,interactive:false}).addTo(battle);}
    if(battleName(battleEvent)==='南阳—白河战场'){L.imageOverlay(new URL('../../assets/map/nanyang-battle.svg',import.meta.url).href,g.bounds,{pane:'battle-overlay',opacity:opacity*.9,interactive:false}).addTo(battle);}
    const background=battleBackground(battleEvent);
    if(background) L.imageOverlay(new URL(`../../assets/map/${background}`,import.meta.url).href,g.bounds,{pane:'battle-overlay',opacity:opacity*.95,interactive:false}).addTo(battle);
    if(g.river && battleName(battleEvent)!=='下蔡—八公山战场') L.polyline(g.river,{...opts,color:'#367f9f',weight:15}).addTo(battle);
    const localXia=background?.startsWith('xia-');
    if(localXia&&byId('battle-routes').checked) for(const [i,route] of g.routes.entries()) for(let j=1;j<route.length;j++){
      const a=map.latLngToLayerPoint(route[j-1]),b=map.latLngToLayerPoint(route[j]),dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len<5)continue;
      const nx=-dy/len,ny=dx/len,bend=Math.min(18,len*.12),width=Math.min(6,len*.14),t=1-Math.min(13,len*.32)/len;
      const geo=(u,w=0)=>map.layerPointToLatLng(L.point(a.x+dx*u+nx*(4*bend*u*(1-u)+w),a.y+dy*u+ny*(4*bend*u*(1-u)+w)));
      const left=[],right=[];for(let q=0;q<=16;q++){const u=t*q/16,w=width*(1-.65*q/16);left.push(geo(u,w));right.push(geo(u,-w));}
      const color=battleColor(g.routeSides[i]);L.polygon([...left,geo(t,width*1.35),geo(1),geo(t,-width*1.35),...right.reverse()],{...opts,color,weight:.7,fillColor:color,fillOpacity:opacity*.92}).addTo(battle);
    }
    for(const [i,route] of (!localXia&&byId('battle-routes').checked?g.routes:[]).entries()) { const color=battleColor(g.routeSides[i]); L.polyline(route,{...opts,color,weight:4,dashArray:'8 5'}).addTo(battle); if(route.length>1){const end=route.at(-1),start=route.at(-2);const angle=Math.atan2(-(end[0]-start[0]),(end[1]-start[1])*Math.cos(end[0]*Math.PI/180))*180/Math.PI;const arrow=element('span','battle-arrow','➤');arrow.style.color=color;arrow.style.transform=`rotate(${angle}deg)`;L.marker(end,{...opts,keyboard:false,icon:L.divIcon({className:'battle-arrow-icon',html:arrow,iconSize:[20,20],iconAnchor:[10,10]})}).addTo(battle);}}
    if(localXia&&byId('battle-names').checked){
      const occupied=g.units.map(u=>{const p=map.latLngToLayerPoint(u.point);return {x:p.x-42,y:p.y-20,w:84,h:65};});
      for(const node of g.nodes){const p=map.latLngToLayerPoint(node.point);occupied.push({x:p.x-35,y:p.y-14,w:70,h:28});}
      const addNote=(point,txt,color)=>{
        const p=map.latLngToLayerPoint(point),w=Math.max(65,txt.length*13+16),h=25;
        const candidates=[];for(const r of [30,55,80,105,130])for(const [x,y] of [[12,-r],[-w-12,-r],[12,r],[-w-12,r],[-w/2,-r],[-w/2,r]])candidates.push([x,y]);
        const pos=candidates.find(([x,y])=>!occupied.some(b=>p.x+x<b.x+b.w&&p.x+x+w>b.x&&p.y+y<b.y+b.h&&p.y+y+h>b.y));if(!pos)return;
        const [x,y]=pos;occupied.push({x:p.x+x,y:p.y+y,w,h});
        const el=element('span','',txt);el.style.cssText=`display:block;width:max-content;white-space:nowrap;background:#263329;color:#fff7e6;border:2px solid ${color};border-radius:4px;padding:3px 6px;font-size:12px;font-weight:750;box-shadow:0 1px 3px #0005`;
        L.polyline([point,map.layerPointToLatLng(L.point(p.x+x+w/2,p.y+y+h/2))],{...opts,color,weight:1.5,opacity:.95}).addTo(battle);
        L.marker(point,{pane:'battle-points',interactive:false,zIndexOffset:300,icon:L.divIcon({className:'battle-point-icon',html:el,iconSize:[w,h],iconAnchor:[-x,-y]})}).addTo(battle);
      };
      const focal=g.units.filter(u=>!u.context), first=focal[0]??g.units[0];
      if(first){L.circleMarker(first.point,{...opts,radius:24,color:battleColor(first.side),weight:2,dashArray:'4 4',fillOpacity:.08}).addTo(battle);addNote(first.point,battleEvent.title,battleColor(first.side));}
      if(byId('battle-routes').checked)for(const [i,route] of g.routes.entries()){
        if(route.length<2)continue;const side=g.routeSides[i],end=route.at(-1),start=route[0];
        const unit=g.units.filter(u=>u.side===side).sort((a,b)=>map.distance(a.point,end)-map.distance(b.point,end))[0];
        const action= /撤|退|溃/.test(battleEvent.title)?'路线变化': /渡/.test(battleEvent.title)?'渡河行动': /攻|袭|击|战/.test(battleEvent.title)?'战术行动':'行军方向';
        addNote([(start[0]+end[0])/2,(start[1]+end[1])/2],`${unit?.label??'部队'} · ${action}`,battleColor(side));
      }
    }
    for(const unit of g.units) {
      const marker=element('div','battle-unit');
      if(unit.context) marker.classList.add('battle-context');
      marker.style.color=battleColor(unit.side); marker.style.opacity=opacity*(unit.context?.72:1);
      const kind = unit.kind==='fire'?'fire': /砲阵|配重砲/.test(unit.label) ? 'artillery' : /洞车/.test(unit.label) ? 'siege' : /甬道|双壕|备用城门/.test(unit.label) ? 'wall' : /将台/.test(unit.label) && unit.kind !== 'fire' ? 'platform' :  /铁浮屠|重甲骑/.test(unit.label) ? 'heavyCavalry' : /骑兵|骑军|骑士|骑队|赤心队|拐子马/.test(unit.label) ? 'cavalry' : /弓弩手|弓箭手|弩兵/.test(unit.label) ? 'archers' : /亲军|亲兵|亲卫|护卫|牙兵/.test(unit.label) && ['troops','person'].includes(unit.kind) ? 'guard' : unit.kind;
      const formation=['troops','cavalry','heavyCavalry','archers','guard'].includes(kind);
      if(formation) marker.classList.add('battle-formation');
      marker.append(battleSymbol(kind));
      if(byId('battle-names').checked) marker.append(element('span','battle-unit-name',unit.label));
      if(background) marker.classList.add('battle-interactive');
      const compact=background&&map.getSize().x<=760;
      const size=formation?(compact?[56,28]:[76,38]):[30,30];
      if(compact&&formation) marker.classList.add('battle-mobile-formation');
      const icon=L.divIcon({className:'battle-unit-icon',html:marker,iconSize:size,iconAnchor:[size[0]/2,size[1]/2]});
      if(background) {
        L.marker(unit.point,{pane:'battle-points',interactive:true,keyboard:true,alt:unit.label,zIndexOffset:100,icon}).bindPopup(element('span','',unit.detail??unit.label)).addTo(battle);
      } else L.marker(unit.point,{...opts,keyboard:false,zIndexOffset:100,icon}).addTo(battle);
    }
    for(const node of g.nodes) {
      L.marker(node.point,{pane:'battle-points',icon:L.divIcon({className:'battle-point-icon',html:element('span','battle-point-dot'),iconSize:[16,16],iconAnchor:[8,8]}),alt:node.label}).bindPopup(element('span','',node.label)).addTo(battle);
    }
  }
  // Shared by initial entry, the chapter list, and previous/next navigation.
  // Keep this outside the panel-binding block (ES modules are strict mode).
  function renderBattlePeople() {
    const roster=battleRoster(series,battleEvent,people);
    const links=(list)=>list.map(person=>{
      const a=element('a','battle-person',person.name);
      a.href=personHref(person.id);
      return a;
    });
    byId('battle-people').hidden=!roster.current.length&&!roster.others.length;
    byId('battle-current-people').replaceChildren(...links(roster.current));
    byId('battle-current-people').hidden=!roster.current.length;
    const other=byId('battle-other-people');
    other.hidden=!roster.others.length;
    byId('battle-other-links').replaceChildren(...links(roster.others));
  }

  function showBattleStage(i, refit=true) {
    if (!series[i]) return;
    const frameChanged=battleEvent?.schematic?.frame!==series[i].schematic?.frame;
    battleEvent = series[i];
    byId('battle-title').textContent = battleName(battleEvent);
    byId('battle-stage').textContent = `${chapterLabel(battleEvent)} · ${battleEvent.title}`;
    byId('battle-progress').textContent = `${i+1} / ${series.length}`;
    byId('battle-select').value = String(i);
    byId('battle-prev').disabled = i === 0;
    byId('battle-next').disabled = i === series.length-1;
    if(i===series.length-1)stopBattlePlayback();
    byId('battle-summary').textContent = (battleEvent.schematic?.note ?? battleEvent.summary ?? '') + ((battleEvent.schematic?.archiveMap||battleCampaign(battleKey(battleEvent))==='北伐灭金') ? ' ｜ 依据小说叙述示意，路线与位置均为概略。' : battleEvent.schematic?.battlefield?.startsWith('xia-') ? ' ｜ 小说战事概略重建；人物为最近一次记载位置，路线及局部阵位为示意。' : battleEvent.schematic?.battlefield==='yudu-flight' ? ' ｜ 红：西行；蓝：折返投宋；金虚线：未实行借道；紫虚线：离队方向。位置及路线为概略重建。' : sharedGeometry(battleEvent)?.geographic ? ' ｜ 红：去程；蓝：河西返程；蓝虚线：赴兴庆府；紫虚线：传讯；金虚线：辎重计划。路线为概略重建。' : '');
    renderBattlePeople();
    for (const button of byId('battle-list').querySelectorAll('button')) {
      button.setAttribute('aria-current', String(Number(button.dataset.index) === i));
    }
    drawBattle();
    if(refit&&frameChanged)fitBattle();
  }
  function fitBattle() {
    if(!battleEvent)return;
    map.fitBounds(sharedGeometry(battleEvent).bounds,{...battleFitPadding(map.getSize(),battlePanel),maxZoom:15,animate:false});
  }
  function clampBattlePanel(left,top) {
    if (!battlePanel || battlePanel.hidden) return;
    const parent=battlePanel.offsetParent;
    if (!parent) return;
    const x=left??battlePanel.offsetLeft, y=top??battlePanel.offsetTop;
    battlePanel.style.left=`${Math.max(0,Math.min(x,parent.clientWidth-battlePanel.offsetWidth))}px`;
    battlePanel.style.top=`${Math.max(0,Math.min(y,parent.clientHeight-battlePanel.offsetHeight))}px`;
  }
  if (battlePanel) {
  const handle=byId('battle-drag');
  let drag=null;
  handle.addEventListener('pointerdown',e=>{
    if (!e.isPrimary || e.button!==0) return;
    drag={id:e.pointerId,x:e.clientX-battlePanel.offsetLeft,y:e.clientY-battlePanel.offsetTop};
    handle.setPointerCapture(e.pointerId);e.preventDefault();e.stopPropagation();
  });
  handle.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)clampBattlePanel(e.clientX-drag.x,e.clientY-drag.y);});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])handle.addEventListener(type,()=>{drag=null;});
  const resizeHandle=byId('battle-resize');
  let resizing=null;
  function resizeBattle(w,h) {
    const parent=battlePanel.offsetParent;
    if(!parent)return;
    const maxW=Math.max(1,parent.clientWidth-battlePanel.offsetLeft-4);
    const maxH=Math.max(1,parent.clientHeight-battlePanel.offsetTop-4);
    battlePanel.style.width=`${Math.min(maxW,Math.max(190,w))}px`;
    battlePanel.style.height=`${Math.min(maxH,Math.max(120,h))}px`;
    clampBattlePanel();
  }
  resizeHandle.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    resizing={id:e.pointerId,x:e.clientX,y:e.clientY,w:battlePanel.offsetWidth,h:battlePanel.offsetHeight};
    resizeHandle.setPointerCapture(e.pointerId);e.preventDefault();e.stopPropagation();
  });
  resizeHandle.addEventListener('pointermove',e=>{
    if(resizing?.id!==e.pointerId)return;
    resizeBattle(resizing.w+e.clientX-resizing.x,resizing.h+e.clientY-resizing.y);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])resizeHandle.addEventListener(type,()=>{resizing=null;});
  resizeHandle.addEventListener('keydown',e=>{
    const delta={ArrowLeft:[-16,0],ArrowRight:[16,0],ArrowUp:[0,-16],ArrowDown:[0,16]}[e.key];
    if(!delta)return;e.preventDefault();e.stopPropagation();
    resizeBattle(battlePanel.offsetWidth+delta[0],battlePanel.offsetHeight+delta[1]);
  });
  byId('battle-details').addEventListener('toggle',()=>{if(!byId('battle-details').open)battlePanel.style.height='';});
  new ResizeObserver(()=>clampBattlePanel()).observe(battlePanel.parentElement);
  new ResizeObserver(()=>clampBattlePanel()).observe(battlePanel);
  byId('battle-opacity').oninput=drawBattle;
  byId('battle-names').onchange=drawBattle;
  byId('battle-routes').onchange=drawBattle;
  closeButton.onclick=restoreBattle;
  byId('battle-prev').onclick=()=>{stopBattlePlayback();showBattleStage(series.indexOf(battleEvent)-1);};
  byId('battle-next').onclick=()=>{stopBattlePlayback();showBattleStage(series.indexOf(battleEvent)+1);};
  byId('battle-select').onchange=()=>{stopBattlePlayback();showBattleStage(Number(byId('battle-select').value));};
  if(playButton)playButton.onclick=()=>{
    if(battleTimer!==null){stopBattlePlayback();return;}
    if(series.length<2)return;
    if(battleEvent===series.at(-1))showBattleStage(0);
    playButton.textContent='暂停';
    battleTimer=setInterval(()=>showBattleStage(series.indexOf(battleEvent)+1),2300);
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&battleEvent)restoreBattle();});
  byId('battle-refocus').onclick=fitBattle;
  }
  const trajectories = L.layerGroup().addTo(map);
  const boundaryLayer = L.geoJSON(null, {interactive:false, style:{color:'#aacc9d', weight:1.5, fillOpacity:.07}}).addTo(map);
  let mode = 'auto';
  let visible = [];
  let selected = '';
  let activeTime;
  let independentPlaces=false;
  let selectionMarker;
  let tileErrors = 0;
  let tileLoads = 0;
  let baseStatus = '';
  let actionStatus = '';
  let reliefFailed = false;
  let noticeTimer;
  let activeGroup = new Map();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  function status() {
    const notice = byId('map-notice');
    notice.textContent = actionStatus || baseStatus;
    notice.hidden = !notice.textContent;
  }

  function setBaseStatus(text) {
    baseStatus = text;
    status();
  }

  function flash(text) {
    clearTimeout(noticeTimer);
    actionStatus = text;
    status();
    noticeTimer = setTimeout(() => {
      actionStatus = '';
      status();
    }, 4500);
  }

  function layerName() {
    byId('map-style').textContent = map.hasLayer(streets) && tileLoads ? '现代街道' : '现代地形';
  }

  streets.on('loading', () => {
    tileErrors = 0;
    tileLoads = 0;
  });
  streets.on('tileload', () => {
    tileLoads++;
    layerName();
  });
  streets.on('tileerror', () => {
    tileErrors++;
    setBaseStatus('街道底图加载失败，仍可浏览本地地形和历史记录。');
  });
  streets.on('load', () => {
    if (!tileErrors) setBaseStatus(reliefFailed ? '本地地形加载失败。' : '');
    drawLabels();
  });
  relief.on('error', () => {
    reliefFailed = true;
    setBaseStatus('本地地形加载失败，历史标记仍可浏览。');
  });

  function syncBasemap() {
    const zoom = map.getZoom();
    const bounds = map.getBounds();
    const span = bounds.getEast() - bounds.getWest();
    const level = zoom >= 13 ? '乡镇级' : zoom >= 10 ? '县级' : zoom >= 8 ? '市级' :
      zoom >= 6 ? '省级' : span < 56 ? '区域概览' : '全国视图';
    byId('map-level').textContent = level;
    const showStreets = mode === 'streets' || (mode === 'auto' && (zoom >= 7 || !relief.getBounds().contains(map.getCenter())));
    if (showStreets && !map.hasLayer(streets)) streets.addTo(map);
    if (!showStreets && map.hasLayer(streets)) {
      streets.remove();
      tileLoads = 0;
      setBaseStatus(reliefFailed ? '本地地形加载失败。' : '');
    }
    layerName();
  }

  function drawLabels() {
    labels.clearLayers();
    if (battleEvent || (map.hasLayer(streets) && tileLoads && !tileErrors)) return;
    const zoom = map.getZoom();
    const bounds = map.getBounds();
    const candidates = [
      ...FEATURES.filter(item => zoom >= item.min && zoom < item.max),
      ...modern.filter(item => zoom >= item.labelZoom).sort((a, b) => a.labelZoom - b.labelZoom),
    ].filter(item => bounds.contains([item.lat, item.lon]));
    const reserved = [];
    for (const marker of markers.getLayers()) {
      const point = map.latLngToContainerPoint(marker.getLatLng());
      reserved.push({x1:point.x-19, x2:point.x+39, y1:point.y-14, y2:point.y+14});
    }
    for (const item of candidates) {
      const point = map.latLngToContainerPoint([item.lat, item.lon]);
      const width = item.name.length * (item.min ? 12 : 11) + 12;
      const box = {x1:point.x-6, x2:point.x+width, y1:point.y-8, y2:point.y+10};
      if (reserved.some(r => box.x1 < r.x2 && box.x2 > r.x1 && box.y1 < r.y2 && box.y2 > r.y1)) continue;
      reserved.push(box);
      const className = item.min ? `geo-label${item.water ? ' water' : ''}` : 'modern-place';
      L.marker([item.lat, item.lon], {
        pane:'relief-labels', icon:L.divIcon({className, html:element('span', '', item.name), iconSize:[width,16], iconAnchor:[0,8]}),
        interactive:false, keyboard:false, alt:'',
      }).addTo(labels);
    }
  }

  function drawMarkers() {
    markers.clearLayers();
    // These boards use their own fixed, click-only nodes; national anchors are not duplicated on the inset.
    if(battleEvent && (battleBackground(battleEvent)||sharedGeometry(battleEvent)?.geographic)){activeGroup=new Map();return;}
    const byPlace = new Map();
    for (const event of visible) {
      if (!event.place.anchor) continue;
      const entry = byPlace.get(event.placeId);
      if (entry) entry.events.push(event);
      else byPlace.set(event.placeId, {place:event.place, events:[event]});
    }
    const showHistory = byId('historical-places-layer')?.checked;
    for (const place of historicalPlaces) {
      if (!place.anchor || byPlace.has(place.id)) continue;
      const inTime = validPlaceAtTime(place,activeTime);
      if (place.id === selected || (showHistory||independentPlaces)&&inTime) byPlace.set(place.id, {place, events:[]});
    }
    // At regional scale combine literary scenes into their explicit main place.
    // Zooming in (or selecting a scene) retains each original coordinate.
    collapseSceneGroups(byPlace,sceneIndex,map.getZoom(),selected);
    const paddedBounds = map.getBounds().pad(.17);
    const points = [...byPlace.values()].filter(group => paddedBounds.contains([group.place.anchor.lat, group.place.anchor.lon]))
      .map(group => {
        const {x, y} = map.latLngToLayerPoint([group.place.anchor.lat, group.place.anchor.lon]);
        return {...group, x, y};
      });
    if (battleEvent) {
      for (const item of points) {
        const point=[item.place.anchor.lat,item.place.anchor.lon];
        const content=element('div','battle-place-popup');
        content.append(element('strong','',item.place.ancientName));
        for (const event of item.events) content.append(element('div','',event.title));
        L.marker(point,{pane:'battle-points',icon:L.divIcon({className:item.place.parentPlaceId?'battle-point-icon battle-child-point':'battle-point-icon',html:element('span','battle-point-dot'),iconSize:[22,22],iconAnchor:[11,11]}),alt:item.place.ancientName}).bindPopup(content,{maxHeight:180}).addTo(markers);
      }
      activeGroup=byPlace;return;
    }
    const groups = clusterPoints(points, map.getZoom() < 7 ? 47 : 32);
    const usedLabels = [];
    const overlaps = (a,b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    groups.sort((a,b) => Number(b.items.some(item => item.place.id === selected)) -
      Number(a.items.some(item => item.place.id === selected)));
    for (const group of groups) {
      const places = group.items;
      const picked = places.find(item => item.place.id === selected);
      const anchor = picked ?? places[0];
      const point = [anchor.place.anchor.lat, anchor.place.anchor.lon];
      if (places.length > 1) {
        const title = `${places.length} 处历史地点，${places.reduce((n,item) => n + item.events.length, 0)} 条记录`;
        const marker = L.marker(point, {
          icon:L.divIcon({className:'cluster', html:element('span','cluster-body',places.length), iconSize:[32,32]}),
          title, alt:title, zIndexOffset:picked ? 100 : 0,
        }).addTo(markers);
        const zoom = map.getZoom();
        marker.on('click', () => {
          onCluster(places);
          if (zoom < 14) focusPoint(point, Math.min(14, zoom + 1.5));
        });
        if (picked) marker.bindTooltip(element('span','',anchor.place.ancientName), {permanent:true, direction:'right', offset:[15,0], className:'history-label'});
        continue;
      }
      const gazetteer = !anchor.events.length;
      const literary = !gazetteer && anchor.events.every(isLiterary);
      const child = Boolean(anchor.place.parentPlaceId);
      const mainPlace = Boolean(anchor.place.groupName) && !child;
      const name = placeTitle(anchor.place);
      const title = gazetteer ? `${name}，历史地名` : `${name}，${anchor.events.length} 条记录`;
      const zoom = map.getZoom();
      const label = zoom >= 8 && anchor.events.length > 1 ? `${name} · ${anchor.events.length}` : name;
      const marker = L.marker(point, {
        icon:L.divIcon({
          className:`marker${gazetteer ? ' gazetteer' : literary ? ' literary' : ''}${anchor.place.localPlace ? ' localPlace-marker' : ''}${child ? ' scene-marker' : mainPlace ? ' main-place-marker' : ''}${picked ? ' selected' : ''}`,
          html:element('span',`marker-body${battleForPlace(visible,anchor.place.id)?' has-battle':''}`), iconSize:[26,26],
        }),
        title, alt:title, zIndexOffset:picked ? 1000 : 0,
      }).addTo(markers);
      const labelBox = {left:anchor.x+19, right:anchor.x+33+label.length*11, top:anchor.y-12, bottom:anchor.y+12};
      const coversMarker = groups.some(other => other !== group && other.items.some(item =>
        overlaps(labelBox, {left:item.x-10,right:item.x+10,top:item.y-10,bottom:item.y+10})));
      const permanent = !!picked || (zoom >= 6 && !coversMarker && !usedLabels.some(box => overlaps(box,labelBox)));
      if (permanent) usedLabels.push(labelBox);
      marker.bindTooltip(element('span','',label), {permanent, direction:'right', offset:[12,0], className:child?'history-label scene-label':'history-label'});
      marker.on('click', () => {
        onPlace(anchor.place, anchor.events);
        if(mainPlace && map.getZoom()<10) focusPoint(point,10);
      });
    }
    activeGroup = byPlace;
  }

  function updateView() {
    syncBasemap();
    drawMarkers();
    drawLabels();
  }

  function focusPoint(latlng, zoom) {
    const size = map.getSize();
    const detail = byId('detail');
    let offset=[0,0];
    if(detail&&!detail.hidden&&!detail.classList.contains('is-collapsed')){
      if(size.x>=620)offset=[(detail.offsetLeft+detail.offsetWidth/2>size.x/2?-1:1)*Math.min(detail.offsetWidth/2,size.x*.22),0];
      else offset=[0,(detail.offsetTop+detail.offsetHeight/2>size.y/2?-1:1)*Math.min(detail.offsetHeight/2,size.y*.24)];
    }
    const center = map.unproject(map.project(latlng, zoom).subtract(offset), zoom);
    map.setView(center, zoom, {animate:!reduced});
  }

  function fit(bounds, animate = false) {
    const detail = byId('detail');
    const size=map.getSize();
    const padLeft=[22,25],padRight=[20,36];
    if(size.x>=700&&detail&&!detail.hidden&&!detail.classList.contains('is-collapsed')){
      const padding=Math.min(detail.offsetWidth+20,size.x*.4);
      if(detail.offsetLeft+detail.offsetWidth/2>size.x/2)padRight[0]=padding;
      else padLeft[0]=padding;
    }
    map.fitBounds(bounds, {paddingTopLeft:padLeft, paddingBottomRight:padRight, animate:animate && !reduced});
  }

  function clearSelectionPoint() {
    selectionMarker?.remove();
    selectionMarker = undefined;
  }

  function showPoint(latlng) {
    clearSelectionPoint();
    selectionMarker = L.marker(latlng, {
      icon:L.divIcon({className:'', html:element('span','click-dot'), iconSize:[16,16]}), interactive:false, keyboard:false,
    }).addTo(map);
  }

  map.on('moveend', updateView);
  map.on('zoomend',()=>{if(battleEvent && (sharedGeometry(battleEvent)?.geographic||battleBackground(battleEvent)?.startsWith('xia-')))drawBattle();});
  map.on('click', ({latlng, containerPoint}) => {
    const nearby = [...activeGroup.values()].map(group => {
      const {lat, lon} = group.place.anchor;
      const position = [lat, lon];
      return {group, distance:map.distance(latlng, position), pixels:map.latLngToContainerPoint(position).distanceTo(containerPoint)};
    }).filter(item => item.distance < 20000 && item.pixels <= 20).sort((a, b) => a.distance - b.distance)[0];
    if (nearby) onPlace(nearby.group.place, nearby.group.events);
    else {
      if (onEmpty(latlng) !== false) showPoint(latlng);
    }
  });
  map.on('locationfound', event => {
    onEmpty(event.latlng, '当前位置');
    showPoint(event.latlng);
    focusPoint(event.latlng, 13);
    flash('已定位到当前位置。');
  });
  map.on('locationerror', () => flash('无法获取当前位置，请检查浏览器定位权限。'));

  byId('zoom-in').onclick = () => map.zoomIn();
  byId('zoom-out').onclick = () => map.zoomOut();
  byId('home-map').onclick = () => {clearBattle();fit(NATIONAL, true);};
  const locate = byId('locate-map');
  if (locate) locate.onclick = () => map.locate({timeout:8000, maximumAge:60000});
  byId('toggle-layers').onclick = () => {
    const picker = byId('layer-picker');
    picker.hidden = !picker.hidden;
    byId('toggle-layers').setAttribute('aria-expanded', String(!picker.hidden));
  };
  byId('layer-picker').onchange = event => {
    if (event.target.id === 'historical-places-layer') {
      updateView();
      return;
    }
    mode = event.target.value;
    syncBasemap();
    drawLabels();
    byId('layer-picker').hidden = true;
    byId('toggle-layers').setAttribute('aria-expanded', 'false');
    byId('toggle-layers').focus();
  };
  new ResizeObserver(() => map.invalidateSize({pan:false, debounceMoveend:true})).observe(byId('map'));
  fit(FOCUS);
  return {
    clearBattle,
    showBattle(event, events, callback) {
      if(!battlePanel || !sharedGeometry(event)) return;
      if(!previousView)previousView={center:map.getCenter(),zoom:map.getZoom()};
      onReturn=callback;
      stopBattlePlayback();
      closeButton.hidden=false;
      series=battleSeries(events,event); if(!series.length)series=[event];
      let switcher=byId('war-map-switch');
      if(!switcher){
        switcher=document.createElement('select');
        switcher.id='war-map-switch';
        byId('battle-stage').before(switcher);
      }
      const campaign=battleCampaign(battleKey(event));
      const choices=campaign ? battleDirectory(events).filter(b=>battleCampaign(b.key)===campaign) : [];
      switcher.hidden=choices.length<2;
      if(choices.length){
        switcher.setAttribute('aria-label',campaign+'专题地图');
        switcher.replaceChildren(...choices.map(b=>new Option(b.name,b.key)));
        switcher.value=battleKey(event);
        switcher.onchange=()=>{
          const choice=choices.find(b=>b.key===switcher.value);
          if(!choice)return;
          const next=choice.events.find(e=>e.id===battleEvent.id) ??
            choice.events.reduce((a,b)=>Math.abs(b.chapter-battleEvent.chapter)<Math.abs(a.chapter-battleEvent.chapter)?b:a);
          this.showBattle(next,events,callback);
        };
      }
      openArchiveMap=key=>{
        const target=battleDirectory(events,{includeArchiveMaps:true}).find(map=>map.key===key);
        if(!target)return;
        const next=target.events.find(scene=>scene.id===battleEvent.id)??target.events[0];
        this.showBattle(next,events,callback);
      };
      renderArchiveNavigation(battleKey(event));
      if(playButton)playButton.hidden=!archiveNav||series.length<2;
      const groups=battleGroups(series);
      const list=byId('battle-list');list.replaceChildren();
      byId('battle-select').replaceChildren(...groups.map(group=>{const opt=document.createElement('optgroup');opt.label=group.name;for(const {event,index} of group.items)opt.append(new Option(`${chapterLabel(event)} · ${event.title}`,String(index)));return opt;}));
      for(const group of groups){list.append(element('h4','',group.name));for(const {event,index} of group.items){const button=element('button','battle-scene',`${chapterLabel(event)} · ${event.title}`);button.type='button';button.dataset.index=index;button.onclick=()=>{stopBattlePlayback();showBattleStage(index);};list.append(button);}}
      battlePanel.hidden=false;
      // The detail and explore panels have just closed. Measure the new map
      // dimensions before drawing and fitting the first selected scene.
      map.invalidateSize({pan:false,animate:false});
      byId('battle-details').open=false;
      byId('battle-scenes').open=false;
      byId('battle-other-people').open=false;
      const exact=series.findIndex(e=>e.id===event.id);
      const nearest=event.schematic?.battlefield?.startsWith('xia-')?series.reduce((best,e,i)=>Number(e.id.split('-').at(-1))<=Number(event.id.split('-').at(-1))?i:best,0):0;
      showBattleStage(exact>=0?exact:nearest,false);
      clampBattlePanel();
      drawMarkers();drawLabels();
      fitBattle();
    },
    setHistoricalPlaces(places,independent=false) {
      historicalPlaces=places;
      independentPlaces=independent;
      const checkbox=byId('historical-places-layer');
      if(checkbox)checkbox.disabled=independent;
    },
    useRelief() {
      mode='relief';
      const radio=document.querySelector('input[name="map-layer"][value="relief"]');
      if(radio)radio.checked=true;
      updateView();
    },
    setEvents(events, activePlaceId) {
      if(battleEvent && (events.length!==visible.length || events.some((e,i)=>e.id!==visible[i]?.id))) clearBattle();
      visible = events;
      selected = activePlaceId;
      updateView();
    },
    setTime(time) {
      activeTime = time;
      boundaryLayer.clearLayers();
      const boundaries = boundaryProvider?.(time);
      if (boundaries) boundaryLayer.addData(boundaries);
    },
    focusPlace(place) {
      clearSelectionPoint();
      if (!place.anchor) return;
      focusPoint([place.anchor.lat, place.anchor.lon], Math.max(place.parentPlaceId?14:8, map.getZoom()));
    },
    focusModern(place) {
      showPoint([place.lat, place.lon]);
      focusPoint([place.lat, place.lon], place.zoom);
    },
    clearSelectionPoint,
    setTrajectory(segments) {
      trajectories.clearLayers();
      for (const segment of segments) L.polyline(segment.map(point => [point.lat,point.lon]), {
        interactive:false, color:'#e2b47e', weight:2, opacity:.82, dashArray:'5 6', className:'activity-route',
      }).addTo(trajectories);
    },
    fitPlaces(places) {
      const bounds = [...new Map(places.filter(place => place.anchor).map(place => [
        place.id, [place.anchor.lat, place.anchor.lon],
      ])).values()];
      if (bounds.length === 1) focusPoint(bounds[0], 7);
      if (bounds.length > 1) fit(bounds);
    },
    resetOverview: () => fit(FOCUS),
  };
}
