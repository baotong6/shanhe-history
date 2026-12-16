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
