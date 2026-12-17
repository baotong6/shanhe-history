import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {historyStages,novelStages} from '../src/timeline/stages.js';
test('literary overview preserves historical stages and does not activate unfinished worlds',()=>{
  assert.equal(historyStages.filter(s=>s.available).length,1);
  assert.equal(novelStages.find(s=>s.id==='three-kingdoms-romance').action,'literary-filter');
  assert.equal(novelStages.find(s=>s.id==='shaosong').available,false);
  const draft=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
  assert.equal(draft.status,'planned');
  assert.deepEqual(draft.events,[]);
});
