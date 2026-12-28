// All chambers are authored on a grid. Gates open while ALL matching plates are occupied.
const make = (title, subtitle, hint, width, height, start, exit, walls, gates, plates, hazards=[], maxEchoes=4) => {
  const grid=Array.from({length:height},(_,y)=>Array.from({length:width},(_,x)=> x===0||y===0||x===width-1||y===height-1?'#':'.'));
  for(const [x,y] of walls) grid[y][x]='#';
  for(const [x,y,id] of gates) grid[y][x]=id.toUpperCase();
  for(const [x,y,id] of plates) grid[y][x]=id;
  for(const [x,y] of hazards) grid[y][x]='~';
  grid[start[1]][start[0]]='S';grid[exit[1]][exit[0]]='X';
  return {title,subtitle,hint,width,height,grid:grid.map(row=>row.join('')),start:{x:start[0],y:start[1]},exit:{x:exit[0],y:exit[1]},maxEchoes};
};
const vertical=(x,h,gaps)=>Array.from({length:h-2},(_,i)=>i+1).filter(y=>!gaps.includes(y)).map(y=>[x,y]);
const horizontal=(y,w,gaps)=>Array.from({length:w-2},(_,i)=>i+1).filter(x=>!gaps.includes(x)).map(x=>[x,y]);
const CLASSIC_LEVELS=[
  make('First Contact','You are your own teammate.','Stand on the cyan plate, then press R to create an echo. On the next loop, walk through the gate while your echo holds the plate.',11,8,[2,4],[8,4],vertical(5,8,[4]),[[5,4,'a']],[[2,2,'a']],[],1),
  make('Double Take','Two signals. One door.','Record one echo on each cyan plate. The gate opens only while both plates are occupied. Your third self can reach the exit.',12,9,[2,4],[9,4],vertical(6,9,[4]),[[6,4,'a']],[[2,2,'a'],[4,6,'a']],[],2),
  make('Relay Station','A chain reaction across two chambers.','Hold cyan first. In another loop, cross that gate and record an echo on the amber plate. The next loop can pass both gates.',15,9,[2,4],[12,4],[...vertical(5,9,[4]),...vertical(10,9,[4])],[[5,4,'a'],[10,4,'b']],[[2,2,'a'],[8,6,'b']],[],2),
  make('Fault Lines','The floor remembers every mistake.','Avoid the red fracture tiles. Hold cyan and amber simultaneously to cross a winding route. You may rewind early to preserve a safe recording.',15,11,[2,5],[12,5],[...vertical(5,11,[3]),...vertical(10,11,[7]),[7,2],[7,3],[8,3],[8,8]],[[5,3,'a'],[10,7,'b']],[[3,8,'a'],[7,6,'b']],[[2,6],[3,6],[4,6],[7,4],[9,5],[11,6],[12,6]],2),
  make('Split Decision','A signal is not enough.','Cyan needs two echoes; amber requires a third in the middle chamber. Keep the recordings in the order you created them.',16,10,[2,5],[13,5],[...vertical(6,10,[5]),...vertical(11,10,[5])],[[6,5,'a'],[11,5,'b']],[[2,2,'a'],[4,7,'a'],[9,2,'b']],[[4,4],[4,5],[4,6],[8,6],[9,6]],3),
  make('Crossed Wires','Time is a network.','The upper and lower corridors use independent gates. Make echoes on cyan and amber, then reach the violet plate beyond them before recording the final helper.',15,13,[2,2],[12,10],[...vertical(5,13,[3]),...horizontal(7,15,[8]),...vertical(10,13,[10,5])],[[5,3,'a'],[8,7,'b'],[10,10,'c']],[[2,5,'a'],[8,3,'b'],[7,10,'c']],[[3,3],[7,4],[8,4],[9,4],[11,8],[12,8],[13,8]],3),
  make('The Last Second','Four echoes. One final escape.','Four recordings will open three barriers. Cyan needs two separate plates; amber and violet each need a helper. All four past selves must cooperate.',19,11,[2,5],[16,5],[...vertical(5,11,[5]),...vertical(10,11,[5]),...vertical(14,11,[5])],[[5,5,'a'],[10,5,'b'],[14,5,'c']],[[2,2,'a'],[3,8,'a'],[8,2,'b'],[12,8,'c']],[[3,4],[3,5],[3,6],[7,6],[8,6],[12,3],[13,3],[16,6]],4)
];

const advanced=(title,subtitle,hint,w,h,start,exit,walls,gates,plates,hazards,maxEchoes,extra={})=>{
  const base=make(title,subtitle,hint,w,h,start,exit,walls,gates,plates,hazards,maxEchoes);
  const grid=base.grid.map(r=>[...r]);
  for(const [x,y] of extra.pulseGates||[])grid[y][x]='P';
  for(const [x,y] of extra.shards||[])grid[y][x]='*';
  return {...base,...extra,grid:grid.map(r=>r.join('')),sector:'advanced'};
};
const drone=(path,stepTicks=3)=>({path:path.map(([x,y])=>({x,y})),stepTicks});
const ADVANCED_LEVELS=[
  advanced('Pulse Protocol','A gate with its own heartbeat.','Record an echo on cyan. Cross the first gate, then wait until the blue pulse gate opens. Its cycle is shared across every timeline.',15,9,[2,4],[12,4],[...vertical(5,9,[4]),...vertical(10,9,[4])],[[5,4,'a']],[[2,2,'a']],[],1,{pulseGates:[[10,4]],pulse:{period:20,open:6,offset:5},parSeconds:15}),
  advanced('Patrol Sweep','The facility is not empty.','Avoid moving red security drones. Their route repeats on a fixed timeline. Use your echo to hold cyan and safely time your crossing.',14,10,[2,5],[11,5],vertical(5,10,[5]),[[5,5,'a']],[[2,2,'a']],[[8,3],[8,7]],1,{patrols:[drone([[7,5],[8,5],[9,5],[8,5]],3)],parSeconds:15}),
  advanced('Fragment Vault','The exit needs a full energy signature.','Collect all three luminous fragments in the final loop. Your echoes hold the gates, but only your current self can collect fragments.',16,10,[2,5],[13,5],[...vertical(5,10,[5]),...vertical(10,10,[5])],[[5,5,'a'],[10,5,'b']],[[2,2,'a'],[8,7,'b']],[],2,{shards:[[3,7],[7,2],[12,7]],parSeconds:20}),
  advanced('Phase Relay','One signal, one window, one second chance.','Record cyan. Wait for the pulse gate, then record amber in the far lab. On your last loop, synchronize both echoes and the pulse window.',19,10,[2,5],[16,5],[...vertical(5,10,[5]),...vertical(10,10,[5]),...vertical(14,10,[5])],[[5,5,'a'],[14,5,'b']],[[2,2,'a'],[12,7,'b']],[],2,{pulseGates:[[10,5]],pulse:{period:24,open:8,offset:10},parSeconds:20}),
  advanced('Shattered Memory','Fragments scatter across dangerous timelines.','Hold two cyan plates, then amber. Avoid patrols and collect the two fragments before entering the exit.',17,11,[2,5],[14,5],[...vertical(6,11,[5]),...vertical(11,11,[5]),[8,3],[8,7]],[[6,5,'a'],[11,5,'b']],[[2,2,'a'],[4,8,'a'],[9,2,'b']],[[3,6],[4,6],[13,6]],3,{patrols:[drone([[8,5],[9,5],[10,5],[9,5]],4)],shards:[[4,3],[14,3]],parSeconds:22}),
  advanced('Lost Signal','The security grid anticipates your arrival.','Two helpers hold cyan and amber. Plan your route through the pulse gate and two independent security patrols.',19,12,[2,5],[16,8],[...vertical(5,12,[4]),...vertical(10,12,[7]),...vertical(14,12,[8])],[[5,4,'a'],[14,8,'b']],[[2,2,'a'],[12,3,'b']],[[3,7],[7,5],[9,6],[13,7]],2,{pulseGates:[[10,7]],pulse:{period:22,open:7,offset:3},patrols:[drone([[7,4],[8,4],[9,4],[8,4]],3),drone([[15,9],[16,9],[17,9],[16,9]],4)],shards:[[12,9]],parSeconds:22}),
  advanced('Event Horizon','Four echoes. One collapsing universe.','Synchronize four echoes, collect every fragment, dodge security patrols, and cross the pulse gate. This is the ultimate temporal test.',23,13,[2,5],[20,8],[...vertical(5,13,[5]),...vertical(10,13,[5]),...vertical(15,13,[8]),...vertical(19,13,[8])],[[5,5,'a'],[10,5,'b'],[19,8,'c']],[[2,2,'a'],[3,9,'a'],[8,2,'b'],[17,3,'c']],[[3,5],[7,6],[13,5],[17,7]],4,{pulseGates:[[15,8]],pulse:{period:26,open:9,offset:3},patrols:[drone([[11,7],[12,7],[13,7],[12,7]],4),drone([[20,9],[21,9]],5)],shards:[[4,3],[8,8],[17,10]],parSeconds:26})
];
const temporal=(title,subtitle,hint,rows,maxEchoes=2)=>{
  const grid=rows.map(r=>r.trim()),find=t=>{for(let y=0;y<grid.length;y++){const x=grid[y].indexOf(t);if(x>=0)return {x,y}}};
  return {title,subtitle,hint,grid,width:grid[0].length,height:grid.length,start:find('S'),exit:find('X'),maxEchoes,sector:'fracture'};
};
export const FRACTURE_LEVELS=[
 temporal('Yesterday’s Door','ARCHIVE 01 · The accident was no accident.','Press E or SHIFT ERA to cycle Present → Future → Past. The 1 gate opens only in the Past.',[
 '###########','#....#....#','#....#....#','#.S..1..X.#','#....#....#','#....#....#','###########'],0),
 temporal('Bridge of Cause','ARCHIVE 02 · Restore the reactor before it breaks.','Shift to the past and step on the orange repair console (!). Shift back to present or future and cross the restored bridge (=).',[
 '#############','#.....#.....#','#.!...#.....#','#.S...=..X..#','#.....#.....#','#.....#.....#','#############'],0),
 temporal('Borrowed Tomorrow','ARCHIVE 03 · The future is a locked laboratory.','Hold cyan with an echo. Beyond the gate, cross the Future-only 3 barrier. Shift twice more to enter the Present-only 2 barrier.',[
 '#################','#....#....#...#.#','#.a..#....#...#.#','#.S..A....3...2X#','#....#....#...#.#','#....#....#...#.#','#################'],1),
 temporal('Echo of the Engineer','ARCHIVE 04 · The engineer left a signal.','Record a past echo on the repair console, then let it repair the bridge in the new timeline. Reach cyan behind the bridge and record a second echo.',[
 '#################','#.....#....#....#','#.!...#..a.#....#','#.S...=....A..X.#','#.....#....#....#','#.....#....#....#','#################'],2),
 temporal('Three Ages','ARCHIVE 05 · A message survives three timelines.','Repair the bridge in the past. Cross in present. Record cyan on the other side; then use the future-only barrier and collect the fragment.',[
 '###################','#.....#.....#..#..#','#.!...#..a..#..#.*#','#.S...=.....A..3.X#','#.....#.....#..#..#','#.....#.....#..#..#','###################'],1),
 temporal('The Paradox Engine','ARCHIVE 06 · Restore the facility or preserve the rupture.','Two cyan plates, one amber plate, a repaired bridge and a past-only gate. Recover the final fragment and choose the fate of the archive.',[
 '#####################','#.....##....#...#...#','#.a...##.b..#...#.*.#','#.S...A=....B...1.X.#','#.!a..##....#...#...#','#.....##....#...#...#','#####################'],3)
];
export const SECRET_LEVELS={
 restore:temporal('The Restored Archive','SECRET ARCHIVE · The forgotten operatives return.','A final recovered signal: repair the bridge, record cyan, then shift into the Future to retrieve the lost archive fragment.',[
 '#################','#.....#....#..#.#','#.!...#.a..#.*#.#','#.S...=....A..3X#','#.....#....#..#.#','#.....#....#..#.#','#################'],1),
 preserve:temporal('The Silent Archive','SECRET ARCHIVE · A world that never happened.','Record the amber signal beyond the Past gate. Return to the Present to reach the sealed archive.',[
 '#################','#....#....#.....#','#....#..b.#.....#','#.S..1....B.2.X.#','#....#....#.....#','#....#....#.....#','#################'],1)
};
export const COOP_LEVEL=(()=>{
 const l=temporal('Dual Operatives','CO-OP · Two live chrononauts','Player 1: WASD/arrows. Player 2: IJKL or the second touch pad. Each rewind records both operatives. Hold the two cyan plates with echoes; both players must reach the exit.',[
 '#############','#.a...#.....#','#.....#.....#','#.S...A..X..#','#.....#.....#','#.a...#.....#','#############'],2);
 return {...l,partnerStart:{x:2,y:4},sector:'coop'};
})();
export const LEVELS=[...CLASSIC_LEVELS,...ADVANCED_LEVELS,...FRACTURE_LEVELS];
export function dailyLevel(date=new Date()){
  const key=date.toISOString().slice(0,10);
  const day=Math.floor(Date.parse(key+'T00:00:00Z')/86400000);
  const source=LEVELS[((day%LEVELS.length)+LEVELS.length)%LEVELS.length];
  return {key,level:{...source,title:'Daily: '+source.title,subtitle:'Shared daily chamber • '+key}};
}
