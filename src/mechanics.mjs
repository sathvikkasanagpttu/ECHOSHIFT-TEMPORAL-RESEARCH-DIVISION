// All timing is deterministic: every mechanic uses simulation ticks, not wall time.
export const pulseOpen=(level,tick)=>{
  const p=level.pulse||{period:20,open:7,offset:0};
  return ((tick+(p.offset||0))%p.period)<p.open;
};
export function patrolPositions(level,tick){
  return (level.patrols||[]).map(p=>p.path[Math.floor(tick/(p.stepTicks||3))%p.path.length]);
}
export function shardPositions(level){
  const out=[];level.grid.forEach((row,y)=>[...row].forEach((tile,x)=>{if(tile==='*')out.push({x,y})}));return out;
}
export const pointKey=p=>p.x+','+p.y;
export const isSamePoint=(a,b)=>a.x===b.x&&a.y===b.y;
export function hazardAt(level,p,tick){return patrolPositions(level,tick).some(d=>isSamePoint(d,p))}
export function missionRating(level,echoes,ticks){
  const optimal=level.parEchoes??level.maxEchoes;
  const seconds=ticks*.18;
  return echoes<=optimal&&seconds<=Math.min(30,level.parSeconds??18)?3:echoes<=optimal?2:1;
}
export function achievementList(completed,dailyCompleted,customCompleted){
  const count=Object.keys(completed||{}).length;
  const three=Object.values(completed||{}).filter(r=>r.stars===3).length;
  return [
    {id:'first',name:'First Contact',description:'Clear your first campaign chamber.',earned:count>=1},
    {id:'loop',name:'Temporal Operator',description:'Clear the original seven chambers.',earned:count>=7},
    {id:'master',name:'Timeline Architect',description:'Clear the first fourteen campaign chambers.',earned:Array.from({length:14},(_,i)=>i).every(i=>completed?.[i])},
    {id:'fracture',name:'Paradox Survivor',description:'Clear all six fracture chambers.',earned:Array.from({length:6},(_,i)=>i+14).every(i=>completed?.[i])},
    {id:'gold',name:'Perfect Synchronization',description:'Earn three stars in five chambers.',earned:three>=5},
    {id:'daily',name:'Daily Operative',description:'Complete a daily challenge.',earned:Object.keys(dailyCompleted||{}).length>=1},
    {id:'creator',name:'Chamber Architect',description:'Clear a custom chamber.',earned:!!customCompleted}
  ];
}
