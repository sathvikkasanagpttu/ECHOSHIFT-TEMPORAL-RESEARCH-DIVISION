import {pulseOpen,shardPositions,pointKey,hazardAt} from './mechanics.mjs';
export const TICK_MS=180;
export const LOOP_MS=30000;
export const MAX_TICKS=Math.ceil(LOOP_MS/TICK_MS);
export const COLORS={a:'#55e4ff',b:'#ffcc69',c:'#cba1ff'};
export const ERAS=['past','present','future'];
export const equal=(a,b)=>a.x===b.x&&a.y===b.y;
export const cell=(level,x,y)=>level.grid[y]?.[x]??'#';
export const clone=p=>({x:p.x,y:p.y,...(p.era?{era:p.era}:{})});
export const isTemporal=level=>level.grid.some(r=>/[123!=]/.test(r));
export function plates(level){
  const out=[];
  level.grid.forEach((row,y)=>[...row].forEach((id,x)=>{if(COLORS[id])out.push({x,y,id})}));
  return out;
}
export function activeGates(level,actors){
  const ps=plates(level),ids=[...new Set(ps.map(p=>p.id))];
  return new Set(ids.filter(id=>ps.filter(p=>p.id===id).every(p=>actors.some(a=>equal(a,p)))));
}
const timed=(level,p)=>isTemporal(level)?{...clone(p),era:'present'}:clone(p);
export function createState(level,echoes=[],programs=[]){
  const player=timed(level,level.start),partner=level.partnerStart?timed(level,level.partnerStart):null;
  return {level,echoes,programs,player,partner,recording:[clone(player)],partnerRecording:partner?[clone(partner)]:[],ghostHistory:echoes.map(p=>[clone(p[0])]),actions:[],priorRuns:[],tick:0,outcome:'playing',moves:0,shards:[],repaired:false,blockedExit:false};
}
const echoIndex=(path,tick,program)=>{
  if(program==='repeat'&&path.length>1){const n=path.length-1,t=tick%(n*2);return t<=n?t:n*2-t}
  return Math.min(tick,path.length-1);
};
export function echoPositions(state,tick=state.tick){
  return state.echoes.map((path,i)=>state.ghostHistory?.[i]?.[tick]||path[echoIndex(path,tick,state.programs?.[i])]);
}
export function setEchoProgram(state,index,program){
  if(state.tick!==0||!Number.isInteger(index)||!state.echoes[index]||!['hold','repeat','follow'].includes(program))return false;
  state.programs[index]=program;return true;
}
export function tileAccessible(level,p,era,repaired,gates,tick){
  const tile=cell(level,p.x,p.y),gate=COLORS[tile.toLowerCase()]&&tile===tile.toUpperCase();
  return tile!=='#'&&(!gate||gates.has(tile.toLowerCase()))&&(tile!=='P'||pulseOpen(level,tick))&&(!'123'.includes(tile)||ERAS[Number(tile)-1]===era)&&(tile!=='='||(repaired&&era!=='past'));
}
function applyRepair(state,actors){
  if(actors.some(p=>p&&p.era==='past'&&cell(state.level,p.x,p.y)==='!'))state.repaired=true;
}
function nextGhosts(state,tick){
  const base=echoPositions(state,tick),prev=echoPositions(state,state.tick),gates=activeGates(state.level,[state.player,...prev,...(state.partner?[state.partner]:[])]);
  return base.map((p,i)=>{
    const path=state.echoes[i];
    if(state.programs[i]!=='follow'||tick<path.length)return clone(p);
    const current=prev[i],target=state.player;
    if(equal(current,target))return clone(current);
    const opts=[{x:Math.sign(target.x-current.x),y:0},{x:0,y:Math.sign(target.y-current.y)}];
    for(const d of opts){
      if(!d.x&&!d.y)continue;
      const next={...current,x:current.x+d.x,y:current.y+d.y};
      if(tileAccessible(state.level,next,current.era||'present',state.repaired,gates,tick)&&!['~','X','!'].includes(cell(state.level,next.x,next.y))&&!hazardAt(state.level,next,tick))return next;
    }
    return clone(current);
  });
}
export function step(state,direction={x:0,y:0},partnerDirection={x:0,y:0}){
  if(state.outcome!=='playing')return state;
  const nextTick=state.tick+1,ghosts=nextGhosts(state,nextTick);
  ghosts.forEach((g,i)=>state.ghostHistory[i].push(clone(g)));
  applyRepair(state,ghosts);
  const gates=activeGates(state.level,[state.player,...ghosts,...(state.partner?[state.partner]:[])]);
  state.blockedExit=false;
  const move=(p,d)=>{
    if(!p)return null;
    let next=clone(p);
    if(d.shift&&isTemporal(state.level)){
      const era=ERAS[(ERAS.indexOf(p.era||'present')+1)%3];
      if(tileAccessible(state.level,p,era,state.repaired,gates,nextTick))next.era=era;
    }else if(Number.isInteger(d.x)&&Number.isInteger(d.y)&&Math.abs(d.x)+Math.abs(d.y)===1){
      const candidate={...p,x:p.x+d.x,y:p.y+d.y},tile=cell(state.level,candidate.x,candidate.y);
      const locked=tile==='X'&&state.shards.length<shardPositions(state.level).length;
      if(locked)state.blockedExit=true;
      if(!locked&&tileAccessible(state.level,candidate,p.era||'present',state.repaired,gates,nextTick)){next=candidate;state.moves++}
    }
    if(cell(state.level,next.x,next.y)==='*'&&!state.shards.includes(pointKey(next)))state.shards.push(pointKey(next));
    return next;
  };
  state.player=move(state.player,direction);state.partner=move(state.partner,partnerDirection);
  const live=[state.player,...(state.partner?[state.partner]:[])];
  applyRepair(state,live);
  if(live.some(p=>cell(state.level,p.x,p.y)==='~'||hazardAt(state.level,p,nextTick)))state.outcome='fracture';
  else if(live.every(p=>cell(state.level,p.x,p.y)==='X')&&state.shards.length===shardPositions(state.level).length)state.outcome='won';
  state.recording.push(clone(state.player));
  if(state.partner)state.partnerRecording.push(clone(state.partner));
  state.actions.push([direction.shift?'shift':[direction.x||0,direction.y||0],partnerDirection.shift?'shift':[partnerDirection.x||0,partnerDirection.y||0]]);
  state.tick=nextTick;
  if(state.tick>=MAX_TICKS&&state.outcome==='playing')state.outcome='timeout';
  return state;
}
export const echoCost=state=>state.partner?2:1;
export function commit(state){
  if(state.outcome==='won'||state.outcome==='fracture'||state.echoes.length+echoCost(state)>state.level.maxEchoes||state.recording.length<2)return false;
  const recordings=[state.recording.map(clone),...(state.partner?[state.partnerRecording.map(clone)]:[])];
  const next=createState(state.level,[...state.echoes,...recordings],[...Array.from({length:state.echoes.length},(_,i)=>state.programs[i]||'hold'),...recordings.map(()=> 'hold')]);
  next.priorRuns=[...state.priorRuns,{actions:state.actions,programs:[...state.programs]}];return next;
}
export function retry(state){const next=createState(state.level,state.echoes,[...state.programs]);next.priorRuns=[...state.priorRuns];return next}
export function undoEcho(state){const n=echoCost(state),next=createState(state.level,state.echoes.slice(0,-n),state.programs.slice(0,-n));next.priorRuns=state.priorRuns.slice(0,-1);return next}
export function replayProof(state){return [...state.priorRuns,{actions:state.actions,programs:[...state.programs]}]}
export function verifyProof(level,runs){
  if(!Array.isArray(runs)||runs.length<1||runs.length>5)throw Error('Invalid timeline proof.');
  let state=createState(level);
  const decode=d=>{if(d==='shift')return {shift:true};if(!Array.isArray(d)||d.length!==2||!d.every(Number.isInteger)||Math.abs(d[0])+Math.abs(d[1])>1)throw Error('Invalid move.');return {x:d[0],y:d[1]}};
  for(let i=0;i<runs.length;i++){
    const run=runs[i];
    if(!run||!Array.isArray(run.actions)||run.actions.length<1||run.actions.length>MAX_TICKS||!Array.isArray(run.programs)||run.programs.length>state.echoes.length)throw Error('Invalid run.');
    run.programs.forEach((p,n)=>{if(p!=null&&!setEchoProgram(state,n,p))throw Error('Invalid echo program.')});
    for(const pair of run.actions){if(!Array.isArray(pair)||pair.length!==2||state.outcome!=='playing')throw Error('Invalid action sequence.');step(state,decode(pair[0]),decode(pair[1]))}
    if(i<runs.length-1){state=commit(state);if(!state)throw Error('Invalid rewind.')}
  }
  if(state.outcome!=='won')throw Error('Timeline did not clear the chamber.');
  return {echoes:state.echoes.length,ticks:state.tick};
}
