import {pulseOpen,patrolPositions,shardPositions,pointKey,hazardAt} from './mechanics.mjs';
export const TICK_MS=180;
export const LOOP_MS=30000;
export const MAX_TICKS=Math.ceil(LOOP_MS/TICK_MS);
export const COLORS={a:'#55e4ff',b:'#ffcc69',c:'#cba1ff'};
export const equal=(a,b)=>a.x===b.x&&a.y===b.y;
export const cell=(level,x,y)=>level.grid[y]?.[x]??'#';
export const clone=p=>({x:p.x,y:p.y});
export function plates(level){
  const out=[];
  level.grid.forEach((row,y)=>[...row].forEach((id,x)=>{if(COLORS[id])out.push({x,y,id})}));
  return out;
}
export function activeGates(level,actors){
  const ps=plates(level), ids=[...new Set(ps.map(p=>p.id))];
  return new Set(ids.filter(id=>ps.filter(p=>p.id===id).every(p=>actors.some(a=>equal(a,p)))));
}
export function createState(level, echoes=[]){
  return {level,echoes,player:clone(level.start),recording:[clone(level.start)],tick:0,outcome:'playing',moves:0,shards:[],blockedExit:false};
}
export function echoPositions(state,tick=state.tick){
  return state.echoes.map(path=>path[Math.min(tick,path.length-1)]);
}
export function step(state, direction={x:0,y:0}){
  if(state.outcome!=='playing')return state;
  const nextTick=state.tick+1;
  const ghosts=echoPositions(state,nextTick);
  const gates=activeGates(state.level,[state.player,...ghosts]);
  const {x,y}=direction;
  state.blockedExit=false;
  if(Math.abs(x)+Math.abs(y)===1){
    const next={x:state.player.x+x,y:state.player.y+y},tile=cell(state.level,next.x,next.y);
    const gate=COLORS[tile.toLowerCase()]&&tile===tile.toUpperCase();
    const exitLocked=tile==='X'&&state.shards.length<shardPositions(state.level).length;
    if(exitLocked)state.blockedExit=true;
    if(tile!=='#'&&(!gate||gates.has(tile.toLowerCase()))&&(tile!=='P'||pulseOpen(state.level,nextTick))&&!exitLocked){
      state.player=next;state.moves++;
      if(tile==='*'&&!state.shards.includes(pointKey(next)))state.shards.push(pointKey(next));
      if(tile==='~')state.outcome='fracture';
      else if(tile==='X')state.outcome='won';
    }
  }
  // Drones are synchronized to the same tick clock as recordings.
  if(state.outcome==='playing'&&hazardAt(state.level,state.player,nextTick))state.outcome='fracture';
  state.recording.push(clone(state.player));state.tick=nextTick;
  if(state.tick>=MAX_TICKS&&state.outcome==='playing')state.outcome='timeout';
  return state;
}
export function commit(state){
  if(state.outcome==='won'||state.outcome==='fracture'||state.echoes.length>=state.level.maxEchoes||state.recording.length<2)return false;
  return createState(state.level,[...state.echoes,state.recording.map(clone)]);
}
export function retry(state){return createState(state.level,state.echoes)}
export function undoEcho(state){return createState(state.level,state.echoes.slice(0,-1))}
