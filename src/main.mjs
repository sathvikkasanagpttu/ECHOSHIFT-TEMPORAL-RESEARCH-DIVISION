import {LEVELS,dailyLevel} from './levels.mjs';
import {createState,step,commit,retry,undoEcho,activeGates,echoPositions,LOOP_MS,TICK_MS,MAX_TICKS,cell,COLORS} from './engine.mjs';
import {pulseOpen,patrolPositions,shardPositions,pointKey,missionRating,achievementList} from './mechanics.mjs';
import {createRenderer} from './render.mjs';
import {TILE_PALETTE,blankChamber,validateChamber,chamberCode,decodeChamber} from './studio.mjs';
import {createAccountClient} from './auth.mjs';
const $=id=>document.getElementById(id);
const render=createRenderer($('board')),replayRender=createRenderer($('replay-board'));
const client=createAccountClient();
const storageKey='echoshift-progress-v2',legacyKey='echoshift-progress-v1',studioKey='echoshift-studio-v2';
const storage={read(k){try{return localStorage.getItem(k)}catch{return null}},write(k,v){try{localStorage.setItem(k,v)}catch{}}};
function cleanRecord(r){
  if(!r||typeof r!=='object')return null;
  const echoes=Number(r.echoes),seconds=Number(r.seconds);
  if(!Number.isInteger(echoes)||echoes<0||echoes>4||!Number.isFinite(seconds)||seconds<0||seconds>30.1)return null;
  return {echoes,seconds,stars:Number.isInteger(r.stars)&&r.stars>=1&&r.stars<=3?r.stars:2};
}
function cleanProgress(p={}){
  const done={},daily={};
  for(const [k,v] of Object.entries(p.completed||{})){const n=Number(k),r=cleanRecord(v);if(Number.isInteger(n)&&n>=0&&n<LEVELS.length&&r)done[n]=r}
  let unlocked=0;while(unlocked<LEVELS.length-1&&done[unlocked])unlocked++;
  for(const [k,v] of Object.entries(p.dailyCompleted||{}).sort(([a],[b])=>b.localeCompare(a)).slice(0,90)){const r=cleanRecord(v);if(/^\d{4}-\d{2}-\d{2}$/.test(k)&&r)daily[k]=r}
  return {unlocked,completed:done,dailyCompleted:daily,customCompleted:p.customCompleted===true,sound:p.sound!==false};
}
function getGuest(){
  try{return cleanProgress(JSON.parse(storage.read(storageKey)||storage.read(legacyKey)||'{}'))}catch{return cleanProgress()}
}
let saved=getGuest(),account=null,accountGeneration=0,saving=Promise.resolve();
function persist(){
  if(!account){storage.write(storageKey,JSON.stringify(saved));return}
  const version=accountGeneration,snapshot=JSON.parse(JSON.stringify(saved));
  saving=saving.catch(()=>{}).then(async()=>{
    if(version!==accountGeneration||!account)return;
    try{await client.save(snapshot)}catch(e){message('Account save failed. '+e.message,true)}
  });
}
let index=0,mode='campaign',dayKey='',customLevel=null,state=createState(LEVELS[0]),running=false,paused=false,modalOpen=false,acc=0,last=performance.now(),lastStep=last,previousGateCount=0,rewindFlash=0,camera='cinematic',lastReplay=null,replayData=null,replayPlaying=false,replayTick=0,replayLast=0,returnToOutcome=false;
const panelIds=['overlay','auth-overlay','profile-overlay','studio-overlay','replay-overlay'];
const directions={up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0}};
const keyMap={w:'up',arrowup:'up',s:'down',arrowdown:'down',a:'left',arrowleft:'left',d:'right',arrowright:'right'};
const held=new Set();let pending=null,audioCtx=null;
function sound(type){
  if(!saved.sound)return;
  try{
    audioCtx??=new (window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});
    const now=audioCtx.currentTime,o=audioCtx.createOscillator(),g=audioCtx.createGain();o.connect(g);g.connect(audioCtx.destination);
    const values={move:[150,95,.045,.022],gate:[380,840,.25,.075],rewind:[780,105,.42,.09],win:[330,990,.58,.1],fracture:[155,42,.3,.08],shard:[660,1050,.19,.065],click:[480,300,.07,.035]};
    const [f1,f2,d,v]=values[type]||values.click;o.type=type==='fracture'?'sawtooth':'sine';o.frequency.setValueAtTime(f1,now);o.frequency.exponentialRampToValueAtTime(f2,now+d);g.gain.setValueAtTime(v,now);g.gain.exponentialRampToValueAtTime(.0001,now+d);o.start(now);o.stop(now+d);
  }catch{}
}
function message(t,warn=false){$('status').textContent=t;$('status').classList.toggle('warn',warn)}
const num=n=>String(n).padStart(2,'0');
const stars=n=>'★'.repeat(n||0)+'☆'.repeat(3-(n||0));
function openPanel(id){panelIds.forEach(p=>$(p).hidden=p!==id);modalOpen=true;held.clear();pending=null;replayPlaying=false;last=performance.now()}
function closePanels(){panelIds.forEach(p=>$(p).hidden=true);modalOpen=false;paused=false;replayPlaying=false;last=performance.now();$('board').focus({preventScroll:true});update()}
function drawLevels(){
  $('levels').replaceChildren();
  LEVELS.forEach((l,i)=>{
    const b=document.createElement('button');b.type='button';b.disabled=i>saved.unlocked;b.className=mode==='campaign'&&i===index?'selected':'';
    b.setAttribute('aria-label','Chamber '+(i+1)+': '+l.title+(b.disabled?' (locked)':''));
    const label=document.createElement('b');label.textContent=num(i+1);b.append(label,document.createTextNode(l.title));
    if(saved.completed[i]){const done=document.createElement('span');done.className='done';done.textContent=stars(saved.completed[i].stars);b.append(done)}
    b.onclick=()=>{if(mode!=='campaign'||index!==i){loadLevel(i);sound('click')}};$('levels').append(b);
  });
  $('campaign-progress').textContent=Object.keys(saved.completed).length+'/'+LEVELS.length+' cleared';
}
function setupLevel(level){
  state=createState(level);running=false;paused=false;acc=0;lastStep=performance.now();previousGateCount=0;held.clear();pending=null;
  $('level-title').textContent=level.title;$('subtitle').textContent=level.subtitle;$('hint').textContent=level.hint;
  $('chamber').textContent=mode==='campaign'?num(index+1):mode==='daily'?'DX':'CS';$('chamber-total').textContent=mode==='campaign'?' / '+LEVELS.length:'';
  $('mode-label').textContent=mode==='campaign'?'CAMPAIGN ACTIVE':mode==='daily'?'DAILY OPERATION':'CUSTOM CHAMBER';
  $('campaign').classList.toggle('nav-active',mode==='campaign');$('daily').classList.toggle('nav-active',mode==='daily');$('studio').classList.toggle('nav-active',mode==='custom');
  $('daily-date').textContent=dailyLevel().key;$('rank').textContent=stars(mode==='campaign'?saved.completed[index]?.stars:mode==='daily'?saved.dailyCompleted[dayKey]?.stars:0);
  message('Move to start recording.');drawLevels();closePanels();update();
}
function loadLevel(i){mode='campaign';index=Math.max(0,Math.min(saved.unlocked,i));setupLevel(LEVELS[index])}
function loadDaily(){mode='daily';const d=dailyLevel();dayKey=d.key;setupLevel(d.level)}
function loadCustom(level){mode='custom';customLevel=level;setupLevel(level)}
function resetAll(){sound('click');if(mode==='campaign')loadLevel(index);else if(mode==='daily')loadDaily();else loadCustom(customLevel)}
function resetRun(newState,text){
  state=newState;running=false;paused=false;acc=0;previousGateCount=0;lastStep=performance.now();pending=null;held.clear();message(text);closePanels();update();
}
function rewind(){
  const next=commit(state);
  if(!next){message(state.echoes.length>=state.level.maxEchoes?'Echo limit reached. Retry or erase an echo to change your plan.':'Move or wait before recording your first echo.',true);return}
  sound('rewind');rewindFlash=performance.now()+650;
  resetRun(next,'Echo '+next.echoes.length+' recorded. It will replay when you move.');
}
function retryRun(){sound('click');resetRun(retry(state),'Loop reset. Existing echoes are safe.')}
function erase(){if(!state.echoes.length)return;sound('rewind');resetRun(undoEcho(state),'Last echo erased. Record a new plan.')}
function direction(key){if(!modalOpen&&!paused&&state.outcome==='playing'){held.delete(key);held.add(key);pending=key;running=true;message('Recording your movement. Rewind to save this timeline.')}}
function showModal(kicker,title,body,actions){
  openPanel('overlay');$('modal-kicker').textContent=kicker;$('modal-title').textContent=title;$('modal-body').textContent=body;$('modal-actions').replaceChildren();
  actions.forEach(([label,fn])=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;$('modal-actions').append(b)});
  $('modal-actions').firstElementChild?.focus({preventScroll:true});
}
function help(){
  showModal('FIELD MANUAL','Your past is your party.','Move with WASD, arrow keys or touch. Each loop lasts 30 seconds. Stand on a colored plate and press R to save your exact movement. Your echo repeats it and holds its final position.\n\nAll matching plates must be held for a gate to open. Blue pulse gates cycle with time; red drones and fractures end the loop. Collect all gold fragments in your final run before reaching the green exit.\n\nDaily challenges rotate at midnight UTC. Chamber Studio lets you create and import puzzles. Replay Lab shows recorded timelines. T retries, Z erases, Space pauses.',[['PLAY',closePanels]])
}
function togglePause(){
  if(modalOpen){if(paused)closePanels();return}
  if(state.outcome!=='playing')return;
  paused=true;update();showModal('SIMULATION SUSPENDED','Time is frozen.','Take a breath. Your current loop and all echoes are preserved.',[['RESUME',closePanels],['RETRY LOOP',retryRun]]);
}
function improve(record,old){return !old||record.stars>old.stars||(record.stars===old.stars&&(record.echoes<old.echoes||(record.echoes===old.echoes&&record.seconds<old.seconds)))}
function outcome(award=true){
  if(state.outcome==='won'){
    const result={echoes:state.echoes.length,seconds:Math.round(Math.min(30,state.tick*TICK_MS/1000)*10)/10,stars:missionRating(state.level,state.echoes.length,state.tick)};
    if(award){
      sound('win');lastReplay=structuredClone(state);
      if(mode==='campaign'){if(improve(result,saved.completed[index]))saved.completed[index]=result;saved.unlocked=Math.max(saved.unlocked,Math.min(index+1,LEVELS.length-1))}
      else if(mode==='daily'){if(improve(result,saved.dailyCompleted[dayKey]))saved.dailyCompleted[dayKey]=result}
      else saved.customCompleted=true;
      persist();drawLevels();$('rank').textContent=stars(result.stars);
    }
    const final=mode==='campaign'&&index===LEVELS.length-1;
    const actions=[];
    if(mode==='campaign')actions.push([final?'CAMPAIGN HOME':'NEXT CHAMBER',()=>loadLevel(final?0:index+1)]);
    else actions.push(['CAMPAIGN',()=>loadLevel(index)]);
    actions.push(['REPLAY CHAMBER',resetAll],['REVIEW TIMELINE',()=>showReplay(true)]);
    showModal(final?'CAMPAIGN COMPLETE':mode==='daily'?'DAILY CHALLENGE CLEARED':mode==='custom'?'CUSTOM TEST CLEARED':'CHAMBER CLEARED',final?'Timeline restored.':'Synchronization achieved.',stars(result.stars)+'\nEchoes used: '+result.echoes+' · Final loop: '+result.seconds+' seconds.\n'+(final?'All fourteen chambers mastered.':mode==='campaign'?'The next chamber is unlocked.':'Mission result saved.'),actions);
  }else if(state.outcome==='fracture'){
    sound('fracture');showModal('TEMPORAL FRACTURE','Timeline collapsed.','A fracture tile or moving drone intercepted your current self. Retry safely; earlier recordings survive.',[['RETRY LOOP',retryRun],['RESET CHAMBER',resetAll]]);
  }else if(state.outcome==='timeout'){
    const actions=state.echoes.length<state.level.maxEchoes?[['RECORD ECHO',rewind],['RETRY LOOP',retryRun]]:[['RETRY LOOP',retryRun],['ERASE LAST ECHO',erase]];
    showModal('LOOP EXPIRED','Thirty seconds are over.','Save this timeline or retry. Existing echoes are preserved.',actions)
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
  $('sound').textContent=saved.sound?'SOUND ON':'SOUND OFF';$('profile').textContent=account?account.username.toUpperCase():'GUEST';
  const shards=shardPositions(state.level).length;$('fragment-hud').hidden=!shards;$('fragment-hud').textContent='◆ '+state.shards.length+'/'+shards+' FRAGMENTS';
  const hasPulse=state.level.grid.some(r=>r.includes('P'));$('pulse-hud').hidden=!hasPulse;$('pulse-hud').textContent='PULSE '+(pulseOpen(state.level,state.tick)?'OPEN':'CLOSED');$('pulse-hud').classList.toggle('alert',!pulseOpen(state.level,state.tick));
  const drones=patrolPositions(state.level,state.tick).length;$('drone-hud').hidden=!drones;$('drone-hud').textContent='⚠ '+drones+' PATROL'+(drones===1?'':'S');
  const tracks=$('echoTracks');if(tracks.children.length!==state.echoes.length){tracks.replaceChildren(...state.echoes.map(()=>{const el=document.createElement('div');el.className='echo-track';el.append(document.createElement('i'),document.createElement('em'));return el}))}
  state.echoes.forEach((path,i)=>{const track=tracks.children[i];track.firstChild.style.width=100*Math.min(1,(path.length-1)/MAX_TICKS)+'%';track.lastChild.style.left=100*Math.min(1,state.tick/MAX_TICKS)+'%'});
}
function tick(){
  const k=pending||[...held].at(-1);pending=null;const before=state.moves,shards=state.shards.length;step(state,directions[k]||{x:0,y:0});
  if(state.moves!==before)sound('move');
  if(state.shards.length>shards){sound('shard');message('Energy fragment recovered. Keep going.')}
  const gates=activeGates(state.level,[state.player,...echoPositions(state)]);if(gates.size>previousGateCount){sound('gate');message('Gate signal active. Make your move!')}previousGateCount=gates.size;
  if(state.blockedExit)message('Exit locked. Collect every energy fragment in this loop.',true);
  else if(COLORS[cell(state.level,state.player.x,state.player.y)])message('Pressure plate held. Press R to record this position.');
  update();if(state.outcome!=='playing'){running=false;outcome()}
}
function frame(t){
  const dt=Math.min(300,t-last);last=t;
  if(running&&!paused&&!modalOpen&&state.outcome==='playing'){acc+=dt;while(acc>=TICK_MS&&state.outcome==='playing'&&!modalOpen){acc-=TICK_MS;tick();lastStep=t}}
  else acc=0;
  render(state,t,running?Math.min(1,(t-lastStep)/TICK_MS):1,camera);
  $('board').style.filter=rewindFlash>t?'brightness('+ (1+(rewindFlash-t)/800)+') saturate(1.6)':'';
  if(!$('replay-overlay').hidden&&replayData){
    if(replayPlaying&&t-replayLast>=TICK_MS){replayLast=t;replayTick=Math.min(Number($('replay-slider').max),replayTick+1);$('replay-slider').value=String(replayTick);if(replayTick>=Number($('replay-slider').max)){replayPlaying=false;$('replay-play').textContent='PLAY'}}
    drawReplay(t);
  }
  requestAnimationFrame(frame);
}
// Account and profile pages.
let authMode='login';
function authPage(which='login'){
  authMode=which;openPanel('auth-overlay');$('auth-title').textContent=which==='login'?'Welcome back':'Create an operative profile';$('auth-subtitle').textContent=which==='login'?'Sign in to synchronize your campaign progress.':'Create a local account and save your achievements.';
  $('login-tab').classList.toggle('selected',which==='login');$('register-tab').classList.toggle('selected',which==='register');$('auth-password').autocomplete=which==='login'?'current-password':'new-password';$('auth-submit').textContent=which==='login'?'SIGN IN':'CREATE ACCOUNT';$('auth-error').textContent=client.supported===false?'Accounts require the local Node server. Continue as a guest for offline play.':'';$('auth-password').value='';$('auth-user').focus();
}
async function applyAccount(data){
  account=data.user;accountGeneration++;saved=cleanProgress(data.progress);$('auth-password').value='';loadLevel(Math.min(index,saved.unlocked));message('Signed in as '+account.username+'. Your campaign saves to this account.');
}
$('auth-form').addEventListener('submit',async e=>{
  e.preventDefault();const submit=$('auth-submit');submit.disabled=true;$('auth-error').textContent='Connecting…';
  try{const data=await (authMode==='login'?client.signIn($('auth-user').value,$('auth-password').value):client.register($('auth-user').value,$('auth-password').value));await applyAccount(data)}
  catch(err){$('auth-error').textContent=err.message;$('auth-password').value=''}finally{submit.disabled=false}
});
$('login-tab').onclick=()=>authPage('login');$('register-tab').onclick=()=>authPage('register');$('guest').onclick=()=>{storage.write('echoshift-guest-mode','1');closePanels()};
function profile(){
  openPanel('profile-overlay');$('profile-title').textContent=account?account.username+' • operative':'Guest operative';
  $('profile-summary').replaceChildren();
  const stats=[[Object.keys(saved.completed).length+'/'+LEVELS.length,'Chambers cleared'],[Object.values(saved.completed).reduce((a,r)=>a+r.stars,0),'Mission stars'],[Object.keys(saved.dailyCompleted).length,'Daily challenges']];
  for(const [value,label] of stats){const card=document.createElement('div');card.className='stat-card';const b=document.createElement('strong');b.textContent=value;const t=document.createElement('span');t.textContent=label;card.append(b,t);$('profile-summary').append(card)}
  $('achievements').replaceChildren();achievementList(saved.completed,saved.dailyCompleted,saved.customCompleted).forEach(a=>{const card=document.createElement('div');card.className='achievement-card'+(a.earned?' earned':'');const b=document.createElement('strong');b.textContent=(a.earned?'◆ ':'◇ ')+a.name;const p=document.createElement('p');p.textContent=a.description;const s=document.createElement('span');s.textContent=a.earned?'UNLOCKED':'LOCKED';card.append(b,p,s);$('achievements').append(card)});
  $('profile-actions').replaceChildren();const b=document.createElement('button');b.className='launch';b.textContent=account?'SIGN OUT':'SIGN IN / CREATE ACCOUNT';b.onclick=async()=>{
    if(!account){authPage('login');return}
    b.disabled=true;try{await saving;await client.logout();account=null;accountGeneration++;saved=getGuest();loadLevel(Math.min(index,saved.unlocked));message('Signed out. Guest progress restored.')}catch(e){b.disabled=false;message(e.message,true)}
  };$('profile-actions').append(b);
}
$('profile').onclick=profile;$('profile-close').onclick=closePanels;
// Chamber Studio.
let draft=blankChamber(),tool='.';
try{const raw=storage.read(studioKey);if(raw){const l=validateChamber(JSON.parse(raw));draft={...l,grid:[...l.grid]}}}catch{}
const tileColors={'.':'#213743','#':'#415969',S:'#45d4e8',X:'#68e4a0',a:'#1c7486',A:'#278ba4',b:'#a77d32',B:'#ca9434',c:'#67499b',C:'#956ee0',P:'#2266ba','~':'#ae4554','*':'#cba43f'};
function studioNote(text,warn=false){$('studio-status').textContent=text;$('studio-status').style.color=warn?'#ff9a97':'#8de5c6'}
function syncStudioFields(){$('studio-name').value=draft.title;$('studio-width').value=draft.grid[0].length;$('studio-height').value=draft.grid.length;$('studio-echoes').value=String(draft.maxEchoes)}
function draftCurrent(){return {...draft,title:$('studio-name').value,maxEchoes:Number($('studio-echoes').value)}}
function drawStudio(){
  $('palette').replaceChildren();
  for(const [tile,label] of Object.entries(TILE_PALETTE)){const b=document.createElement('button');b.className=tool===tile?'selected':'';const icon=document.createElement('b');icon.textContent=tile;icon.style.color=tileColors[tile];b.append(icon,document.createTextNode(label));b.onclick=()=>{tool=tile;drawStudio()};$('palette').append(b)}
  const container=$('studio-grid');container.className='studio-grid';container.style.gridTemplateColumns='repeat('+draft.grid[0].length+', 33px)';container.replaceChildren();
  draft.grid.forEach((row,y)=>[...row].forEach((tile,x)=>{
    const b=document.createElement('button');b.textContent=tile;b.style.background=tileColors[tile];b.style.color=['a','b','c','A','B','C','.','#','P','~'].includes(tile)?'#f2fbff':'#07151c';b.disabled=x===0||y===0||x===row.length-1||y===draft.grid.length-1;b.setAttribute('aria-label',TILE_PALETTE[tile]+' at row '+(y+1)+' column '+(x+1));
    b.onclick=()=>{const grid=draft.grid.map(r=>[...r]);if(['S','X'].includes(tool))grid.forEach(r=>r.forEach((v,i)=>{if(v===tool)r[i]='.'}));grid[y][x]=tool;draft={...draftCurrent(),grid:grid.map(r=>r.join('')),patrols:[]};drawStudio()};container.append(b)
  }));
}
function openStudio(){openPanel('studio-overlay');syncStudioFields();drawStudio();studioNote('Choose a tile, paint the grid, then generate a share code or test the chamber.')}
$('studio').onclick=openStudio;$('studio-close').onclick=closePanels;
$('studio-new').onclick=()=>{const w=Number($('studio-width').value),h=Number($('studio-height').value);if(!Number.isInteger(w)||!Number.isInteger(h)||w<8||w>24||h<6||h>16){studioNote('Use 8–24 columns and 6–16 rows.',true);return}draft=blankChamber(w,h);syncStudioFields();drawStudio();studioNote('Fresh chamber ready.')};
$('studio-current').onclick=()=>{draft={...state.level,grid:[...state.level.grid],title:state.level.title};syncStudioFields();drawStudio();studioNote('Current chamber loaded. Editing tiles clears imported drone paths.')};
$('studio-export').onclick=()=>{try{draft=draftCurrent();$('chamber-code').value=chamberCode(draft);storage.write(studioKey,JSON.stringify(draft));studioNote('Share code generated. Anyone with EchoShift II can import it.')}catch(e){studioNote(e.message,true)}};
$('studio-import').onclick=()=>{try{draft=decodeChamber($('chamber-code').value);syncStudioFields();drawStudio();storage.write(studioKey,JSON.stringify(draft));studioNote('Chamber imported. Test it before sharing.')}catch(e){studioNote(e.message,true)}};
$('studio-copy').onclick=async()=>{try{if(!$('chamber-code').value)$('studio-export').click();const code=$('chamber-code').value;if(!code)return;await navigator.clipboard.writeText(code);studioNote('Chamber code copied.')}catch{$('chamber-code').select();studioNote('Select and copy the code manually.')}};
$('studio-play').onclick=()=>{try{draft=draftCurrent();const l=validateChamber(draft);storage.write(studioKey,JSON.stringify(draft));loadCustom(l)}catch(e){studioNote(e.message,true)}};
// Replay Lab — a separate canvas, never modifies the live game.
function showReplay(back=false){
  returnToOutcome=back;
  const current=state.recording.length>1||state.echoes.length?state:lastReplay;
  if(!current){showModal('REPLAY LAB','Nothing recorded yet.','Move, rewind or complete a chamber to inspect a timeline.',[['BACK',closePanels]]);return}
  replayData=structuredClone(current);replayTick=0;
  const max=Math.max(replayData.recording.length-1,...replayData.echoes.map(p=>p.length-1),1);
  $('replay-slider').max=String(max);$('replay-slider').value='0';$('replay-play').textContent='PLAY';$('replay-label').textContent=replayData.level.title+' · '+replayData.echoes.length+' recorded echoes';openPanel('replay-overlay');
}
function drawReplay(t){
  const path=replayData.recording,player=path[Math.min(replayTick,path.length-1)],partial=path.slice(0,Math.min(path.length,replayTick+1));
  const shards=[...new Set(partial.filter(p=>cell(replayData.level,p.x,p.y)==='*').map(pointKey))];
  replayRender({...replayData,player,recording:partial.length?partial:[player],tick:replayTick,shards},t,1,camera);
  $('replay-time').textContent=(replayTick*TICK_MS/1000).toFixed(1)+'s';$('replay-info').textContent='Player: ('+player.x+', '+player.y+') · '+replayData.echoes.length+' echoes · '+shards.length+' fragments';
}
function closeReplay(){replayPlaying=false;replayData=null;if(returnToOutcome&&state.outcome==='won'){returnToOutcome=false;outcome(false)}else closePanels()}
$('replay').onclick=()=>showReplay(false);$('replay-close').onclick=closeReplay;$('replay-slider').oninput=()=>{replayTick=Number($('replay-slider').value);replayPlaying=false;$('replay-play').textContent='PLAY'};
$('replay-play').onclick=()=>{if(!replayPlaying&&replayTick>=Number($('replay-slider').max)){replayTick=0;$('replay-slider').value='0'}replayPlaying=!replayPlaying;replayLast=performance.now();$('replay-play').textContent=replayPlaying?'PAUSE':'PLAY'};
window.addEventListener('keydown',e=>{
  const key=e.key.toLowerCase(),tag=e.target?.tagName;
  if(['INPUT','TEXTAREA','SELECT'].includes(tag)){if(key==='escape'&&modalOpen){if(!$('replay-overlay').hidden)closeReplay();else closePanels()}return}
  if(keyMap[key]&&!modalOpen){e.preventDefault();if(!e.repeat)direction(keyMap[key]);return}
  if(tag==='BUTTON'&&key===' ')return;if(e.repeat)return;
  if(key==='escape'&&modalOpen){e.preventDefault();if(!$('replay-overlay').hidden)closeReplay();else if(!$('overlay').hidden&&state.outcome!=='playing')return;else closePanels();return}
  if(modalOpen)return;if(['r','t','z',' ','escape'].includes(key))e.preventDefault();
  if(key==='r')rewind();else if(key==='t')retryRun();else if(key==='z')erase();else if(key===' '||key==='escape')togglePause();
});
window.addEventListener('keyup',e=>{const k=keyMap[e.key.toLowerCase()];if(k)held.delete(k)});
window.addEventListener('blur',()=>{held.clear();pending=null});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&running&&!modalOpen&&!paused)togglePause()});
document.querySelectorAll('[data-key]').forEach(b=>{
  const k=b.dataset.key;b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);b.classList.add('active');direction(k)});
  const stop=()=>{held.delete(k);b.classList.remove('active')};b.addEventListener('pointerup',stop);b.addEventListener('pointercancel',stop);b.addEventListener('lostpointercapture',stop);b.addEventListener('click',e=>{if(e.detail===0){direction(k);held.delete(k)}});
});
$('rewind').onclick=rewind;$('retry').onclick=retryRun;$('undo').onclick=erase;$('reset').onclick=resetAll;$('pause').onclick=togglePause;$('help').onclick=help;
$('sound').onclick=()=>{saved.sound=!saved.sound;persist();update();sound('click')};
$('campaign').onclick=()=>loadLevel(index);$('daily').onclick=loadDaily;$('camera').onclick=()=>{camera=camera==='cinematic'?'tactical':'cinematic';$('camera').lastElementChild.textContent=camera==='cinematic'?'Lab view':'Tactical map'};
loadLevel(0);requestAnimationFrame(frame);
(async()=>{
  try{const data=await client.session();if(data.user){await applyAccount(data)}else if(!storage.read('echoshift-guest-mode'))authPage('login')}catch{/* The standalone game and static hosts intentionally support guest mode. */}
  try{const code=new URL(location.href).searchParams.get('chamber');if(code){draft=decodeChamber(code);openStudio();$('chamber-code').value=code;studioNote('Shared chamber loaded. Test it now.')}}catch(e){message('Invalid shared chamber code.',true)}
})();
