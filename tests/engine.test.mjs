import test from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS} from '../src/levels.mjs';
import {createState,step,commit,retry,undoEcho,activeGates,echoPositions,plates,cell,equal,COLORS,MAX_TICKS} from '../src/engine.mjs';
const dirs=[{x:0,y:0},{x:1,y:0},{x:0,y:1},{x:-1,y:0},{x:0,y:-1}];
function plan(state,target){
  // Time-expanded BFS allows waiting for previous recordings to reach plates.
  const q=[{p:state.player,t:state.tick,prev:null,dir:null}],seen=new Set([state.tick+','+state.player.x+','+state.player.y]);
  for(let head=0;head<q.length;head++){
    const n=q[head];if(equal(n.p,target)){const path=[];for(let v=n;v.prev;v=v.prev)path.push(v.dir);return path.reverse()}
    if(n.t>=MAX_TICKS)continue;
    const t=n.t+1,gates=activeGates(state.level,[n.p,...echoPositions(state,t)]);
    for(const d of dirs){
      const p={x:n.p.x+d.x,y:n.p.y+d.y},tile=cell(state.level,p.x,p.y);
      if(tile==='#'||tile==='~'||(COLORS[tile.toLowerCase()]&&tile===tile.toUpperCase()&&!gates.has(tile.toLowerCase())))continue;
      if(tile==='X'&&!equal(p,target))continue;
      const key=t+','+p.x+','+p.y;if(seen.has(key))continue;seen.add(key);q.push({p,t,prev:n,dir:d});
    }
  }
  throw Error('No safe route to '+JSON.stringify(target));
}
function go(state,target){for(const d of plan(state,target))step(state,d);assert.deepEqual(state.player,{x:target.x,y:target.y});}
test('collision, pressure plate and exact echo playback',()=>{
  let s=createState(LEVELS[0]);step(s,{x:0,y:-1});step(s,{x:0,y:-1});
  assert.deepEqual(s.player,{x:2,y:2});assert.ok(activeGates(s.level,[s.player]).has('a'));
  const original=s.recording.map(p=>({...p}));s=commit(s);assert.deepEqual(s.echoes[0],original);assert.deepEqual(s.player,s.level.start);
  assert.deepEqual(echoPositions(s,1),[original[1]]);assert.deepEqual(echoPositions(s,MAX_TICKS),[original.at(-1)]);
  assert.equal(retry(s).echoes.length,1);assert.equal(undoEcho(s).echoes.length,0);
});
test('gate remains closed until all matching plates are occupied',()=>{
 const l=LEVELS[1], ps=plates(l);
 assert.equal(activeGates(l,[ps[0]]).size,0);assert.ok(activeGates(l,ps).has('a'));
});
test('closed gate blocks movement and walls are solid',()=>{
 let s=createState(LEVELS[0]);step(s,{x:1,y:0});step(s,{x:1,y:0});step(s,{x:1,y:0});assert.deepEqual(s.player,{x:4,y:4});
 step(s,{x:0,y:-1});step(s,{x:1,y:0});assert.deepEqual(s.player,{x:4,y:3});
});
test('timeout and fracture are recoverable',()=>{
 let s=createState(LEVELS[0]);for(let i=0;i<MAX_TICKS;i++)step(s);assert.equal(s.outcome,'timeout');assert.ok(commit(s));
 s=createState(LEVELS[3]);step(s,{x:0,y:1});assert.equal(s.outcome,'fracture');assert.equal(commit(s),false);assert.equal(retry(s).outcome,'playing');
});
test('echo limit rejects extra recordings',()=>{
 let s=createState(LEVELS[0]);step(s);s=commit(s);step(s);assert.equal(commit(s),false);
});
for(const [i,l] of LEVELS.entries())test('campaign '+(i+1)+': '+l.title+' has a valid deterministic solution',()=>{
 let s=createState(l);
 assert.equal(l.grid.length,l.height);assert.ok(l.grid.every(r=>r.length===l.width));
 const targets=plates(l).sort((a,b)=>a.id.localeCompare(b.id));
 assert.ok(targets.length<=l.maxEchoes);
 for(const p of targets){go(s,p);assert.equal(s.outcome,'playing');const next=commit(s);assert.ok(next);s=next}
 go(s,l.exit);assert.equal(s.outcome,'won');assert.ok(s.tick<MAX_TICKS);
});
