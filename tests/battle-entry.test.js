import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mountMap} from '../src/map/view.js';
import {battleSeries,battleRoster,battleFitPadding} from '../src/map/battle.js';
import {createCatalog} from '../src/utils/catalog.js';
import {novelInput} from '../src/utils/novel.js';

const project=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
const catalog=createCatalog(novelInput(project));
const events=catalog.events;

// Minimal DOM/Leaflet recording doubles. Execute the actual mountMap entry
// point and navigation handlers, without a network or browser dependency.
function setup(width) {
  class Node {
    constructor(tag='div',text=''){this.classList={add(){},toggle(){}};this.tag=tag;this.textContent=text;this.children=[];this.dataset={};this.style={};this.attrs={};this.hidden=false;}
    addEventListener(){}
    append(...children){this.children.push(...children);}
    replaceChildren(...children){this.children=children;}
    setAttribute(k,v){this.attrs[k]=String(v);}
    querySelectorAll(tag){return this.children.flatMap(n=>[...(n.tag===tag?[n]:[]),...n.querySelectorAll(tag)]);}
  }
  const ids=new Map();
  const byId=id=>{if(!ids.has(id))ids.set(id,new Node());return ids.get(id);};
  Object.assign(byId('battle-panel'),{hidden:true,offsetLeft:8,offsetTop:8,offsetWidth:width>760?270:235,offsetHeight:180});byId('detail').hidden=true;byId('battle-opacity').value='85';byId('battle-names').checked=true;byId('battle-routes').checked=true;
  const layers=[],fits=[],actions=[];
  const panes=new Map();
  const map={
    attributionControl:{setPrefix(){}},
    createPane(name){const pane={style:{}};panes.set(name,pane);return pane;},
    getPane(name){return panes.get(name);},
    latLngToLayerPoint([lat,lon]){return {x:lon*1000,y:lat*1000};},layerPointToLatLng(p){return [p.y/1000,p.x/1000];},distance(){return 1000;},latLngToContainerPoint(){return {x:0,y:0};},
    getBounds(){return {pad(){return this;},contains(){return true;}};},
    hasLayer(){return false;},
    getSize(){return {x:width,y:800};},
    getCenter(){return [33,112];},getZoom(){return 7;},
    on(){},fitBounds(bounds,options){fits.push({bounds,options});actions.push('fit');return this;},
    invalidateSize(){actions.push('resize');return this;},
    setView(){actions.push('restore');return this;},
  };
  function layer(kind,options={}){return {kind,options,bindPopup(){return this;},on(){return this;},addTo(target){target.items?.push(this);return this;}};}
  const L={
    point:(x,y)=>({x,y}),polygon:(p,o)=>layer('polygon',o),map:()=>map,control:{scale:()=>layer('scale')},
    imageOverlay:(url,bounds,opts)=>layer('image',opts),tileLayer:()=>layer('tile'),
    layerGroup(){const group={items:[],addTo(){return this;},clearLayers(){this.items=[];},getLayers(){return this.items;}};layers.push(group);return group;},
    geoJSON:()=>layer('geojson'),rectangle:(b,o)=>layer('rectangle',o),polyline:(b,o)=>layer('polyline',o),
    marker:(b,o)=>layer('marker',o),circleMarker:(b,o)=>layer('circle',o),divIcon:o=>o,
  };
  const globals={L,cancelAnimationFrame(){},document:{getElementById:byId,createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t),addEventListener(){}},
    Option:class extends Node{constructor(text,value){super('option',text);this.value=value;}},
    ResizeObserver:class{observe(){}},matchMedia:()=>({matches:false})};
  const originals=new Map(Object.keys(globals).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  for(const [k,v] of Object.entries(globals))Object.defineProperty(globalThis,k,{configurable:true,writable:true,value:v});
  return {byId,layers,fits,actions,restore(){for(const [k,d] of originals){if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k];}}};
}
for(const width of [1366,390])test(`shared battle renders immediately at viewport width ${width}`,async()=>{
  const env=setup(width);
  try{
    const reader=mountMap({modern:[],people:catalog.people});
    for(const placeId of ['shaosong-xiacai','shaosong-liangshan','shaosong-cai-ruyang','shaosong-jin-hq','shaosong-wuyang','shaosong-mang-north-ferry','shaosong-shanzhou','shaosong-jiangning-shibu','shaosong-wushan-camp']){
      const first=events.find(e=>e.placeId===placeId&&e.schematic);
      const scenes=battleSeries(events,first);
      for(const index of [0,Math.min(3,scenes.length-2)]){
        const selected=scenes[index];let returned=0;
        await reader.showBattle(selected,events,()=>returned++);
        assert.equal(env.byId('battle-panel').hidden,false);
        assert.equal(env.byId('battle-progress').textContent,`${index+1} / ${scenes.length}`);
        assert.equal(env.byId('battle-stage').textContent,`第${selected.chapter}章 · ${selected.title}`);
        assert.equal(env.byId('battle-select').value,String(index));
        assert.equal(env.byId('battle-prev').disabled,index===0);
        assert.ok(env.layers.flatMap(layer=>layer.items).some(x=>x.kind==='rectangle'));
        assert.ok(env.layers.flatMap(layer=>layer.items).some(x=>x.kind==='marker'&&x.options.icon?.className==='battle-unit-icon'));
        assert.deepEqual(env.actions.slice(-2),['resize','fit']);
        const expected=battleFitPadding({x:width,y:800},env.byId('battle-panel'));
        assert.deepEqual(env.fits.at(-1).options.paddingTopLeft,expected.paddingTopLeft);
        assert.deepEqual(env.fits.at(-1).options.paddingBottomRight,expected.paddingBottomRight);
        assert.equal(env.byId('battle-scenes').open,false);
        assert.equal(env.byId('battle-details').open,false);
        assert.equal(env.byId('battle-other-people').open,false);
        const assertRoster=event=>{
          const roster=battleRoster(scenes,event,catalog.people);
          assert.deepEqual(env.byId('battle-current-people').children.map(link=>link.href),roster.current.map(person=>'./person.html?id='+encodeURIComponent(person.id)));
          assert.deepEqual(env.byId('battle-other-links').children.map(link=>link.textContent),roster.others.map(person=>person.name));
        };
        assertRoster(selected);
        assert.equal(env.byId('battle-list').querySelectorAll('button')[index].attrs['aria-current'],'true');
        env.byId('battle-next').onclick();assert.equal(env.byId('battle-progress').textContent,`${index+2} / ${scenes.length}`);assertRoster(scenes[index+1]);
        env.byId('battle-prev').onclick();assert.equal(env.byId('battle-progress').textContent,`${index+1} / ${scenes.length}`);
        env.byId('battle-select').value=String(scenes.length-1);env.byId('battle-select').onchange();
        assert.equal(env.byId('battle-next').disabled,true);
        env.byId('battle-list').querySelectorAll('button')[0].onclick();
        assert.equal(env.byId('battle-progress').textContent,`1 / ${scenes.length}`);
        env.byId('battle-close').onclick();assert.equal(returned,1);
        assert.equal(env.byId('battle-panel').hidden,true);assert.equal(env.layers.at(-1).items.length,0);
      }
    }
  }finally{env.restore();}
});
