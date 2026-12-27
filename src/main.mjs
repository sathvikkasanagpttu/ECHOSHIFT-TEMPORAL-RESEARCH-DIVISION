import {LEVELS} from './levels.mjs';
import {createState,step,commit,retry,undoEcho,activeGates,echoPositions,LOOP_MS,TICK_MS,MAX_TICKS,cell,COLORS} from './engine.mjs';
import {createRenderer} from './render.mjs';
const $=id=>document.getElementById(id);
const render=createRenderer($('board'));
const storageKey='echoshift-progress-v1';
let saved={unlocked:0,completed:{},sound:true};
try{const p=JSON.parse(localStorage.getItem(storageKey)||'{}');saved={...saved,...p};saved.unlocked=Math.max(0,Math.min(LEVELS.length-1,Number(saved.unlocked)||0));}catch{}
function persist(){try{localStorage.setItem(storageKey,JSON.stringify(saved))}catch{}}
let index=0,state=createState(LEVELS[0]),running=false,paused=false,modalOpen=false,acc=0,last=performance.now(),lastStep=last,previousGateCount=0,waitingHint='',rewindFlash=0;
const directions={up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0}};
const keyMap={w:'up',arrowup:'up',s:'down',arrowdown:'down',a:'left',arrowleft:'left',d:'right',arrowright:'right'};
const held=new Set();let pending=null,audioCtx=null;
function sound(type){
  if(!saved.sound)return;
  try{
    audioCtx??=new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});
    const now=audioCtx.currentTime,o=audioCtx.createOscillator(),g=audioCtx.createGain();o.connect(g);g.connect(audioCtx.destination);
    const values={move:[145,95,.045,.025],gate:[350,780,.24,.07],rewind:[750,110,.38,.09],win:[330,880,.55,.1],fracture:[140,40,.3,.07],click:[480,300,.07,.04]};
    const [f1,f2,d,v]=values[type]||values.click;o.type=type==='fracture'?'sawtooth':'sine';o.frequency.setValueAtTime(f1,now);o.frequency.exponentialRampToValueAtTime(f2,now+d);g.gain.setValueAtTime(v,now);g.gain.exponentialRampToValueAtTime(.0001,now+d);o.start(now);o.stop(now+d);
  }catch{}
}
function message(t,warn=false){$('status').textContent=t;$('status').classList.toggle('warn',warn);waitingHint=t}
const num=n=>String(n).padStart(2,'0');
function drawLevels(){
  $('levels').replaceChildren();
  LEVELS.forEach((l,i)=>{
    const b=document.createElement('button');b.type='button';b.disabled=i>saved.unlocked;b.className=i===index?'selected':'';
    b.setAttribute('aria-label','Chamber '+(i+1)+': '+l.title+(b.disabled?' (locked)':''));
    const label=document.createElement('b');label.textContent=num(i+1);b.append(label,document.createTextNode(l.title));
    if(saved.completed[i]){const done=document.createElement('span');done.className='done';done.textContent='✓';b.append(done)}
    b.onclick=()=>{if(index!==i){loadLevel(i);sound('click')}};$('levels').append(b);
  })
}
function loadLevel(i){
  index=i;state=createState(LEVELS[i]);running=false;paused=false;acc=0;lastStep=performance.now();previousGateCount=0;held.clear();pending=null;
  $('level-title').textContent=state.level.title;$('subtitle').textContent=state.level.subtitle;$('hint').textContent=state.level.hint;$('chamber').textContent=num(i+1);
  message('Move to start recording.');drawLevels();update();closeModal();
}
function resetRun(newState,text){
  state=newState;running=false;paused=false;acc=0;previousGateCount=0;lastStep=performance.now();pending=null;held.clear();message(text);update();closeModal();$('board').focus({preventScroll:true})
}
function rewind(){
  const next=commit(state);
  if(!next){message(state.echoes.length>=state.level.maxEchoes?'Echo limit reached. Retry or erase an echo to change your plan.':'Move or wait before recording your first echo.',true);return}
  sound('rewind');rewindFlash=performance.now()+600;
  resetRun(next,'Echo '+next.echoes.length+' recorded. It will replay when you move.');
}
function retryRun(){sound('click');resetRun(retry(state),'Loop reset. Your existing echoes are safe.')}
function erase(){if(!state.echoes.length)return;sound('rewind');resetRun(undoEcho(state),'Last echo erased. Record a new plan.')}
function resetAll(){sound('click');loadLevel(index)}
function direction(key){if(!modalOpen&&!paused&&state.outcome==='playing'){held.delete(key);held.add(key);pending=key;running=true;message('Recording your movement. Rewind to save this timeline.');}}
function showModal(kicker,title,body,actions){
  modalOpen=true;held.clear();pending=null;$('modal-kicker').textContent=kicker;$('modal-title').textContent=title;$('modal-body').textContent=body;$('modal-actions').replaceChildren();
  actions.forEach(([label,fn])=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;$('modal-actions').append(b)});
  $('overlay').hidden=false;$('modal-actions').firstElementChild?.focus({preventScroll:true})
}
function closeModal(){modalOpen=false;$('overlay').hidden=true;last=performance.now();$('board').focus({preventScroll:true})}
function help(){
  showModal('FIELD MANUAL','Your past is your party.','You have thirty seconds per loop. Move with WASD, arrow keys or touch. Stand on a colored pressure plate, then use Rewind & Record (R) to save your exact movement. Your echo will repeat it during the next loop and stay at its final position.\n\nTo open each colored gate, all its matching plates must be held at the same time. Walk through to the green exit. A red tile fractures the current loop, but your previous echoes survive.\n\nUse T to retry, Z to erase an echo, or Space to pause.',[['PLAY',closeModal]])
}
function togglePause(){
  if(modalOpen){if(paused)closeModal();else return;paused=false;update();return}
  paused=true;update();
  showModal('SIMULATION SUSPENDED','Time is frozen.','Take a breath. Your current loop and all echoes are preserved.',[['RESUME',()=>{paused=false;closeModal();update()}],['RETRY LOOP',retryRun]]);
}
function outcome(){
  if(state.outcome==='won'){
    sound('win');const best=saved.completed[index];const result={echoes:state.echoes.length,seconds:Math.round(state.tick*TICK_MS/100)/10};
    if(!best||result.echoes<best.echoes||(result.echoes===best.echoes&&result.seconds<best.seconds))saved.completed[index]=result;
    saved.unlocked=Math.max(saved.unlocked,Math.min(index+1,LEVELS.length-1));persist();drawLevels();
    const final=index===LEVELS.length-1;
    showModal(final?'CAMPAIGN COMPLETE':'CHAMBER CLEARED',final?'Timeline restored.':'Synchronization achieved.', 'Echoes used: '+result.echoes+' · Final loop: '+result.seconds+' seconds.\n'+(final?'You have mastered all seven chambers. Replay for a better result.':'The next chamber is unlocked.'),[[final?'PLAY AGAIN':'NEXT CHAMBER',()=>loadLevel(final?0:index+1)],['REPLAY CHAMBER',resetAll]]);
  }else if(state.outcome==='fracture'){
    sound('fracture');showModal('TEMPORAL FRACTURE','Timeline collapsed.','You stepped on a fracture tile. Retry this loop safely. Existing echoes remain intact.',[['RETRY LOOP',retryRun],['RESET CHAMBER',resetAll]]);
  }else if(state.outcome==='timeout'){
    const actions=state.echoes.length<state.level.maxEchoes?[['RECORD ECHO',rewind],['RETRY LOOP',retryRun]]:[['RETRY LOOP',retryRun],['ERASE LAST ECHO',erase]];
    showModal('LOOP EXPIRED','Thirty seconds are over.','Save this timeline as an echo or retry. Existing echoes are preserved.',actions)
  }
}
function update(){
  const elapsed=Math.min(LOOP_MS,state.tick*TICK_MS),remaining=Math.max(0,(LOOP_MS-elapsed)/1000);
  $('clock').innerHTML=remaining.toFixed(1)+'<span>s</span>';$('clock').style.color=remaining<=5?'#ff9a98':'';
  $('loop').textContent=num(state.echoes.length+1);$('progress').style.width=100*elapsed/LOOP_MS+'%';
  $('echoCount').textContent=state.echoes.length+' / '+state.level.maxEchoes+' ECHOES';
  const phase=state.outcome!=='playing'?state.outcome.toUpperCase():paused?'PAUSED':running?'RECORDING':'READY';
  $('phase').textContent=phase;$('phase').classList.toggle('danger',remaining<=5||state.outcome==='fracture');
  $('rewind').disabled=state.echoes.length>=state.level.maxEchoes||state.recording.length<2||state.outcome==='won'||state.outcome==='fracture';
  $('undo').disabled=!state.echoes.length;
  $('sound').textContent=saved.sound?'SOUND ON':'SOUND OFF';
  const tracks=$('echoTracks');if(tracks.children.length!==state.echoes.length){tracks.replaceChildren(...state.echoes.map(()=>{const el=document.createElement('div');el.className='echo-track';el.append(document.createElement('i'),document.createElement('em'));return el}))}
  state.echoes.forEach((path,i)=>{const track=tracks.children[i];track.firstChild.style.width=100*Math.min(1,(path.length-1)/MAX_TICKS)+'%';track.lastChild.style.left=100*Math.min(1,state.tick/MAX_TICKS)+'%'});
}
function tick(){
  const k=pending||[...held].at(-1);pending=null;const before=state.moves;step(state,directions[k]||{x:0,y:0});
  if(state.moves!==before)sound('move');
  const gates=activeGates(state.level,[state.player,...echoPositions(state)]);if(gates.size>previousGateCount){sound('gate');message('Gate signal active. Make your move!')};previousGateCount=gates.size;
  if(COLORS[cell(state.level,state.player.x,state.player.y)])message('Pressure plate held. Press R to record this position.');
  update();if(state.outcome!=='playing'){running=false;outcome()}
}
function frame(t){
  const dt=Math.min(300,t-last);last=t;
  if(running&&!paused&&!modalOpen&&state.outcome==='playing'){
    acc+=dt;while(acc>=TICK_MS&&state.outcome==='playing'&&!modalOpen){acc-=TICK_MS;tick();lastStep=t}
  }else acc=0;
  render(state,t,running?Math.min(1,(t-lastStep)/TICK_MS):1);
  $('board').style.filter=rewindFlash>t?'brightness('+ (1+(rewindFlash-t)/850)+') saturate(1.5)':'';
  requestAnimationFrame(frame)
}
window.addEventListener('keydown',e=>{
  const key=e.key.toLowerCase();if(keyMap[key]){e.preventDefault();if(!e.repeat)direction(keyMap[key]);return}
  if(e.target?.tagName==='BUTTON'&&key===' ')return;
  if(e.repeat)return;if(['r','t','z',' ','escape'].includes(key))e.preventDefault();
  if(key==='r'&&!modalOpen)rewind();else if(key==='t'&&!modalOpen)retryRun();else if(key==='z'&&!modalOpen)erase();else if(key===' '||key==='escape'){if(paused||!modalOpen)togglePause()}
});
window.addEventListener('keyup',e=>{const k=keyMap[e.key.toLowerCase()];if(k)held.delete(k)});
window.addEventListener('blur',()=>{held.clear();pending=null});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&running&&!modalOpen&&!paused)togglePause()});
document.querySelectorAll('[data-key]').forEach(b=>{
  const k=b.dataset.key;
  b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('active');direction(k)});
  const stop=()=>{held.delete(k);b.classList.remove('active')};b.addEventListener('pointerup',stop);b.addEventListener('pointercancel',stop);b.addEventListener('lostpointercapture',stop);
  b.addEventListener('click',e=>{if(e.detail===0){direction(k);held.delete(k)}});
});
$('rewind').onclick=rewind;$('retry').onclick=retryRun;$('undo').onclick=erase;$('reset').onclick=resetAll;$('pause').onclick=togglePause;$('help').onclick=help;
$('sound').onclick=()=>{saved.sound=!saved.sound;persist();update();sound('click')};
loadLevel(0);requestAnimationFrame(frame);
