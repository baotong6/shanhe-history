import {createLabelLayout, nearestVisibleOffset} from './label-layout.js';
import {createOverviewDots} from './overview-dots.js';
import {situationPalette} from './palette.js';
import {battleDirectory,battleBackground,sharedGeometry} from './battle.js';
import {battlefields} from './registry.js';
import {byId,element} from '../utils/dom.js';
import {isLiterary} from '../utils/date.js';
import {groupByAnchor, collapseSceneGroups} from './clustering.js';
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

export function mountMap({modern, selectionPanel, people=[], historicalPlaces = [], scenePlaces = [], onPlace, onCluster, onEmpty, onLocate, boundaryProvider, prepareBattle, onMapState=()=>{}, archiveNavigation, chapterLabel=event=>`第${event.chapter??'—'}章`}) {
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
  let overviewDots, labelMeasure;
  let placeLabelBoxes = [];
  let player;
  let openRequest=0;
  function clearBattle(){openRequest++;player?.clearBattle();}
  async function showBattle(event,events,callback){
    const ticket=++openRequest;
    if(!player){
      const {mountBattlePlayer}=await import('./battle-view.js');
      if(ticket!==openRequest)return;
      player=mountBattlePlayer({map,L,people,archiveNavigation,chapterLabel,prepareBattle,onMapState,flash,
        redraw(){drawMarkers();drawLabels();}});
    }
    return player.showBattle(event,events,callback);
  }
  const trajectories = L.layerGroup().addTo(map);
  let profileLegs=[],routeCursor=[];
  const profileRouteLayers=new Map(),routeCursorLayer=L.layerGroup().addTo(map);
  let profileRoutePane;
  function routeColor(progress){
    const stops=[[96,207,197],[240,196,105],[243,119,107]];
    const position=Math.max(0,Math.min(1,progress))*2,index=Math.min(1,Math.floor(position));
    return 'rgb('+stops[index].map((c,i)=>Math.round(c+(stops[index+1][i]-c)*(position-index))).join(',')+')';
  }
  function ensureProfileRoutePane(){
    if(!profileRoutePane){profileRoutePane=map.createPane('person-trajectory');profileRoutePane.style.zIndex=440;}
  }
  function buildPersonLeg(leg){
    ensureProfileRoutePane();
    const group=L.layerGroup(),from=leg.from.place.anchor,to=leg.to.place.anchor;
    const a=map.latLngToLayerPoint([from.lat,from.lon]),b=map.latLngToLayerPoint([to.lat,to.lon]);
    const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
    if(length<3)return group;
    const nx=-dy/length,ny=dx/length;
    const bend=Math.sign(leg.lane)*Math.min(length*.46,9+Math.abs(leg.lane)*Math.min(14,length*.13));
    const curve=t=>L.point(a.x+dx*t+nx*4*bend*t*(1-t),a.y+dy*t+ny*4*bend*t*(1-t));
    const points=Array.from({length:25},(_,i)=>map.layerPointToLatLng(curve(i/24)));
    const color=routeColor(leg.progress);
    const opts={pane:'person-trajectory',lineCap:'round',lineJoin:'round',smoothFactor:0};
    L.polyline(points,{...opts,color:'#10221f',weight:5,opacity:.65,interactive:false}).addTo(group);
    const title=leg.from.place.ancientName+' → '+leg.to.place.ancientName;
    const line=L.polyline(points,{...opts,color,weight:2.6,opacity:.92,dashArray:'6 4',bubblingMouseEvents:false,className:'activity-route'});
    line.bindTooltip(()=>element('span','',title+' · '+leg.timeLabel),{sticky:true,direction:'top',className:'activity-route-tooltip'});
    line.bindPopup(()=>{
      const popup=element('div','activity-route-popup');
      popup.append(element('strong','',title),element('p','',leg.timeLabel),
        element('p','profile-muted',leg.skipped?'中间另有未纳入此线的活动记录；此线只连接两个可排序记录。':'连接先后记录的活动地点，不是实测道路。'));
      return popup;
    },{maxWidth:270});line.addTo(group);
    if(length>=12){
      const t=.58,tip=curve(t),tail=curve(t-.035),vx=tip.x-tail.x,vy=tip.y-tail.y,n=Math.hypot(vx,vy)||1;
      const ux=vx/n,uy=vy/n,size=Math.min(10,length*.32),h=size*.46;
      const arrow=[tip,L.point(tip.x-ux*size-uy*h,tip.y-uy*size+ux*h),L.point(tip.x-ux*size+uy*h,tip.y-uy*size-ux*h)]
        .map(point=>map.layerPointToLatLng(point));
      L.polygon(arrow,{...opts,color:'#10221f',weight:.8,fillColor:color,fillOpacity:1,interactive:false}).addTo(group);
    }
    return group;
  }
  function drawPersonRoute(rebuild=false){
    // Curves use screen-space offsets; regenerate on zoom, not every
    // animation step. Scrubbing only adds/removes the affected leg layers.
    if(rebuild){trajectories.clearLayers();profileRouteLayers.clear();}
    const active=new Set(profileLegs);
    for(const [leg,layer] of profileRouteLayers)if(!active.has(leg)&&trajectories.hasLayer(layer))trajectories.removeLayer(layer);
    for(const leg of profileLegs){
      if(!profileRouteLayers.has(leg))profileRouteLayers.set(leg,buildPersonLeg(leg));
      const layer=profileRouteLayers.get(leg);
      if(!trajectories.hasLayer(layer))trajectories.addLayer(layer);
    }
    routeCursorLayer.clearLayers();
    if(routeCursor.length)ensureProfileRoutePane();
    for(const place of routeCursor)if(place.anchor)L.circleMarker([place.anchor.lat,place.anchor.lon],
      {pane:'person-trajectory',radius:13,color:'#ffe2a0',weight:2,fill:false,interactive:false}).addTo(routeCursorLayer);
  }
  map.on('zoomend',()=>{if(profileRouteLayers.size||profileLegs.length||routeCursor.length)drawPersonRoute(true);});
  map.createPane('territories').style.zIndex=350;
  map.getPane('territories').style.pointerEvents='none';
  const territoryLabels=L.layerGroup();
  const imperialLayer=L.layerGroup();
  const boundaryLayer=L.geoJSON(null,{pane:'territories',interactive:false,style:f=>{
    const side=f.properties.side,color=f.properties.color??situationPalette[side]?.[1]??'#aacc9d';
    if(f.properties.topology){
      // A shared geographic edge must not be simplified independently for
      // each SVG path: at low zoom that can produce slivers and overlaps.
      if(f.properties.kind==='territory-border'){
        const shared=f.properties.border==='shared';
        return {color:shared?'#ead9b5':color,weight:shared?1.05:1.15,opacity:shared?.74:.72,
          fill:false,stroke:true,smoothFactor:0,lineCap:'round',lineJoin:'round',
          dashArray:!shared&&side==='mongol'?'5 5':undefined};
      }
      return {color,fillColor:color,stroke:false,fill:true,fillOpacity:f.properties.fillOpacity,
        smoothFactor:0,fillRule:'evenodd'};
    }
    return {color,weight:1.15,opacity:.55,fillOpacity:f.properties.fillOpacity??(side==='mongol'?.15:.27),lineCap:'round',lineJoin:'round',smoothFactor:.35,dashArray:side==='mongol'?'5 5':undefined};
  }});
  let territoryVisible=false;
  let territoryCaption='';
  function syncTerritoryCaption(){
    const caption=byId('territory-caption');
    caption.textContent=territoryCaption;
    caption.hidden=!territoryVisible||!territoryCaption;
  }
  function setTerritoryVisible(show){
    territoryVisible=show;
    syncTerritoryCaption();
    for(const layer of [boundaryLayer,territoryLabels,imperialLayer]){if(show&&boundaryProvider){if(!map.hasLayer(layer))layer.addTo(map);}else if(map.hasLayer(layer))map.removeLayer(layer);}
  }
  let mode = 'auto';
  let visible = [];
  let battlePlaces=new Set();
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
    if (player?.event || (map.hasLayer(streets) && tileLoads && !tileErrors)) return;
    const zoom = map.getZoom();
    const bounds = map.getBounds();
    const candidates = [
      ...FEATURES.filter(item => zoom >= item.min && zoom < item.max),
      ...modern.filter(item => zoom >= item.labelZoom).sort((a, b) => a.labelZoom - b.labelZoom),
    ].filter(item => bounds.contains([item.lat, item.lon]));
    const reserved = [...placeLabelBoxes];
    if (overviewDots?.groups.length) {
      const origin = map.containerPointToLayerPoint([0,0]);
      for (const [point] of overviewDots.groups) {
        const x = point.x-origin.x, y = point.y-origin.y;
        reserved.push({x1:x-5, x2:x+5, y1:y-5, y2:y+5});
      }
    }
    for (const marker of markers.getLayers()) {
      const point = map.latLngToContainerPoint(marker.getLatLng());
      if (zoom < 7) reserved.push({x1:point.x-5, x2:point.x+5, y1:point.y-5, y2:point.y+5});
      else reserved.push({x1:point.x-19, x2:point.x+19, y1:point.y-14, y2:point.y+14});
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
    placeLabelBoxes = [];
    const zoom = map.getZoom();
    const overview = zoom < 7 && !player?.event;
    if (!overview) overviewDots?.clear();
    // These boards use their own fixed, click-only nodes; national anchors are not duplicated on the inset.
    if(player?.event && (battleBackground(player?.event)||sharedGeometry(player?.event)?.geographic)){activeGroup=new Map();return;}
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
    if (player?.event) collapseSceneGroups(byPlace,sceneIndex,map.getZoom(),selected,independentPlaces);
    const paddedBounds = map.getBounds().pad(.17);
    const points = [...byPlace.values()].filter(group => paddedBounds.contains([group.place.anchor.lat, group.place.anchor.lon]))
      .map(group => {
        const {x, y} = map.latLngToLayerPoint([group.place.anchor.lat, group.place.anchor.lon]);
        return {...group, x, y};
      });
    if (player?.event) {
      for (const item of points) {
        const point=[item.place.anchor.lat,item.place.anchor.lon];
        const content=element('div','battle-place-popup');
        content.append(element('strong','',item.place.ancientName));
        for (const event of item.events) content.append(element('div','',event.title));
        L.marker(point,{pane:'battle-points',icon:L.divIcon({className:item.place.parentPlaceId?'battle-point-icon battle-child-point':'battle-point-icon',html:element('span','battle-point-dot'),iconSize:[22,22],iconAnchor:[11,11]}),alt:item.place.ancientName}).bindPopup(content,{maxHeight:180}).addTo(markers);
      }
      activeGroup=byPlace;return;
    }
    const groups = groupByAnchor(points);
    let markerGroups = groups;
    if (overview) {
      if (groups.length) {
        overviewDots ??= createOverviewDots(L, map, openPlaces);
        overviewDots.draw(groups);
      } else overviewDots?.clear();
      markerGroups = selected ? groups.filter(group => group.some(item => item.place.id === selected)) : [];
    }
    // Place names compete only after zooming in (or when a place is selected).
    let layout, origin, fontFamily;
    if (markerGroups.length) {
      const priority = group => {
        if (group.some(item => item.place.id === selected)) return 4;
        const {place,events} = group[0];
        if (place.groupName && !place.parentPlaceId) return 3;
        if (place.parentPlaceId) return 0;
        return events.length ? 2 : 1;
      };
      markerGroups.sort((a,b) => priority(b)-priority(a) || b[0].events.length-a[0].events.length);
      origin = map.containerPointToLayerPoint([0,0]);
      layout = createLabelLayout(map.getSize());
      for (const [point] of groups) {
        const x = point.x-origin.x, y = point.y-origin.y;
        const radius = overview ? 5 : 13;
        layout.reserve({x1:x-radius,x2:x+radius,y1:y-radius,y2:y+radius});
      }
      labelMeasure ??= document.createElement('canvas').getContext('2d');
      fontFamily = getComputedStyle(map.getContainer()).getPropertyValue('--sans');
    }
    for (const places of markerGroups) {
      const picked = places.find(item => item.place.id === selected);
      const anchor = picked ?? places[0];
      const point = [anchor.place.anchor.lat, anchor.place.anchor.lon];
      const gazetteer = !anchor.events.length;
      const literary = !gazetteer && anchor.events.every(isLiterary);
      const child = Boolean(anchor.place.parentPlaceId);
      const mainPlace = Boolean(anchor.place.groupName) && !child;
      const name = placeTitle(anchor.place);
      const description = gazetteer ? '历史地名' : `${anchor.events.length} 条记录`;
      const title = `${name}，${description}${battlePlaces.has(anchor.place.id) ? '，有关联战场' : ''}`;
      const label = zoom >= 8 && anchor.events.length > 1 ? `${name} · ${anchor.events.length}` : name;
      const marker = L.marker(point, {
        icon:L.divIcon({
          className:`marker${overview ? ' overview-dot' : ''}${gazetteer ? ' gazetteer' : literary ? ' literary' : ''}${anchor.place.localPlace ? ' localPlace-marker' : ''}${child ? ' scene-marker' : mainPlace ? ' main-place-marker' : ''}${picked ? ' selected' : ''}`,
          html:element('span','marker-body'), iconSize:[26,26],
        }),
        title, alt:title, zIndexOffset:picked ? 1000 : 0,
      }).addTo(markers);
      const fontSize = picked ? 14 : 12;
      labelMeasure.font = (picked ? '600 ' : '400 ')+fontSize+'px '+fontFamily;
      const width = Math.ceil(labelMeasure.measureText(label).width)+(picked ? 14 : 6);
      const placement = layout.place({x:anchor.x-origin.x,y:anchor.y-origin.y},width,picked ? 24 : 20,!!picked);
      if (placement) placeLabelBoxes.push(placement.box);
      const className = 'history-label map-place-label'+(picked ? ' picked-label' : '');
      marker.bindTooltip(element('span','',label), {permanent:!!placement, direction:placement?.direction ?? 'auto',
        offset:placement?.offset ?? [16,0], className, opacity:1});
      marker.on('click', event => {
        // Tap targets are larger than the dots. Prefer the nearest visible dot.
        if (event.originalEvent?.detail && Number.isFinite(event.originalEvent.clientX)) {
          const tap = map.mouseEventToLayerPoint(event.originalEvent);
          let closest = places;
          let distance = Math.hypot(anchor.x-tap.x, anchor.y-tap.y);
          for (const other of groups) {
            const gap = Math.hypot(other[0].x-tap.x, other[0].y-tap.y);
            if (gap < distance) { closest = other; distance = gap; }
          }
          openPlaces(closest);
        } else openPlaces(places);
      });
    }
    activeGroup = byPlace;
  }

  function updateView() {
    syncBasemap();
    drawMarkers();
    drawLabels();
  }

  function openPlaces(items) {
    if (items.length > 1) {
      if (onCluster) onCluster(items);
      else {
        const list = element('div','coincident-places');
        for (const item of items) {
          const button = element('button','filter',placeTitle(item.place));
          button.type = 'button';
          button.onclick = () => onPlace(item.place,item.events);
          list.append(button);
        }
        const {lat,lon} = items[0].place.anchor;
        L.popup({maxHeight:180}).setLatLng([lat,lon]).setContent(list).openOn(map);
      }
      return;
    }
    const anchor = items[0];
    onPlace(anchor.place, anchor.events);
    if (anchor.place.groupName && !anchor.place.parentPlaceId && map.getZoom() < 10) {
      focusPoint([anchor.place.anchor.lat,anchor.place.anchor.lon],10);
    }
  }

  const mobileView = matchMedia('(max-width: 760px)');
  const mapElement = byId('map');
  const panelElements = selectionPanel ? [selectionPanel, ...document.querySelectorAll(
    '.timeline, #person-route-panel, .map-tools, #reopen-explore, .map-caption')] : [];
  let revealFrame, revealPasses = 0, moving = false;
  function mobileSelection() {
    return selectionPanel && !selectionPanel.hidden && selected && mobileView.matches && !player?.event;
  }
  function queueReveal() {
    if (revealFrame || moving || !revealPasses || !mobileSelection()) return;
    revealFrame = requestAnimationFrame(() => {
      revealFrame = 0;
      if (moving || !revealPasses || !mobileSelection()) return;
      const anchor = activeGroup.get(selected)?.place.anchor;
      if (!anchor) { revealPasses = 0; return; }
      const frame = mapElement.getBoundingClientRect();
      const position = map.latLngToContainerPoint([anchor.lat,anchor.lon]);
      const x = frame.left+position.x, y = frame.top+position.y;
      const dot = {left:x-15,right:x+15,top:y-15,bottom:y+15};
      const label = mapElement.querySelector('.picked-label')?.getBoundingClientRect();
      const target = label ? {left:Math.min(dot.left,label.left-3),right:Math.max(dot.right,label.right+3),
        top:Math.min(dot.top,label.top-3),bottom:Math.max(dot.bottom,label.bottom+3)} : dot;
      const panels = panelElements.map(el => el.getBoundingClientRect()).filter(r =>
        r.width && r.height && r.left<frame.right && r.right>frame.left && r.top<frame.bottom && r.bottom>frame.top);
      const delta = nearestVisibleOffset(target,frame,panels) ?? nearestVisibleOffset(dot,frame,panels);
      if (!delta || (!delta.x && !delta.y)) { revealPasses = 0; return; }
      // Recheck after the pan, since the label can switch sides near an edge.
      revealPasses--;
      const pixels = n => Math.sign(n)*Math.ceil(Math.abs(n));
      map.panBy([-pixels(delta.x),-pixels(delta.y)],{animate:!reduced,duration:.18});
    });
  }
  function revealSelection() {
    revealPasses = mobileSelection() ? 3 : 0;
    queueReveal();
  }
  if (selectionPanel) {
    map.on('movestart',()=>{moving=true;});
    map.on('moveend',()=>{moving=false;queueReveal();});
    map.on('dragstart',()=>{revealPasses=0;});
    new ResizeObserver(revealSelection).observe(selectionPanel);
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

  map.on('moveend',()=>{onMapState({view:{center:map.getCenter(),zoom:map.getZoom()}});updateView();});
  map.on('click', ({latlng, containerPoint, layerPoint}) => {
    const dot = overviewDots?.nearest(layerPoint,13);
    if (dot) { openPlaces(dot); return; }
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
  let locateRequest=0;
  map.on('locationfound', async event => {
    const request=++locateRequest;
    if(onLocate){
      let message;
      try{message=await onLocate(event.latlng);}catch{message='已定位，地点数据暂时无法读取。';}
      if(request!==locateRequest||!message)return;
      showPoint(event.latlng);
      fit(event.latlng.toBounds(100000));
      flash(message);
    }else{
      onEmpty(event.latlng, '当前位置');
      showPoint(event.latlng);
      focusPoint(event.latlng, 13);
      flash('已定位到当前位置。');
    }
  });
  map.on('locationerror', () => flash('无法获取当前位置，请检查浏览器定位权限。'));

  byId('zoom-in').onclick = () => map.zoomIn();
  byId('zoom-out').onclick = () => map.zoomOut();
  byId('home-map').onclick = () => {clearBattle();fit(NATIONAL, true);};
  const locate = byId('locate-map');
  if (locate) locate.onclick = () => map.locate({timeout:8000, maximumAge:0});
  byId('toggle-layers').onclick = () => {
    const picker = byId('layer-picker');
    picker.hidden = !picker.hidden;
    byId('toggle-layers').setAttribute('aria-expanded', String(!picker.hidden));
  };
  byId('layer-picker').onchange = event => {
    if(event.target.id==='kingdoms-territory-layer')return;
    onMapState({layers:{base:event.target.name==='map-layer'?event.target.value:mode,places:!!byId('historical-places-layer')?.checked}});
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
  new ResizeObserver(() => {
    map.invalidateSize({pan:false, debounceMoveend:true});
    revealSelection();
  }).observe(mapElement);
  fit(FOCUS);
  return {
    clearBattle,
    showBattle,
    revealSelection,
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
      if(player?.event && (events.length!==visible.length || events.some((e,i)=>e.id!==visible[i]?.id))) clearBattle();
      if(visible!==events){
        battlePlaces=new Set();
        for(const entry of battleDirectory(events)){
          const frame=battlefields[entry.key];
          for(const place of frame?.places??entry.events.map(e=>e.placeId))battlePlaces.add(place);
        }
      }
      visible = events;
      const selectionChanged = selected !== activePlaceId;
      selected = activePlaceId;
      updateView();
      if (selectionChanged) revealSelection();
    },
    setTerritoryVisible,
    setImperialPosition(event){
      imperialLayer.clearLayers();
      if(!event?.place?.anchor)return;
      const {lat,lon}=event.place.anchor;
      const node=document.createElement('span');
      node.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" width="34" height="46" viewBox="0 0 34 46"><path d="M5 44V3" stroke="#ffe2a0" stroke-width="2"/><path d="M6 5Q17 1 27 7L25 25Q15 20 6 24Z" fill="#d9aa48" stroke="#ffe2a0"/><path d="M11 12q13-9 10 2t-8 4" fill="none" stroke="#853d30" stroke-width="2"/><path d="M27 8l6 3M26 15l6 3M25 22l6 4" stroke="#e9c66e" stroke-width="2"/></svg>';
      L.marker([lat,lon],{zIndexOffset:1000,icon:L.divIcon({className:'imperial-standard',html:node,iconSize:[34,46],iconAnchor:[5,44]})})
        .bindTooltip(element('span','','赵玖 · '+event.place.ancientName),{permanent:true,direction:'right',offset:[14,-18],className:'history-label'})
        .bindPopup(()=>{
          const content=document.createElement('div');
          content.append(element('strong','','御驾行踪 · '+event.imperialMonth));
          if(event.imperialCarried)content.append(element('p','','沿用最近已知驻地'));
          for(const stop of event.imperialStops??[event]){
            const button=element('button','','第'+stop.chapter+'章 · '+stop.place.ancientName+' · '+stop.title);
            button.type='button';button.style.cssText='display:block;text-align:left;margin:6px 0;white-space:normal';
            button.addEventListener('click',()=>onPlace(stop.place,[stop]));content.append(button);
          }
          return content;
        }).addTo(imperialLayer);
    },
    setTime(time) {
      activeTime = time;
      boundaryLayer.clearLayers();
      const boundaries = boundaryProvider?.(time);
      territoryCaption=boundaries?.caption??'';
      syncTerritoryCaption();
      territoryLabels.clearLayers();
      if(boundaries){boundaryLayer.addData(boundaries);
        for(const f of boundaries.features){const {side,label,name}=f.properties;if(!label)continue;
          const [title,color]=situationPalette[side]??[name,f.properties.color];
          const node=document.createElement('span');node.textContent=name??title;node.style.color=color;
          node.style.cssText+=';font-size:18px;font-weight:700;white-space:nowrap;text-shadow:0 1px 4px #000,0 0 5px #000;pointer-events:none';
          if(f.properties.topology)node.style.cssText+=';display:inline-block;transform:translate(-50%,-50%);letter-spacing:.08em;text-shadow:0 1px 2px #121a17,0 0 5px #121a17';
          L.marker([label[1],label[0]],{interactive:false,keyboard:false,icon:L.divIcon({className:'territory-name',html:node,iconSize:[0,0]})}).addTo(territoryLabels);
        }
      }
    },
    focusPlace(place, keepVisible = false) {
      clearSelectionPoint();
      if (!place.anchor) return;
      if (keepVisible && mobileSelection() && selected === place.id &&
          map.getBounds().contains([place.anchor.lat,place.anchor.lon])) {
        revealSelection();
        return;
      }
      focusPoint([place.anchor.lat, place.anchor.lon], Math.max(place.parentPlaceId?14:8, map.getZoom()));
    },
    focusModern(place) {
      showPoint([place.lat, place.lon]);
      focusPoint([place.lat, place.lon], place.zoom);
    },
    clearSelectionPoint,
    setPersonRoute(legs,cursor=[]){
      profileLegs=legs;routeCursor=cursor;
      drawPersonRoute();
    },
    setTrajectory(segments) {
      profileLegs=[];routeCursor=[];profileRouteLayers.clear();routeCursorLayer.clearLayers();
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
