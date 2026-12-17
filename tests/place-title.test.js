import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {placeTitle} from '../src/search/index.js';
const project=JSON.parse(readFileSync(new URL('../data/novels/shaosong/project.json',import.meta.url)));
test('坊州子地点保留独立名称',()=>{
 const children=project.places.filter(p=>p.parentPlaceId==='shaosong-fangzhou');
 assert.equal(children.length,4);
 assert.equal(new Set(children.map(placeTitle)).size,4);
 assert.ok(children.every(p=>placeTitle(p)===p.sceneName));
 assert.equal(placeTitle(project.places.find(p=>p.id==='shaosong-fangzhou')),'坊州');
});
