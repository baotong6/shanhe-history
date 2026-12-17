import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {novelInput} from '../src/utils/novel.js';
import {createCatalog} from '../src/utils/catalog.js';
import {matchesTime} from '../src/timeline/model.js';
import {battleDirectory} from '../src/map/battle.js';
const p=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
test('timeline includes all recorded events even with stale metadata',()=>{
  const catalog=createCatalog(novelInput({...p,timeline:{...p.timeline,endYear:1131}}));
  const end=Math.max(...catalog.periods.map(x=>x.endYear));
  assert.ok(end>=1132);
  const shown=catalog.events.filter(e=>matchesTime(e,{mode:'through',start:1127,end,periodId:''}));
  assert.equal(shown.length,catalog.events.length);
  const battles=battleDirectory(shown);
  assert.equal(battles.find(b=>b.key==='fangzhou').events.length,11);
  assert.ok(battles.some(b=>b.key==='yaoshan'));
});
