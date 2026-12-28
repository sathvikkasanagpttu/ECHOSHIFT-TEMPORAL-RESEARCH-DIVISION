// A local chamber format that can be copied, shared and played without a server.
export const TILE_PALETTE={
  '.':'Floor','#':'Wall','S':'Spawn','X':'Exit','a':'Cyan plate','A':'Cyan gate','b':'Amber plate','B':'Amber gate','c':'Violet plate','C':'Violet gate','P':'Pulse gate','~':'Fracture','*':'Fragment','1':'Past gate','2':'Present gate','3':'Future gate','!':'Past repair console','=':'Repairable bridge'
};
const allowed=new Set(Object.keys(TILE_PALETTE));
export function blankChamber(width=11,height=9){
  const grid=Array.from({length:height},(_,y)=>Array.from({length:width},(_,x)=>x===0||y===0||x===width-1||y===height-1?'#':'.'));
  grid[Math.floor(height/2)][2]='S';grid[Math.floor(height/2)][width-3]='X';
  return {title:'My chamber',grid:grid.map(r=>r.join('')),maxEchoes:2,pulse:{period:20,open:7,offset:0},patrols:[]};
}
export function validateChamber(raw){
  if(!raw||typeof raw!=='object'||!Array.isArray(raw.grid))throw Error('Invalid chamber data.');
  const height=raw.grid.length,width=typeof raw.grid[0]==='string'?raw.grid[0].length:0;
  if(width<8||width>24||height<6||height>16)throw Error('Use a grid 8–24 columns and 6–16 rows.');
  const grid=raw.grid;
  let start=null,exit=null;const counts={};
  grid.forEach((row,y)=>{
    if(typeof row!=='string'||row.length!==width)throw Error('Every grid row must have the same width.');
    [...row].forEach((tile,x)=>{
      if(!allowed.has(tile))throw Error('Unknown tile '+tile);
      if((x===0||y===0||x===width-1||y===height-1)&&tile!=='#')throw Error('The outside boundary must be walls.');
      counts[tile]=(counts[tile]||0)+1;if(tile==='S')start={x,y};if(tile==='X')exit={x,y};
    });
  });
  if(counts.S!==1||counts.X!==1)throw Error('Place exactly one spawn and one exit.');
  for(const color of ['a','b','c'])if(Boolean(counts[color])!==Boolean(counts[color.toUpperCase()]))throw Error('Every colored plate needs a matching gate, and vice versa.');
  const maxEchoes=Number(raw.maxEchoes);if(!Number.isInteger(maxEchoes)||maxEchoes<0||maxEchoes>4)throw Error('Echo limit must be 0–4.');
  if((counts.a||0)+(counts.b||0)+(counts.c||0)>maxEchoes+1)throw Error('Too many simultaneous plates for the echo limit.');
  if(Boolean(counts['='])!==Boolean(counts['!']))throw Error('A repair console and bridge must be paired.');
  if((counts['*']||0)>6)throw Error('Use at most six fragments.');
  // Flood-fill checks that a physical path exists, ignoring gate timing.
  const queue=[start],seen=new Set([start.x+','+start.y]);let connected=false;
  for(let i=0;i<queue.length;i++){
    const p=queue[i];if(p.x===exit.x&&p.y===exit.y)connected=true;
    for(const [dx,dy] of [[0,1],[1,0],[0,-1],[-1,0]]){
      const x=p.x+dx,y=p.y+dy,tile=grid[y]?.[x],key=x+','+y;
      if(tile&&tile!=='#'&&tile!=='~'&&!seen.has(key)){seen.add(key);queue.push({x,y})}
    }
  }
  if(!connected)throw Error('Spawn and exit must have a safe physical path.');
  const p=raw.pulse||{period:20,open:7,offset:0};
  if(!Number.isInteger(p.period)||p.period<4||p.period>60||!Number.isInteger(p.open)||p.open<1||p.open>=p.period||!Number.isInteger(p.offset||0)||Math.abs(p.offset||0)>60)throw Error('Invalid pulse timing.');
  if(raw.patrols!=null&&!Array.isArray(raw.patrols))throw Error('Invalid patrols.');
  const patrols=(raw.patrols||[]).map(d=>{
    if(!Array.isArray(d.path)||d.path.length<2||d.path.length>24||!Number.isInteger(d.stepTicks)||d.stepTicks<1||d.stepTicks>20)throw Error('Invalid patrol path.');
    const path=d.path.map(q=>{if(!Number.isInteger(q.x)||!Number.isInteger(q.y)||!['.','*'].includes(grid[q.y]?.[q.x]))throw Error('Patrols must use safe floor tiles.');return {x:q.x,y:q.y}});
    for(let i=0;i<path.length;i++){const a=path[i],b=path[(i+1)%path.length];if(Math.abs(a.x-b.x)+Math.abs(a.y-b.y)>1)throw Error('A patrol path must move between adjacent floor cells.')}
    return {path,stepTicks:d.stepTicks};
  });
  if(patrols.length>4)throw Error('Use at most four patrols.');
  const title=typeof raw.title==='string'?raw.title.trim().slice(0,60):'My chamber';
  return {title:title||'My chamber',subtitle:'Custom temporal chamber',hint:'Design and test your own timeline. Colored plates open matching gates; pulse gates cycle, and all fragments are required. E shifts era; repair consoles activate in the past.',width,height,start,exit,grid:[...grid],maxEchoes,pulse:{period:p.period,open:p.open,offset:p.offset||0},patrols,sector:'custom'};
}
export function chamberCode(raw){
  const l=validateChamber(raw);
  const compact={title:l.title,grid:l.grid,maxEchoes:l.maxEchoes,pulse:l.pulse,patrols:l.patrols};
  const bytes=new TextEncoder().encode(JSON.stringify(compact));
  return (l.grid.some(r=>/[123!=]/.test(r))?'ES3.':'ES2.')+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
export function decodeChamber(code){
  if(typeof code!=='string'||code.length>9000||!/^ES[23]\.[A-Za-z0-9_-]+$/.test(code.trim()))throw Error('Invalid EchoShift chamber code.');
  try{
    const encoded=code.trim().slice(4).replaceAll('-','+').replaceAll('_','/');
    const bytes=Uint8Array.from(atob(encoded),c=>c.charCodeAt(0));return validateChamber(JSON.parse(new TextDecoder().decode(bytes)));
  }catch(e){throw Error('Cannot import chamber: '+e.message)}
}
