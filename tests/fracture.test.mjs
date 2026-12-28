import test from 'node:test';
import assert from 'node:assert/strict';
import {FRACTURE_LEVELS,COOP_LEVEL,LEVELS} from '../src/levels.mjs';
import {createState,step,commit,retry,undoEcho,echoPositions,setEchoProgram,replayProof,verifyProof} from '../src/engine.mjs';
import {chamberCode,decodeChamber,blankChamber} from '../src/studio.mjs';
const d={U:{x:0,y:-1},D:{x:0,y:1},L:{x:-1,y:0},R:{x:1,y:0},E:{shift:true},'.':{x:0,y:0}};
function run(s,seq,second=''){for(let i=0;i<seq.length;i++)step(s,d[seq[i]],d[second[i]||'.']);return s}
function rewind(s){const next=commit(s);assert.ok(next);return next}
const solutions=[
 ['EE'+'R'.repeat(6)],
 ['EEUED'+'R'.repeat(7)],
 ['U','R'.repeat(7)+'E'+'R'.repeat(3)+'EE'+'R'.repeat(4)],
 ['EEU','R'.repeat(7)+'U','R'.repeat(12)],
 ['EEUED'+'R'.repeat(7)+'U','.....'+'R'.repeat(12)+'E'+'RRURD'],
 ['EEDEUU','DR','......'+'R'.repeat(7)+'U','......'+'R'.repeat(13)+'EE'+'RRURD']
];
test('era shifts are deterministic and deny passage in the wrong era',()=>{
 let s=createState(FRACTURE_LEVELS[0]);run(s,'RRR');assert.equal(s.player.x,4);run(s,'EE');assert.equal(s.player.era,'past');run(s,'R');assert.equal(s.player.x,5);run(s,'E');assert.equal(s.player.era,'past');run(s,'RRR');assert.equal(s.outcome,'won');
});
test('repair is cause-and-effect, requires the past, and resets for retry',()=>{
 let s=createState(FRACTURE_LEVELS[1]);run(s,'U');assert.equal(s.repaired,false);run(s,'EE');assert.equal(s.repaired,true);assert.equal(retry(s).repaired,false);run(s,'EDRRRRRRR');assert.equal(s.outcome,'won');
});
for(let i=0;i<FRACTURE_LEVELS.length;i++)test('fracture chamber '+(i+15)+' complete solution and proof',()=>{
 let s=createState(FRACTURE_LEVELS[i]);
 for(const [n,seq] of solutions[i].entries()){run(s,seq);if(n<solutions[i].length-1)s=rewind(s)}
 assert.equal(s.outcome,'won',JSON.stringify({player:s.player,tick:s.tick,repaired:s.repaired,shards:s.shards,echoes:s.echoes.map(p=>p.at(-1))}));
 assert.deepEqual(verifyProof(s.level,replayProof(s)),{echoes:s.echoes.length,ticks:s.tick});
 const imported=decodeChamber(chamberCode(s.level));assert.deepEqual(imported.grid,s.level.grid);
});
test('repeat and follow commands are deterministic; hold is backward compatible',()=>{
 let s=rewind(run(createState(LEVELS[0]),'UU'));assert.equal(echoPositions(s,5)[0].y,2);
 assert.ok(setEchoProgram(s,0,'repeat'));run(s,'....');assert.equal(echoPositions(s)[0].y,4);assert.equal(setEchoProgram(s,0,'hold'),false);
 s=retry(s);assert.ok(setEchoProgram(s,0,'follow'));run(s,'RRRR');assert.ok(echoPositions(s)[0].x>2);const pos=echoPositions(s)[0];
 s=retry(s);run(s,'RRRR');assert.deepEqual(echoPositions(s)[0],pos);
});
test('two operatives record two echoes and both must exit',()=>{
 let s=createState(COOP_LEVEL);run(s,'UU','D.');s=rewind(s);assert.equal(s.echoes.length,2);assert.equal(undoEcho(s).echoes.length,0);
 run(s,'RRRRRRR.','.URRRRRR');assert.equal(s.outcome,'playing');
 run(s,'.','R');assert.equal(s.outcome,'won');assert.ok(verifyProof(COOP_LEVEL,replayProof(s)));
});
test('proof rejects invented scores and extra moves',()=>{
 const level=decodeChamber(chamberCode(blankChamber()));assert.throws(()=>verifyProof(level,[{actions:[[[0,0],[0,0]]],programs:[]}]),/did not clear/);
 assert.throws(()=>verifyProof(level,[{actions:[[[9,0],[0,0]]],programs:[]}]),/Invalid move/);
});
test('secret archives can be unlocked and both have valid solutions',async()=>{
 const {SECRET_LEVELS}=await import('../src/levels.mjs');
 let s=createState(SECRET_LEVELS.restore);run(s,'EEUEDRRRRRRU');s=rewind(s);run(s,'.....'+'R'.repeat(11)+'UDERR');assert.equal(s.outcome,'won',JSON.stringify(s.player));
 s=createState(SECRET_LEVELS.preserve);run(s,'EERRRRRRU');s=rewind(s);run(s,'EE'+'R'.repeat(7)+'E'+'R'.repeat(5));assert.equal(s.outcome,'won',JSON.stringify(s.player));
});
