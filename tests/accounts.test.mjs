import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createAccountService,normalizeProgress} from '../backend/accounts.mjs';
async function boot(dir){
 const handler=await createAccountService({directory:dir});
 const server=createServer((req,res)=>handler(req,res,new URL(req.url,'http://localhost').pathname));
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
 const send=(path,method='GET',data,cookie='',origin)=>fetch(base+'/api/'+path,{method,headers:{...(method==='GET'?{}:{'Content-Type':'application/json'}),...(cookie?{Cookie:cookie}:{}),...(origin?{Origin:origin}:{})},body:method==='GET'?undefined:JSON.stringify(data||{})});
 return {send,close:()=>new Promise(r=>server.close(r))};
}
const getCookie=r=>r.headers.get('set-cookie').split(';')[0];
test('registration, session, saved progress, logout, login and durable account store',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'echoshift-auth-'));let app;
 try{
  app=await boot(dir);const emailFree={username:'Chrononaut',password:'strong-passphrase-123'};
  assert.equal((await app.send('progress','PUT',{})).status,401);
  assert.equal((await app.send('register','POST',{username:'short',password:'abc'})).status,400);
  const r=await app.send('register','POST',emailFree);assert.equal(r.status,200);
  const cookie=getCookie(r),headers=r.headers.get('set-cookie');assert.match(headers,/HttpOnly/);assert.match(headers,/SameSite=Strict/);assert.equal((await r.json()).user.username,'Chrononaut');
  assert.equal((await app.send('register','POST',emailFree)).status,409);
  assert.equal((await app.send('login','POST',{...emailFree,password:'wrong-password'})).status,401);
  const s=await app.send('session','GET',undefined,cookie);assert.equal((await s.json()).user.username,'Chrononaut');
  const p={completed:{0:{echoes:1,seconds:4.2,stars:3}},dailyCompleted:{'2026-12-28':{echoes:1,seconds:3,stars:3}},customCompleted:true,sound:false};
  assert.equal((await app.send('progress','PUT',p,cookie)).status,200);
  assert.equal((await app.send('progress','PUT',{},cookie,'https://evil.test')).status,403);
  const data=JSON.parse(await readFile(join(dir,'accounts.json'),'utf8'));assert.ok(data.chrononaut.hash);assert.ok(data.chrononaut.salt);assert.ok(!JSON.stringify(data).includes(emailFree.password));
  assert.equal((await app.send('logout','POST',{},cookie)).status,200);assert.equal((await (await app.send('session','GET',undefined,cookie)).json()).user,null);
  await app.close();app=await boot(dir);const login=await app.send('login','POST',emailFree);assert.equal(login.status,200);const actual=await login.json();assert.equal(actual.progress.unlocked,1);assert.equal(actual.progress.completed[0].stars,3);assert.equal(actual.progress.customCompleted,true);
 }finally{if(app)await app.close();await rm(dir,{recursive:true,force:true})}
});
test('progress normalization derives unlocks and rejects invalid records',()=>{
 const p=normalizeProgress({unlocked:13,completed:{0:{echoes:1,seconds:3,stars:3},2:{echoes:9,seconds:1,stars:3},99:{echoes:1,seconds:1,stars:3}},dailyCompleted:{'not-a-date':{echoes:1,seconds:1,stars:3}}});
 assert.equal(p.unlocked,1);assert.deepEqual(Object.keys(p.completed),['0']);assert.deepEqual(p.dailyCompleted,{});
});
test('workshop requires sign-in and a valid clear; scores verified and saved across restarts',async()=>{
 const {blankChamber,chamberCode,decodeChamber}=await import('../src/studio.mjs');
 const {createState,step,replayProof}=await import('../src/engine.mjs');
 const dir=await mkdtemp(join(tmpdir(),'echoshift-workshop-'));let app;
 try{
  app=await boot(dir);
  const user={username:'Builder',password:'workshop-password'};
  const cookie=getCookie(await app.send('register','POST',user));
  const code=chamberCode(blankChamber()),level=decodeChamber(code),s=createState(level);
  while(s.outcome==='playing')step(s,{x:1,y:0});
  const proof=replayProof(s);
  assert.equal((await app.send('workshop','POST',{code,proof})).status,401);
  assert.equal((await app.send('workshop','POST',{code,proof:[]},cookie)).status,400);
  const published=await app.send('workshop','POST',{code,proof},cookie);assert.equal(published.status,200);const {id}=await published.json();
  assert.equal((await app.send('workshop/score','POST',{id,proof:[]},cookie)).status,400);
  assert.equal((await app.send('workshop/score','POST',{id,proof},cookie)).status,200);
  let items=(await (await app.send('workshop')).json()).items;assert.equal(items.length,1);assert.equal(items[0].scores[0].ticks,s.tick);assert.equal(items[0].owner,undefined);
  await app.close();app=await boot(dir);items=(await (await app.send('workshop')).json()).items;assert.equal(items[0].scores[0].name,'Builder');
 }finally{if(app)await app.close();await rm(dir,{recursive:true,force:true})}
});
test('v2 progress migrates to the extended campaign and ending survives normalization',()=>{
 const completed=Object.fromEntries(Array.from({length:14},(_,i)=>[i,{echoes:1,stars:3,seconds:4}]));
 assert.equal(normalizeProgress({completed}).unlocked,14);
 assert.equal(normalizeProgress({completed:{...completed,14:{echoes:0,stars:3,seconds:2}},ending:'restore'}).ending,'restore');
});
