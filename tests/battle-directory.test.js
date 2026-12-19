import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCatalog} from '../src/utils/catalog.js';
import {novelInput,novelChapter} from '../src/utils/novel.js';
import {battleDirectory,battleOptions,battleKey,battleRoster,battleParticipants,battlesForPlace,battleForPlace} from '../src/map/battle.js';
import {battlefields} from '../src/map/battlefields.js';
import {renderBattleDirectory} from '../src/components/battle-directory.js';
const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
const c=createCatalog(novelInput(p));
test('战场目录每个共享战场只列出一次，保持筛选和章回顺序',()=>{
  const directory=battleDirectory(c.events);
  assert.equal(new Set(directory.map(g=>g.key)).size,directory.length);
  const expected=new Map();
  for(const event of c.events)for(const scene of battleOptions(event)){
    const key=battleKey(scene);
    if(battlefields[key]?.archiveMap||(!scene.place?.anchor&&!battlefields[key]?.campaign))continue;
    if(!expected.has(key))expected.set(key,[]);
    expected.get(key).push(scene.id);
  }
  assert.deepEqual(new Set(directory.map(g=>g.key)),new Set(expected.keys()));
  const compare=(a,b)=>a.chapter-b.chapter||a.id.localeCompare(b.id);
  for(const g of directory){
    assert.deepEqual(g.events.map(e=>e.id).sort(),expected.get(g.key).sort());
    assert.ok(g.events.every((e,i)=>!i||compare(g.events[i-1],e)<=0));
  }
  assert.ok(directory.every((g,i)=>!i||compare(directory[i-1].events[0],g.events[0])<=0));
  assert.deepEqual(battleDirectory(c.events.filter(e=>e.chapter<=80)).map(g=>g.key),['huai','shaosong-liangshan']);
  assert.deepEqual(battleDirectory([]),[]);
});
test('战场目录点击直接传入该战场首个可见事件',()=>{
  class Node {
    constructor(){this.children=[];this.dataset={};}
    append(...items){this.children.push(...items);}
    replaceChildren(...items){this.children=items;}
    setAttribute(){}
  }
  const old=globalThis.document;globalThis.document={createElement:()=>new Node(),createElementNS:()=>new Node()};
  try{
    const list=new Node();let selected;
    const count=renderBattleDirectory(list,c.events,{chapterLabel:e=>novelChapter(e,c),openBattle:e=>selected=e});
    assert.equal(count,battleDirectory(c.events).length);assert.equal(list.children.length,count);
    const shan=list.children.find(n=>n.dataset.battleKey==='shanzhou');
    assert.match(shan.children[1].children[1].textContent,/第2卷 · 第11—76章 · 10 个事件/);
    shan.onclick();assert.equal(battleKey(selected),'shanzhou');assert.equal(selected.chapter,97);
  }finally{globalThis.document=old;}
});
test('参战人物包括人物关联及军阵明确姓名，切章后更新且不重复',()=>{
  const shan=battleDirectory(c.events).find(g=>g.key==='shanzhou').events;
  const first=battleRoster(shan,shan[0],c.people);
  const names=[...first.current,...first.others].map(p=>p.name);
  for(const name of ['李彦仙','邵云','邵兴','邵隆','翟兴','翟进','完颜活女'])assert.ok(names.includes(name),name);
  assert.equal(new Set(names).size,names.length);
  const last=battleRoster(shan,shan.at(-1),c.people);
  assert.ok(last.current.some(p=>p.name==='韩世忠'));assert.notDeepEqual(first.current,last.current);
  assert.equal(last.current.length+last.others.length,names.length);
  // Overlapping names cannot add a spurious short-name match.
  assert.deepEqual(battleParticipants({schematic:{units:[{label:'欧阳张三军'}]}},[{id:'1',name:'欧阳张三'},{id:'2',name:'张三'}]).map(p=>p.id),['1']);
});

test('坊州地点同时提供坊州及雕阴山战场入口，坊州优先',()=>{
 const matches=battlesForPlace(c.events,'shaosong-fangzhou');
 assert.deepEqual(matches.map(battleKey),['fangzhou','diaoyin']);
 assert.equal(battleKey(battleForPlace(c.events,'shaosong-fangzhou')),'fangzhou');
 assert.equal(battleDirectory(c.events).find(g=>g.key==='fangzhou').events.length,11);
});

 test('洛阳不因外地战事关联而出现陕州战场入口',()=>{
 assert.deepEqual(battlesForPlace(c.events,'shaosong-luoyang').map(battleKey),['luoyang']);
 assert.ok(battlesForPlace(c.events,'shaosong-shanzhou').some(e=>battleKey(e)==='shanzhou'));
});
