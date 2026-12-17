import test from 'node:test';
import assert from 'node:assert/strict';
import {schematicGeometry} from '../src/map/battle.js';
test('schematic anchor, north and east directions',()=>{
 const g=schematicGeometry({place:{anchor:{lat:33,lon:115}},schematic:{origin:[170,95],nodes:[[170,95,'anchor'],[200,50,'NE']],routes:[]}});
 assert.deepEqual(g.nodes[0].point,[33,115]);assert.ok(g.nodes[1].point[0]>33);assert.ok(g.nodes[1].point[1]>115);
 assert.equal(schematicGeometry({}),null);
});
