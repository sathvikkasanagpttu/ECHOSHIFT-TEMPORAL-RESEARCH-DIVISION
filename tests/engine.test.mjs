import test from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS,dailyLevel} from '../src/levels.mjs';
import {pulseOpen,hazardAt,shardPositions,pointKey,missionRating,achievementList} from '../src/mechanics.mjs';
import {createState,step,commit,retry,undoEcho,activeGates,echoPositions,plates,cell,equal,COLORS,MAX_TICKS} from '../src/engine.mjs';
const dirs=[{x:0,y:0},{x:1,y:0},{x:0,y:1},{x:-1,y:0},{x:0,y:-1}];
function plan(state,target){
  // Time-expanded BFS allows waiting for previous recordings to reach plates.
  const shards=shardPositions(state.level), idx=new Map(shards.map((p,i)=>[pointKey(p),i]));
  const allMask=(1<<shards.length)-1;let initialMask=0;for(const k of state.shards)initialMask|=1<<idx.get(k);
  const q=[{p:state.player,t:state.tick,mask:initialMask,prev:null,dir:null}],seen=new Set([state.tick+','+state.player.x+','+state.player.y+','+initialMask]);
  for(let head=0;head<q.length;head++){
    const n=q[head];if(equal(n.p,target)&&(!equal(target,state.level.exit)||n.mask===allMask)){const path=[];for(let v=n;v.prev;v=v.prev)path.push(v.dir);return path.reverse()}
    if(n.t>=MAX_TICKS)continue;
    const t=n.t+1,gates=activeGates(state.level,[n.p,...echoPositions(state,t)]);
    for(const d of dirs){
      const p={x:n.p.x+d.x,y:n.p.y+d.y},tile=cell(state.level,p.x,p.y);
      if(tile==='#'||tile==='~'||(COLORS[tile.toLowerCase()]&&tile===tile.toUpperCase()&&!gates.has(tile.toLowerCase()))||(tile==='P'&&!equal(n.p,p)&&!pulseOpen(state.level,t))||hazardAt(state.level,p,t))continue;
      if(tile==='X'&&(!equal(p,target)||n.mask!==allMask))continue;
      const bit=idx.has(pointKey(p))?1<<idx.get(pointKey(p)):0,mask=n.mask|bit;
      const key=t+','+p.x+','+p.y+','+mask;if(seen.has(key))continue;seen.add(key);q.push({p,t,mask,prev:n,dir:d});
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
for(const [i,l] of LEVELS.slice(0,14).entries())test('campaign '+(i+1)+': '+l.title+' has a valid deterministic solution',()=>{
 let s=createState(l);
 assert.equal(l.grid.length,l.height);assert.ok(l.grid.every(r=>r.length===l.width));
 const targets=plates(l).sort((a,b)=>a.id.localeCompare(b.id));
 assert.ok(targets.length<=l.maxEchoes);
 for(const p of targets){go(s,p);assert.equal(s.outcome,'playing');const next=commit(s);assert.ok(next);s=next}
 go(s,l.exit);assert.equal(s.outcome,'won');assert.ok(s.tick<MAX_TICKS);
});

test('pulse gate opens and shuts deterministically',()=>{
  const l=LEVELS[7];assert.equal(pulseOpen(l,0),true);assert.equal(pulseOpen(l,1),false);assert.equal(pulseOpen(l,20),true);
});
test('patrol contact fractures the current loop',()=>{
  const l=LEVELS[8],s=createState(l);s.player={x:7,y:5};step(s);assert.equal(s.outcome,'fracture');
});
test('energy fragments are collected once and lock the exit',()=>{
  const l=LEVELS[9],s=createState(l);s.player={x:3,y:6};
  step(s,{x:0,y:1});assert.deepEqual(s.shards,['3,7']);step(s,{x:0,y:-1});step(s,{x:0,y:1});assert.equal(s.shards.length,1);
  s.player={x:12,y:5};step(s,{x:1,y:0});assert.equal(s.blockedExit,true);
  assert.equal(retry(s).shards.length,0);
});
test('daily challenge is deterministic for UTC date',()=>{
 const a=dailyLevel(new Date('2026-12-28T00:00:00Z')),b=dailyLevel(new Date('2026-12-28T23:00:00Z'));assert.deepEqual(a,b);
});
test('ratings and achievements derive from completion records',()=>{
 assert.equal(missionRating(LEVELS[0],1,20),3);assert.equal(achievementList({0:{stars:3}},{},false)[0].earned,true);
});
