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
export const LEVELS=[
  make('First Contact','You are your own teammate.','Stand on the cyan plate, then press R to create an echo. On the next loop, walk through the gate while your echo holds the plate.',11,8,[2,4],[8,4],vertical(5,8,[4]),[[5,4,'a']],[[2,2,'a']],[],1),
  make('Double Take','Two signals. One door.','Record one echo on each cyan plate. The gate opens only while both plates are occupied. Your third self can reach the exit.',12,9,[2,4],[9,4],vertical(6,9,[4]),[[6,4,'a']],[[2,2,'a'],[4,6,'a']],[],2),
  make('Relay Station','A chain reaction across two chambers.','Hold cyan first. In another loop, cross that gate and record an echo on the amber plate. The next loop can pass both gates.',15,9,[2,4],[12,4],[...vertical(5,9,[4]),...vertical(10,9,[4])],[[5,4,'a'],[10,4,'b']],[[2,2,'a'],[8,6,'b']],[],2),
  make('Fault Lines','The floor remembers every mistake.','Avoid the red fracture tiles. Hold cyan and amber simultaneously to cross a winding route. You may rewind early to preserve a safe recording.',15,11,[2,5],[12,5],[...vertical(5,11,[3]),...vertical(10,11,[7]),[7,2],[7,3],[8,3],[8,8]],[[5,3,'a'],[10,7,'b']],[[3,8,'a'],[7,6,'b']],[[2,6],[3,6],[4,6],[7,4],[9,5],[11,6],[12,6]],2),
  make('Split Decision','A signal is not enough.','Cyan needs two echoes; amber requires a third in the middle chamber. Keep the recordings in the order you created them.',16,10,[2,5],[13,5],[...vertical(6,10,[5]),...vertical(11,10,[5])],[[6,5,'a'],[11,5,'b']],[[2,2,'a'],[4,7,'a'],[9,2,'b']],[[4,4],[4,5],[4,6],[8,6],[9,6]],3),
  make('Crossed Wires','Time is a network.','The upper and lower corridors use independent gates. Make echoes on cyan and amber, then reach the violet plate beyond them before recording the final helper.',15,13,[2,2],[12,10],[...vertical(5,13,[3]),...horizontal(7,15,[8]),...vertical(10,13,[10,5])],[[5,3,'a'],[8,7,'b'],[10,10,'c']],[[2,5,'a'],[8,3,'b'],[7,10,'c']],[[3,3],[7,4],[8,4],[9,4],[11,8],[12,8],[13,8]],3),
  make('The Last Second','Four echoes. One final escape.','Four recordings will open three barriers. Cyan needs two separate plates; amber and violet each need a helper. All four past selves must cooperate.',19,11,[2,5],[16,5],[...vertical(5,11,[5]),...vertical(10,11,[5]),...vertical(14,11,[5])],[[5,5,'a'],[10,5,'b'],[14,5,'c']],[[2,2,'a'],[3,8,'a'],[8,2,'b'],[12,8,'c']],[[3,4],[3,5],[3,6],[7,6],[8,6],[12,3],[13,3],[16,6]],4)
];
