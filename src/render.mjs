import {COLORS,activeGates,echoPositions,plates,equal,cell} from './engine.mjs';

// A dependency-free orthographic 3D renderer: project world coordinates and
// painter-sort solid geometry. Every tile, gate and actor shares one world.
const rgba=(hex,a)=>{const n=parseInt(hex.slice(1),16);return 'rgba('+((n>>16)&255)+','+((n>>8)&255)+','+(n&255)+','+a+')'};
const ghostColors=['#b1a1ff','#ec9fff','#8afbe0','#fbb88f'];
export function createRenderer(canvas){
  const ctx=canvas.getContext('2d');
  const sprite=new Image();sprite.src=new URL('../assets/chrononaut.png',import.meta.url).href;
  let w=0,h=0,scale=1,origin={x:0,y:0};
  const project=(x,y,z=0)=>({x:origin.x+(x+.32*y)*scale,y:origin.y+(.66*y-.72*z)*scale});
  const poly=(pts,fill,stroke,width=1)=>{ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}};
  const quad=(x,y,z,s=1)=>[project(x,y,z),project(x+s,y,z),project(x+s,y+s,z),project(x,y+s,z)];
  function cube(x,y,z,size,height,top,front,side,stroke){
    const a=project(x,y,z),b=project(x+size,y,z),c=project(x+size,y+size,z),d=project(x,y+size,z);
    const A=project(x,y,z+height),B=project(x+size,y,z+height),C=project(x+size,y+size,z+height),D=project(x,y+size,z+height);
    poly([d,c,C,D],front,stroke);poly([a,d,D,A],side,stroke);poly([b,c,C,B],side,stroke);poly([A,B,C,D],top,stroke);
  }
  function line(a,b,color,width=1){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
  function ellipse(x,y,z,r,color){const p=project(x,y,z);ctx.beginPath();ctx.ellipse(p.x,p.y,scale*r,scale*r*.56,0,0,2*Math.PI);ctx.fillStyle=color;ctx.fill();}
  function label(text,x,y,z,color,size=10){const p=project(x,y,z);ctx.font='700 '+size+'px system-ui';ctx.textAlign='center';ctx.fillStyle=color;ctx.fillText(text,p.x,p.y)}
  function actor(p,color,ghost,index,t){
    const x=p.x+.5,y=p.y+.5,bob=Math.sin(t*.004+index)*.035;
    ellipse(x,y,.04,.33,rgba(color,.14));ellipse(x,y,.05,.22,rgba(color,.35));
    ctx.save();ctx.shadowColor=color;ctx.shadowBlur=ghost?10:16;
    if(sprite.complete&&sprite.naturalWidth){
      const p=project(x,y,.04+bob),height=scale*1.05,width=height*sprite.naturalWidth/sprite.naturalHeight;
      ctx.globalAlpha=ghost?.75:1;
      if(ghost)ctx.filter='hue-rotate('+(70+index*80)+'deg) saturate(1.5) brightness(1.22)';
      ctx.drawImage(sprite,p.x-width/2,p.y-height,width,height);
      ctx.filter='none';ctx.globalAlpha=1;
    }else{
      cube(x-.18,y-.18,.12+bob,.36,.49,rgba(color,ghost?.72:1),rgba(color,ghost?.46:.82),rgba(color,.38),rgba(color,.8));
      cube(x-.145,y-.145,.64+bob,.29,.24,ghost?rgba(color,.8):'#e6feff',rgba(color,.85),rgba(color,.5),rgba(color,.8));
    }
    ctx.restore();const tag=ghost?'E'+(index+1):'YOU';label(tag,x,y,1.48+bob,ghost?color:'#c6fbff',Math.max(9,Math.min(13,scale*.28)));
  }
  return function render(state,time=performance.now(),alpha=1){
    const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
    w=Math.max(1,rect.width);h=Math.max(1,rect.height);
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const l=state.level;scale=Math.max(8,Math.min((w-50)/(l.width+.32*l.height),(h-70)/(.66*l.height+1.2),58));
    origin={x:(w-scale*(l.width+.32*l.height))/2,y:(h-scale*.66*l.height)/2+scale*.33};
    const ghosts=echoPositions(state);const previous=echoPositions(state,Math.max(0,state.tick-1));const blend=(a,b)=>({x:a.x+(b.x-a.x)*alpha,y:a.y+(b.y-a.y)*alpha});const drawGhosts=ghosts.map((g,i)=>blend(previous[i],g));const drawPlayer=blend(state.recording[Math.max(0,state.recording.length-2)]||state.player,state.player);const gates=activeGates(l,[state.player,...ghosts]);const ps=plates(l);
    // Subtle motion and grid behind the floating lab.
    for(let i=0;i<28;i++){let x=(i*137.7+time*.006)%w,y=(i*83.5+31)%h;ctx.fillStyle=i%5===0?'#69b8c966':'#427b902b';ctx.fillRect(x,y,1.4,1.4)}
    const a=project(0,0,-.12),b=project(l.width,0,-.12),c=project(l.width,l.height,-.12),d=project(0,l.height,-.12);
    poly([a,b,c,d],'#07121a','#243d4c');
    for(let y=0;y<l.height;y++)for(let x=0;x<l.width;x++){
      const tile=cell(l,x,y),floor=(x+y)%2?'#142734':'#192e3b';
      poly(quad(x,y,0),tile==='#'?'#152530':tile==='~'?'#542932':floor,'#29434f',.75);
      if(tile==='~'){const q=x+.12,r=y+.12;line(project(q,r,.015),project(x+.85,y+.85,.015),'#ff858b',2);line(project(x+.85,r,.015),project(q,y+.85,.015),'#ff858b',2)}
      if(tile==='S'){ellipse(x+.5,y+.5,.02,.31,'#3a6c7c');label('S',x+.5,y+.5,.03,'#a8dfec',10)}
      if(tile==='X'){
        const p=project(x+.5,y+.5,.02);ctx.save();ctx.shadowColor='#88ffb7';ctx.shadowBlur=14;ellipse(x+.5,y+.5,.02,.38+Math.sin(time*.005)*.065,'#408b67');ellipse(x+.5,y+.5,.025,.25,'#a3ffbf');ctx.restore();label('EXIT',x+.5,y+.55,.36,'#d2ffe0',Math.max(9,scale*.24));
      }
      if(COLORS[tile]){
        const color=COLORS[tile],on=[state.player,...ghosts].some(p=>equal(p,{x,y}));
        poly(quad(x+.12,y+.12,.04,.76),rgba(color,on?.66:.15),color,1.4);
        ellipse(x+.5,y+.5,.055,.16,on?color:rgba(color,.5));label(tile.toUpperCase(),x+.5,y+.52,.1,'#e8fbff',Math.max(8,scale*.22));
      }
      if(COLORS[tile.toLowerCase()]&&tile===tile.toUpperCase()&&gates.has(tile.toLowerCase())){
        poly(quad(x+.08,y+.08,.03,.84),rgba(COLORS[tile.toLowerCase()],.15),rgba(COLORS[tile.toLowerCase()],.65));
      }
    }
    // Trails make the temporal mechanic legible.
    state.echoes.forEach((path,index)=>{
      let prev=null;const color=rgba(ghostColors[index%4],.33);
      for(let i=0;i<=Math.min(state.tick,path.length-1);i+=2){const p=path[i];const q=project(p.x+.5,p.y+.5,.065);if(prev)line(prev,q,color,Math.max(1,scale*.04));prev=q}
    });
    const entities=[];
    for(let y=0;y<l.height;y++)for(let x=0;x<l.width;x++){
      const tile=cell(l,x,y);if(tile==='#'){
        const border=x===0||y===0||x===l.width-1||y===l.height-1;
        entities.push({y,x,draw:()=>cube(x+.04,y+.04,0,.92,border?.19:.59,'#395362','#263946','#304653','#4a6571')});
      }else if(COLORS[tile.toLowerCase()]&&tile===tile.toUpperCase()&&!gates.has(tile.toLowerCase())){
        const c=COLORS[tile.toLowerCase()];entities.push({y,x,draw:()=>{ctx.save();ctx.shadowColor=c;ctx.shadowBlur=10;cube(x+.1,y+.14,0,.8,.93,rgba(c,.56),rgba(c,.31),rgba(c,.2),rgba(c,.84));ctx.restore();label(tile,x+.5,y+.5,1.06,c,12)}})
      }
    }
    drawGhosts.forEach((p,i)=>entities.push({x:p.x,y:p.y,draw:()=>actor(p,ghostColors[i%4],true,i,time)}));
    entities.push({x:drawPlayer.x,y:drawPlayer.y,draw:()=>actor(drawPlayer,'#5ce9ff',false,0,time)});
    entities.sort((a,b)=>a.y-b.y||a.x-b.x).forEach(e=>e.draw());
    ctx.fillStyle='#8ba8b9';ctx.font='600 10px system-ui';ctx.textAlign='left';ctx.fillText('ORTHOGRAPHIC LAB VIEW',14,20);
    ctx.textAlign='right';ctx.fillStyle=gates.size?'#8df5c0':'#91adbd';ctx.fillText(gates.size+' / '+new Set(ps.map(p=>p.id)).size+' SIGNALS LIVE',w-14,20);
  };
}
