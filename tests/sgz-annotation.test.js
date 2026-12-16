import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {corpusReference} from '../src/utils/sgz.js';
const read = async path => JSON.parse(await readFile(new URL('../data/sgz/'+path,import.meta.url),'utf8'));
test('volume 4 annotation evidence retains exact note and cited work',async()=>{
  const [facts,volume] = await Promise.all([read('events.json'),read('corpus/04.json')]);
  const event = facts.events.find(e=>e.id==='sgz-cao-fang-jinyang-gate-241');
  const evidence = facts.existingEvidence['wu-invades-fan'];
  assert.ok(evidence.some(e=>e.citation.layer==='body'));
  for(const item of [event,evidence.find(e=>e.citation.layer==='annotation')]){
    const c=item.citation;
    assert.equal(c.layer,'annotation');
    assert.equal(c.citedWork,'干宝《晋纪》');
    assert.ok(volume.paragraphs.find(p=>p.id===c.paragraphId).notes.find(n=>n.id===c.annotationId).text.includes(c.quote));
    const ref=corpusReference(c,new Map([[4,volume]]));
    assert.match(ref.label,/裴松之注引干宝/);
    assert.ok(ref.url.endsWith(c.annotationId));
  }
  assert.equal(event.placeId,null);
});

test('every volume 4 body and note has its own revision-matched reading decision',async()=>{
  const [volume,progress,facts] = await Promise.all([
    read('corpus/04.json'), read('audit/reading-progress.json'), read('events.json'),
  ]);
  const ids = volume.paragraphs.flatMap(p => [p.id,...p.notes.map(n => n.id)]);
  assert.equal(ids.length,117);
  for(const id of ids){
    assert.equal(progress[id]?.revision,String(volume.source.revision));
    assert.equal(progress[id]?.reading,'已精读');
    assert.ok(progress[id]?.note);
  }
  const sources=facts.existingEvidence['cao-mao-killed']
    .filter(w => w.citation.annotationId==='sgz-v04-p0058-n01')
    .map(w => w.citation.citedWork);
  assert.equal(new Set(sources).size,6);
});
