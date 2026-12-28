import test from 'node:test';
import assert from 'node:assert/strict';
import {blankChamber,validateChamber,chamberCode,decodeChamber} from '../src/studio.mjs';
import {LEVELS} from '../src/levels.mjs';
test('custom level code round trips including Unicode titles',()=>{
 const raw=blankChamber();raw.title='My chamber • 時間';const code=chamberCode(raw);assert.match(code,/^ES2\./);const decoded=decodeChamber(code);assert.equal(decoded.title,raw.title);assert.deepEqual(decoded.grid,raw.grid);assert.equal(decoded.maxEchoes,2)
});
test('all campaign chambers can be imported into Studio and shared',()=>{
 for(const level of LEVELS){const decoded=decodeChamber(chamberCode(level));assert.deepEqual(decoded.grid,level.grid);assert.equal(decoded.title,level.title)}
});
test('studio rejects malformed codes, missing exits, broken boundaries, and unmatched plates',()=>{
 assert.throws(()=>decodeChamber('no'),/Invalid/);
 const raw=blankChamber();raw.grid=raw.grid.map(r=>r.replace('X','.'));assert.throws(()=>validateChamber(raw),/spawn and one exit/);
 const border=blankChamber();border.grid[0]='.'+border.grid[0].slice(1);assert.throws(()=>validateChamber(border),/boundary/);
 const plate=blankChamber();plate.grid[2]=plate.grid[2].slice(0,2)+'a'+plate.grid[2].slice(3);assert.throws(()=>validateChamber(plate),/matching gate/);
});
test('studio rejects disconnected exits and out-of-range pulse settings',()=>{
 const raw=blankChamber();raw.grid=raw.grid.map((r,y)=>y===0||y===raw.grid.length-1?r:r.slice(0,5)+'#'+r.slice(6));assert.throws(()=>validateChamber(raw),/physical path/);
 const invalid=blankChamber();invalid.pulse={period:10,open:10};assert.throws(()=>validateChamber(invalid),/pulse timing/);
});
