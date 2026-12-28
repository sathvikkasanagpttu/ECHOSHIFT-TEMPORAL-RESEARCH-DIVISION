import {COLORS,activeGates,echoPositions,plates,equal,cell,tileAccessible,ERAS} from './engine.mjs';
import {pulseOpen,patrolPositions,shardPositions,pointKey} from './mechanics.mjs';

// Deterministic gameplay coordinates are projected into a cinematic 2.5D scene.
// Image-based characters use a four-frame walking atlas with sub-tick interpolation.
const rgba=(hex,a)=>{const n=parseInt(hex.slice(1),16);return 'rgba('+((n>>16)&255)+','+((n>>8)&255)+','+(n&255)+','+a+')'};
const ghostColors=['#b1a1ff','#ec9fff','#8afbe0','#fbb88f'];
export function createRenderer(canvas){
  const ctx=canvas.getContext('2d');
  const sprite=new Image();sprite.src=new URL('../assets/chrononaut-walk.webp',import.meta.url).href;
  const fallback=new Image();fallback.src=new URL('../assets/chrononaut.png',import.meta.url).href;
  let w=0,h=0,scale=1,origin={x:0,y:0},skew=.32,tilt=.65,lift=.72,view='cinematic',depth=1,centerX=0,centerY=0;
  const perspective=(y,z=0)=>view==='perspective'?depth/(depth+centerY-y-z*.3):1;
  const project=(x,y,z=0)=>{
    if(view==='perspective'){const d=perspective(y,z);return {x:w/2+(x-centerX)*scale*d,y:h/2+((y-centerY)*tilt-lift*z)*scale*d}}
    return {x:origin.x+(x+skew*y)*scale,y:origin.y+(tilt*y-lift*z)*scale};
  };
  const poly=(pts,fill,stroke,width=1)=>{ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}};
  const quad=(x,y,z,s=1)=>[project(x,y,z),project(x+s,y,z),project(x+s,y+s,z),project(x,y+s,z)];
  function cube(x,y,z,size,height,top,front,side,stroke){
    const a=project(x,y,z),b=project(x+size,y,z),c=project(x+size,y+size,z),d=project(x,y+size,z);
    const A=project(x,y,z+height),B=project(x+size,y,z+height),C=project(x+size,y+size,z+height),D=project(x,y+size,z+height);
    poly([d,c,C,D],front,stroke);poly([a,d,D,A],side,stroke);poly([b,c,C,B],side,stroke);poly([A,B,C,D],top,stroke);
  }
  function line(a,b,color,width=1){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
  function ellipse(x,y,z,r,color){const p=project(x,y,z);ctx.beginPath();ctx.ellipse(p.x,p.y,scale*r*perspective(y,z),scale*r*tilt*.88*perspective(y,z),0,0,2*Math.PI);ctx.fillStyle=color;ctx.fill()}
  function ring(x,y,z,r,color,width=1){const p=project(x,y,z);ctx.beginPath();ctx.ellipse(p.x,p.y,scale*r*perspective(y,z),scale*r*tilt*.88*perspective(y,z),0,0,2*Math.PI);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}
  function label(text,x,y,z,color,size=10){const p=project(x,y,z);ctx.font='800 '+size+'px system-ui';ctx.textAlign='center';ctx.fillStyle=color;ctx.shadowColor='#000';ctx.shadowBlur=4;ctx.fillText(text,p.x,p.y);ctx.shadowBlur=0}
  function actor(p,color,ghost,index,t,walking=false,alpha=1,name='YOU'){
    const x=p.x+.5,y=p.y+.5,bob=walking?Math.sin(alpha*Math.PI*2)*.04:Math.sin(t*.003+index)*.025;
    ellipse(x,y,.025,.37,'#0008');ellipse(x,y,.04,.31,rgba(color,.12));ring(x,y,.06,.31,rgba(color,.74),1.4);
    if(ghost){ring(x,y,.09,.36+Math.sin(t*.007+index)*.05,rgba(color,.48));}
    ctx.save();ctx.shadowColor=color;ctx.shadowBlur=ghost?15:13;
    if(view==='tactical'){
      ellipse(x,y,.12,.26,rgba(color,ghost?.55:.9));label(ghost?'E'+(index+1):name,x,y+.05,.2,'#05131c',Math.max(8,scale*.22));
    }else if(sprite.complete&&sprite.naturalWidth){
      const pos=project(x,y,.035+bob),height=scale*1.26*perspective(y),width=height*.75,sw=sprite.naturalWidth/4;
      const frame=walking?Math.min(3,Math.floor(alpha*4)):1;
      ctx.globalAlpha=ghost?.68:1;if(ghost)ctx.filter='hue-rotate('+(70+index*70)+'deg) saturate(1.6) brightness(1.45)';
      ctx.drawImage(sprite,frame*sw,0,sw,sprite.naturalHeight,pos.x-width/2,pos.y-height,width,height);
      ctx.filter='none';ctx.globalAlpha=1;
    }else if(fallback.complete&&fallback.naturalWidth){
      const pos=project(x,y,.035+bob),height=scale*1.12*perspective(y),width=height*fallback.naturalWidth/fallback.naturalHeight;
      ctx.globalAlpha=ghost?.7:1;ctx.drawImage(fallback,pos.x-width/2,pos.y-height,width,height);ctx.globalAlpha=1;
    }else{
      cube(x-.18,y-.18,.12+bob,.36,.52,rgba(color,ghost?.7:1),rgba(color,.6),rgba(color,.3),color);
      cube(x-.145,y-.145,.65+bob,.29,.25,'#e2f5ff',rgba(color,.85),rgba(color,.5),color);
    }
    ctx.restore();if(view!=='tactical')label(ghost?'E'+(index+1):name,x,y,1.78+bob,ghost?color:'#d8feff',Math.max(10,Math.min(15,scale*.29)));
  }
  function droneActor(p,t,i){
    const x=p.x+.5,y=p.y+.5,pulse=Math.sin(t*.007+i),z=.42+.06*pulse;
    ellipse(x,y,.03,.31,'#0009');ring(x,y,.06,.38,'#ff626a9d',2);
    ctx.save();ctx.shadowColor='#ff525b';ctx.shadowBlur=18;cube(x-.23,y-.23,z,.46,.22,'#ff8690','#952c3e','#551b2a','#ff6774');
    const center=project(x+.04,y+.29,z+.1);ctx.fillStyle='#fff4f4';ctx.beginPath();ctx.arc(center.x,center.y,Math.max(1,scale*.055),0,Math.PI*2);ctx.fill();
    ctx.restore();label('PATROL',x,y,.96,'#ffb5b8',Math.max(8,scale*.18));
  }
  function crystal(x,y,t){
    const z=.20+.05*Math.sin(t*.004+x),a=t*.002+x,dx=Math.cos(a)*.13,dy=Math.sin(a)*.13;
    const top=project(x+.5,y+.5,z+.38),bottom=project(x+.5,y+.5,z);
    ctx.save();ctx.shadowColor='#ffe09d';ctx.shadowBlur=18;
    poly([top,project(x+.5+dx,y+.5+dy,z+.15),bottom,project(x+.5-dx,y+.5-dy,z+.15)],'#ffd776','#fff2bb',1.3);
    poly([top,project(x+.5-dy,y+.5+dx,z+.16),bottom,project(x+.5+dy,y+.5-dx,z+.16)],'#c09439','#ffe5a3',.7);
    ctx.restore();ring(x+.5,y+.5,.02,.29,'#ffda7766',1.2);
  }
  return function render(state,time=performance.now(),alpha=1,camera='cinematic'){
    const rect=canvas.getBoundingClientRect(),dpr=Math.min(devicePixelRatio||1,2);
    w=Math.max(1,rect.width);h=Math.max(1,rect.height);if(w<2||h<2)return;
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    view=camera;skew=view==='tactical'?0:.29;tilt=view==='tactical'?1:.70;lift=view==='tactical'?.14:.78;
    const l=state.level;centerX=l.width/2;centerY=l.height/2;depth=l.height*1.6+5;scale=Math.max(7,Math.min((w-30)/(l.width+skew*l.height),(h-55)/(tilt*l.height+1.4),78));
    if(view==='perspective')scale*=.78;
    origin={x:(w-scale*(l.width+skew*l.height))/2,y:(h-scale*tilt*l.height)/2+scale*.26};
    const ghosts=echoPositions(state),previous=echoPositions(state,Math.max(0,state.tick-1));
    const prevPlayer=state.recording[Math.max(0,state.recording.length-2)]||state.player;
    const blend=(a,b)=>({x:a.x+(b.x-a.x)*alpha,y:a.y+(b.y-a.y)*alpha});
    const drawGhosts=ghosts.map((g,i)=>blend(previous[i],g)),drawPlayer=blend(prevPlayer,state.player);
    const actors=[state.player,...ghosts,...(state.partner?[state.partner]:[])],gates=activeGates(l,actors),ps=plates(l),shards=shardPositions(l),exitReady=(state.shards||[]).length===shards.length;
    // Ambient motes and floating laboratory plinth.
    for(let i=0;i<42;i++){const x=(i*149.7+time*.004)%w,y=(i*71.5+time*.006)%h;ctx.fillStyle=i%6===0?'#b4e8f6a8':'#4a9eb34d';ctx.fillRect(x,y,i%6===0?2:1,1.4)}
    const plinth=[project(0,0,-.28),project(l.width,0,-.28),project(l.width,l.height,-.28),project(0,l.height,-.28)];
    const rim=[project(0,0,0),project(l.width,0,0),project(l.width,l.height,0),project(0,l.height,0)];
    poly([rim[3],rim[2],plinth[2],plinth[3]],'#0b2633','#3f8a9e',1.5);poly([rim[1],rim[2],plinth[2],plinth[1]],'#0a202e','#234b61');poly(rim,'#142b3a','#7ab4c3',1.1);
    for(let y=0;y<l.height;y++)for(let x=0;x<l.width;x++){
      const tile=cell(l,x,y),floor=(state.player.era==='past'?((x+y)%2?'#392c21':'#493827'):state.player.era==='future'?((x+y)%2?'#26223e':'#332d4c'):((x+y)%2?'#142a36':'#1e3542'));
      const floorColor=tile==='#'?'#1b2b37':tile==='~'?'#552b37':floor;
      poly(quad(x,y,0),floorColor,'#345461',.65);
      if(scale>=20&&tile!=='#'){
        // Beveled metal panel and fine embedded circuitry.
        poly(quad(x+.045,y+.045,.012,.91),null,'#7197a02c',.6);
        line(project(x+.07,y+.1,.013),project(x+.92,y+.1,.013),'#a0cad02d',.7);
        if((x*7+y*11)%8===0){line(project(x+.17,y+.83,.02),project(x+.83,y+.83,.02),'#47b3cd57',1.1);ellipse(x+.12,y+.83,.022,.022,'#69d8ed')}
      }
      if('123!='.includes(tile)){
        const color=tile==='!'?'#ffb96c':tile==='='?'#8df5c0':['#ffb96c','#55e4ff','#cba1ff'][Number(tile)-1];
        const accessible=tileAccessible(l,{x,y},state.player.era||'present',state.repaired,gates,state.tick);
        ctx.save();ctx.shadowColor=color;ctx.shadowBlur=accessible?13:3;
        poly(quad(x+.09,y+.09,.04,.82),rgba(color,accessible?.25:.06),color,1.8);
        ring(x+.5,y+.5,.07,.30+Math.sin(time*.005)*.04,color,1.6);
        ctx.restore();label(tile==='!'?'REPAIR':tile==='='?(accessible?'BRIDGE':'BROKEN'):ERAS[Number(tile)-1].toUpperCase(),x+.5,y+.55,.25,color,Math.max(8,scale*.17));
      }
      if(tile==='~'){
        const q=x+.13,r=y+.13;ctx.save();ctx.shadowColor='#ff595f';ctx.shadowBlur=5;
        line(project(q,r,.02),project(x+.87,y+.87,.02),'#ff8d91',1.8);line(project(x+.87,r,.02),project(q,y+.87,.02),'#ff8d91',1.8);ctx.restore();
      }
      if(tile==='S'){ring(x+.5,y+.5,.05,.34,'#6bafc2',1.5);label('S',x+.5,y+.5,.04,'#b6e7f4',Math.max(8,scale*.22))}
      if(tile==='X'){
        const col=exitReady?'#94ffbc':'#e5b96d';ctx.save();ctx.shadowColor=col;ctx.shadowBlur=16;ellipse(x+.5,y+.5,.03,.39,rgba(col,.26));ring(x+.5,y+.5,.05,.35+Math.sin(time*.005)*.06,col,2);ring(x+.5,y+.5,.07,.21,rgba(col,.8),1.5);ctx.restore();label(exitReady?'EXIT':'LOCKED',x+.5,y+.55,.37,col,Math.max(8,scale*.21));
      }
      if(COLORS[tile]){
        const color=COLORS[tile],on=actors.some(p=>equal(p,{x,y}));
        ctx.save();if(on){ctx.shadowColor=color;ctx.shadowBlur=12}
        poly(quad(x+.12,y+.12,.04,.76),rgba(color,on?.65:.16),color,1.4);
        ring(x+.5,y+.5,.055,.18,on?color:rgba(color,.45),1.8);ctx.restore();label(tile.toUpperCase(),x+.5,y+.55,.1,'#e8fbff',Math.max(8,scale*.21));
      }
      const isGate=COLORS[tile.toLowerCase()]&&tile===tile.toUpperCase(),opened=isGate?gates.has(tile.toLowerCase()):tile==='P'?pulseOpen(l,state.tick):false;
      if((isGate||tile==='P')&&opened){const col=tile==='P'?'#7ea5ff':COLORS[tile.toLowerCase()];poly(quad(x+.07,y+.07,.03,.86),rgba(col,.18),rgba(col,.8),1.4);line(project(x+.08,y+.1,.06),project(x+.87,y+.1,.06),col,1.4)}
      if(tile==='*'&&!(state.shards||[]).includes(pointKey({x,y})))crystal(x,y,time);
    }
    // Hologram traces and security route markers.
    state.echoes.forEach((path,index)=>{
      let prev=null;const color=rgba(ghostColors[index%4],.38);
      for(let i=0;i<=Math.min(state.tick,path.length-1);i+=2){const p=path[i],q=project(p.x+.5,p.y+.5,.065);if(prev)line(prev,q,color,Math.max(1,scale*.055));prev=q}
    });
    for(const patrol of l.patrols||[]){for(let i=1;i<patrol.path.length;i++){const a=patrol.path[i-1],b=patrol.path[i];line(project(a.x+.5,a.y+.5,.025),project(b.x+.5,b.y+.5,.025),'#ff777a45',Math.max(1,scale*.035))}}
    const entities=[];
    for(let y=0;y<l.height;y++)for(let x=0;x<l.width;x++){
      const tile=cell(l,x,y);if(tile==='#'){
        const border=x===0||y===0||x===l.width-1||y===l.height-1;
        entities.push({y,x,draw:()=>{const height=border?.20:.65;cube(x+.05,y+.05,0,.90,height,'#4b6675','#243943','#344e5d','#5c7d8b');poly(quad(x+.13,y+.13,height+.015,.74),null,'#9bb4bc42',.65);if(!border){line(project(x+.13,y+.91,.30),project(x+.86,y+.91,.30),'#59a1b15d',1)}}});
      }else if('123='.includes(tile)&&!tileAccessible(l,{x,y},state.player.era||'present',state.repaired,gates,state.tick)){
        entities.push({y,x,draw:()=>{const c=tile==='='?'#fa987c':['#ffb96c','#55e4ff','#cba1ff'][Number(tile)-1];ctx.save();ctx.shadowColor=c;ctx.shadowBlur=12;
          cube(x+.10,y+.10,0,.8,.7,rgba(c,.26),rgba(c,.13),rgba(c,.21),c);
          for(let i=1;i<4;i++)line(project(x+.12,y+.86,i*.17),project(x+.87,y+.86,i*.17),rgba(c,.8),1.2);ctx.restore()}});
      }else if((COLORS[tile.toLowerCase()]&&tile===tile.toUpperCase()&&!gates.has(tile.toLowerCase()))||(tile==='P'&&!pulseOpen(l,state.tick))){
        const c=tile==='P'?'#7eabff':COLORS[tile.toLowerCase()];entities.push({y,x,draw:()=>{ctx.save();ctx.shadowColor=c;ctx.shadowBlur=15;cube(x+.13,y+.10,0,.74,.95,rgba(c,.5),rgba(c,.32),rgba(c,.2),rgba(c,.95));for(let i=1;i<4;i++)line(project(x+.15,y+.85,i*.22),project(x+.86,y+.85,i*.22),rgba(c,.62+Math.sin(time*.008+i)*.2),1.1);ctx.restore();label(tile==='P'?'PULSE':tile,x+.5,y+.5,1.15,c,Math.max(8,scale*.20))}})
      }
    }
    drawGhosts.forEach((p,i)=>entities.push({x:p.x,y:p.y,draw:()=>actor(p,ghostColors[i%4],true,i,time,alpha<1&&!equal(previous[i],ghosts[i]),alpha)}));
    const drones=patrolPositions(l,state.tick),priorDrones=patrolPositions(l,Math.max(0,state.tick-1));
    drones.forEach((p,i)=>{const q=blend(priorDrones[i],p);entities.push({x:q.x,y:q.y,draw:()=>droneActor(q,time,i)})});
    if(state.partner){const old=state.partnerRecording?.at(-2)||state.partner,p=blend(old,state.partner);entities.push({x:p.x,y:p.y,draw:()=>actor(p,'#ffd37b',false,1,time,alpha<1&&!equal(old,state.partner),alpha,'P2')})}
    entities.push({x:drawPlayer.x,y:drawPlayer.y,draw:()=>actor(drawPlayer,'#64eaff',false,0,time,alpha<1&&!equal(prevPlayer,state.player),alpha)});
    entities.sort((a,b)=>a.y-b.y||a.x-b.x).forEach(e=>e.draw());
    ctx.fillStyle='#b6d1dc';ctx.font='700 10px system-ui';ctx.textAlign='left';ctx.fillText(view==='tactical'?'TACTICAL MAP':view==='perspective'?'PERSPECTIVE 3D VIEW':'CINEMATIC LAB VIEW',13,20);
    ctx.textAlign='right';ctx.fillStyle=gates.size?'#8df5c0':'#b7ced8';ctx.fillText(gates.size+' / '+new Set(ps.map(p=>p.id)).size+' SIGNALS LIVE',w-13,20);
  };
}
