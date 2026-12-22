import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mountFloatingPanel,clampPanelPosition} from '../src/components/floating-panel.js';
import {mountTimeline} from '../src/timeline/view.js';
import {matchesTime,monthIndex} from '../src/timeline/model.js';
import {renderDetail} from '../src/components/detail.js';
import {createCatalog} from '../src/utils/catalog.js';
import {novelInput} from '../src/utils/novel.js';
import {addGazetteer} from '../src/utils/gazetteer.js';

class Node {
  constructor(tag='div') {this.tag=tag;this.children=[];this.style={};this.attrs={};this.dataset={};this.hidden=false;this.textContent='';this.listeners={};this.classes=new Set();this.classList={add:(s)=>this.classes.add(s),toggle:(s,v)=>v?this.classes.add(s):this.classes.delete(s)};}
  append(...nodes){this.children.push(...nodes);}
  replaceChildren(...nodes){this.children=nodes;this.textContent='';}
  setAttribute(k,v){this.attrs[k]=v;}
  addEventListener(k,fn){this.listeners[k]=fn;}
  contains(n){return this===n||this.children.some(c=>c.contains?.(n));}
  focus(){}
  setPointerCapture(){}
  text(){return this.textContent+this.children.map(c=>c.text?.()??String(c)).join(' ');}
}
function dom(mobile=true) {
 const nodes=new Map();
 const get=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id);};
 globalThis.document={getElementById:get,createElement:t=>new Node(t),createElementNS:(ns,t)=>Object.assign(new Node(t),{namespaceURI:ns}),activeElement:null};
 globalThis.matchMedia=()=>({matches:mobile});
 globalThis.ResizeObserver=class{constructor(fn){this.fn=fn;}observe(){}};
 get('time-mode').options=[new Node(),new Node(),new Node()];
 get('time-mode').closest=()=>get('time-options');
 get('toggle-timeline').closest=()=>get('timeline');
 return get;
}
test('拖动详情并折叠，位置不会越出地图',()=>{
 const get=dom(), panel=get('panel'),handle=get('handle'),body=get('body'),toggle=get('toggle');
 panel.parentElement={clientWidth:320,clientHeight:400};
 Object.assign(panel,{offsetLeft:10,offsetTop:10,offsetWidth:200,offsetHeight:90});
 const controller=mountFloatingPanel({panel,handle,body,toggle,collapsed:true});
 assert.equal(body.hidden,true);assert.equal(toggle.attrs['aria-expanded'],'false');
 toggle.listeners.click();assert.equal(body.hidden,false);
 const evt={isPrimary:true,button:0,pointerId:1,clientX:10,clientY:10,stopPropagation(){},preventDefault(){}};
 handle.listeners.pointerdown(evt);
 handle.listeners.pointermove({...evt,clientX:500,clientY:500});
 assert.equal(panel.style.left,'114px');assert.equal(panel.style.top,'304px');
 handle.listeners.pointerup(evt);
 controller.setCollapsed(true);assert.equal(body.hidden,true);
 assert.deepEqual(clampPanelPosition(-1,500,200,300,220,100),[0,194]);
});
test('手机时间轴默认折叠，展开不改筛选，收起停止播放',()=>{
 const get=dom(),changes=[];
 const timeline=mountTimeline({world:'shaosong',periods:[{id:'p',label:'建炎',startYear:1127,endYear:1129}],events:[]},v=>changes.push(v));
 timeline.showOverview(false);
 assert.equal(get('local-timeline').hidden,true);
 const last=changes.at(-1),count=changes.length;
 get('toggle-timeline').onclick();
 assert.equal(get('local-timeline').hidden,false);assert.equal(get('time-options').hidden,false);
 assert.equal(changes.length,count);assert.deepEqual(changes.at(-1),last);
 get('play').onclick();assert.equal(get('play').title,'暂停时间轴');
 timeline.setCollapsed(true);assert.equal(get('play').title,'播放时间轴');
 timeline.showOverview(true);assert.equal(get('history-overview').hidden,false);
 timeline.setCollapsed(true);assert.equal(get('history-overview').hidden,true);
 timeline.showOverview(false);assert.equal(get('local-timeline').hidden,true);
});
test('桌面时间轴默认展开',()=>{
 const get=dom(false);
 const t=mountTimeline({periods:[{id:'p',label:'阶段',startYear:1,endYear:2}],events:[]},()=>{});
 t.showOverview(false);assert.equal(get('local-timeline').hidden,false);
});
test('小说详情展示正文与章回，隐藏原始考证和网址',()=>{
 const get=dom(),p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
 const c=createCatalog(novelInput(p));c.records=c.events;addGazetteer(c,{places:[],eventLinks:[]},[],{});c.world='shaosong';
 const e=c.events.find(e=>e.chapter>86&&e.schematic);
 assert.ok(e);
 renderDetail({kind:'event',data:e},c,c.events,()=>{},()=>{},()=>{});
 assert.equal(get('detail-title').textContent,e.title);
 assert.match(get('detail-content').text(),/第2卷 · 第\d+章/);
 assert.ok(get('detail-content').text().includes(e.summary));
 assert.doesNotMatch(get('detail-content').text(),/https?:\/\/|地理核对依据|小说空间示意/);
 const place=e.place;place.geographyStatus='确址待考 https://example.com/';
 renderDetail({kind:'ancient',data:place},c,c.events,()=>{},()=>{},()=>{});
 assert.doesNotMatch(get('detail-content').text(),/https?:\/\/|确址待考/);
 renderDetail(null,c,c.events,()=>{});assert.equal(get('detail').hidden,true);
});

test('绍宋首页初始全时段，覆盖全部已收录月份',()=>{
 const get=dom(false),changes=[];
 const events=JSON.parse(readFileSync(new URL('../data/atlas/shaosong/index-events.json',import.meta.url)));
 const first=Math.min(...events.map(e=>e.time.startYear)),last=Math.max(...events.map(e=>e.time.endYear));
 mountTimeline({world:'shaosong',config:{monthly:true},periods:[{id:'p',label:'绍宋',startYear:first,endYear:last}],events},v=>changes.push(v),undefined,undefined,undefined,{startAtBeginning:true});
 const range=changes.at(-1);
 assert.deepEqual(range,{mode:'range',start:first,end:last,periodId:'',startMonth:1,endMonth:12});
 assert.equal(events.filter(e=>matchesTime(e,range)).length,events.length);
 assert.equal(get('year-start').value,monthIndex(first,1));
 assert.equal(get('year-end').value,monthIndex(last,12));
 assert.equal(get('reset-time').attrs['aria-pressed'],'true');
 get('year-end').value=monthIndex(first,8);get('year-end').oninput();
 assert.equal(get('reset-time').attrs['aria-pressed'],'false');
 get('reset-time').onclick();
 assert.deepEqual(changes.at(-1),range);
});
test('绍宋具体月份分享链接优先，其他历史阶段开局行为不变',()=>{
 const get=dom(false),changes=[];
 const events=[{kind:'literary',time:{startYear:1127,endYear:1136}}];
 mountTimeline({world:'shaosong',periods:[{id:'p',label:'绍宋',startYear:1127,endYear:1136}],events},v=>changes.push(v),undefined,undefined,undefined,{startAtBeginning:true,at:'1132-7'});
 assert.deepEqual(changes.at(-1),{mode:'year',start:1132,end:1132,periodId:'',startMonth:7,endMonth:7});
 assert.equal(get('reset-time').attrs['aria-pressed'],'false');
 dom(false);changes.length=0;
 mountTimeline({periods:[{id:'p',label:'历史阶段',startYear:184,endYear:280}],events:[]},v=>changes.push(v),undefined,undefined,undefined,{startAtBeginning:true});
 assert.deepEqual(changes.at(-1),{mode:'year',start:184,end:184,periodId:''});
});
