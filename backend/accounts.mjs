import {randomBytes,scrypt,timingSafeEqual,createHash} from 'node:crypto';
import {promisify} from 'node:util';
import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {decodeChamber,chamberCode} from '../src/studio.mjs';
import {verifyProof} from '../src/engine.mjs';
import {LEVELS} from '../src/levels.mjs';
const derive=promisify(scrypt);
const SESSION_TTL=7*86400*1000;
const COOKIE='echo_session';
const digest=x=>createHash('sha256').update(x).digest('hex');
const emptyProgress=()=>({unlocked:0,completed:{},dailyCompleted:{},customCompleted:false,ending:null,sound:true});
const safeInt=(x,lo,hi)=>Number.isInteger(x)&&x>=lo&&x<=hi;
export function normalizeProgress(input){
  const out=emptyProgress();
  if(!input||typeof input!=='object'||Array.isArray(input))return out;
  const record=r=>r&&typeof r==='object'&&safeInt(r.echoes,0,4)&&typeof r.seconds==='number'&&Number.isFinite(r.seconds)&&r.seconds>=0&&r.seconds<=30.1&&safeInt(r.stars,1,3)?{echoes:r.echoes,seconds:r.seconds,stars:r.stars}:null;
  for(const [k,v] of Object.entries(input.completed||{})){
    if(!/^\d{1,2}$/.test(k)||Number(k)>=LEVELS.length)continue;const r=record(v);if(r)out.completed[k]=r;
  }
  // Unlocks are derived from contiguous completions, not an arbitrary client field.
  let u=0;while(u<LEVELS.length-1&&out.completed[u])u++;out.unlocked=u;
  for(const [k,v] of Object.entries(input.dailyCompleted||{}).sort(([a],[b])=>b.localeCompare(a)).slice(0,90)){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(k))continue;const r=record(v);if(r)out.dailyCompleted[k]=r;
  }
  out.customCompleted=input.customCompleted===true;out.ending=['restore','preserve'].includes(input.ending)?input.ending:null;out.sound=input.sound!==false;return out;
}
function json(res,status,data,headers={}){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers});res.end(JSON.stringify(data));
}
async function body(req){
  if(!String(req.headers['content-type']||'').startsWith('application/json'))throw Object.assign(new Error('Use application/json'),{status:415});
  const chunks=[];let bytes=0;
  for await(const chunk of req){bytes+=chunk.length;if(bytes>32768)throw Object.assign(new Error('Request too large'),{status:413});chunks.push(chunk)}
  try{return JSON.parse(Buffer.concat(chunks).toString('utf8')||'{}')}catch{throw Object.assign(new Error('Invalid JSON'),{status:400})}
}
function getCookie(req){
  const v=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='));return v?.split('=')[1]||'';
}
function usernameValue(x){return typeof x==='string'&&/^[a-zA-Z0-9_.-]{3,24}$/.test(x.trim())?x.trim():null}
function passwordValue(x){return typeof x==='string'&&x.length>=10&&x.length<=128?x:null}
function sameOrigin(req,allowedOrigin){
  if(req.headers['sec-fetch-site']==='cross-site')return false;
  const o=req.headers.origin;if(!o)return true;try{return allowedOrigin?o===allowedOrigin:new URL(o).host===req.headers.host}catch{return false}
}
export async function createAccountService({directory,secureCookies=false,allowedOrigin=null}){
  await mkdir(directory,{recursive:true,mode:0o700});
  const filename=join(directory,'accounts.json');
  let accounts={};
  try{const raw=JSON.parse(await readFile(filename,'utf8'));if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid account store');accounts=raw}catch(e){if(e.code!=='ENOENT')throw e}
  let writes=Promise.resolve();
  async function update(fn){
    const operation=writes.then(async()=>{
      const snapshot=JSON.parse(JSON.stringify(accounts));
      const result=await fn(snapshot);
      const temporary=filename+'.tmp-'+randomBytes(5).toString('hex');
      await writeFile(temporary,JSON.stringify(snapshot,null,2),{mode:0o600});
      await rename(temporary,filename);accounts=snapshot;return result;
    });
    writes=operation.catch(()=>{});return operation;
  }
  const sessions=new Map(),limits=new Map();
  function session(req){
    const token=getCookie(req);if(!/^[a-f0-9]{64}$/.test(token))return null;
    const key=digest(token),s=sessions.get(key);
    if(!s||s.expires<Date.now()){sessions.delete(key);return null}return {key,...s};
  }
  function cookie(token,age){return COOKIE+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+age+(secureCookies?'; Secure':'')}
  function login(res,username){
    const now=Date.now();for(const [k,v] of sessions)if(v.expires<=now)sessions.delete(k);
    const token=randomBytes(32).toString('hex');sessions.set(digest(token),{username,expires:now+SESSION_TTL});
    const a=accounts[username];json(res,200,{user:{username:a.display},progress:normalizeProgress(a.progress)},{'Set-Cookie':cookie(token,SESSION_TTL/1000)});
  }
  function allow(req){
    const now=Date.now(),id=req.socket.remoteAddress||'local';
    for(const [k,v] of limits)if(v.until<=now)limits.delete(k);
    const old=limits.get(id)||{count:0,until:now+60000};if(old.count>=10)return false;old.count++;limits.set(id,old);return true;
  }
  return async function handle(req,res,path){
    try{
      if(!sameOrigin(req,allowedOrigin)){json(res,403,{error:'Cross-origin request denied.'});return}
      const s=session(req);
      if(path==='/api/workshop'&&req.method==='GET'){
        const items=Object.values(accounts.$workshop||{}).map(({id,title,code,author,created,scores})=>({id,title,code,author,created,scores:Object.values(scores||{}).sort((a,b)=>a.echoes-b.echoes||a.ticks-b.ticks).slice(0,10)})).sort((a,b)=>b.created.localeCompare(a.created));
        json(res,200,{items});return;
      }
      if(path==='/api/workshop'&&req.method==='POST'){
        if(!s||!accounts[s.username]){json(res,401,{error:'Sign in to publish a chamber.'});return}
        const data=await body(req);let code,level;
        try{level=decodeChamber(data.code);code=chamberCode(level);verifyProof(level,data.proof)}catch(e){json(res,400,{error:'Publish requires a verified clear: '+e.message});return}
        const id=digest(code).slice(0,20);
        const item=await update(next=>{
          const workshop=next.$workshop??={};
          if(workshop[id])return workshop[id];
          if(Object.keys(workshop).length>=100||Object.values(workshop).filter(v=>v.owner===s.username).length>=10)return null;
          return workshop[id]={id,title:level.title,code,author:next[s.username].display,owner:s.username,created:new Date().toISOString(),scores:{}};
        });
        if(!item){json(res,409,{error:'Workshop capacity reached.'});return}
        json(res,200,{id:item.id});return;
      }
      if(path==='/api/workshop/score'&&req.method==='POST'){
        if(!s||!accounts[s.username]){json(res,401,{error:'Sign in to submit a verified time.'});return}
        const data=await body(req),item=accounts.$workshop?.[data.id];
        if(!item||typeof data.id!=='string'||!/^[a-f0-9]{20}$/.test(data.id)){json(res,404,{error:'Chamber not found.'});return}
        let result;try{result=verifyProof(decodeChamber(item.code),data.proof)}catch(e){json(res,400,{error:e.message});return}
        await update(next=>{
          const scores=next.$workshop[data.id].scores,old=scores[s.username];
          if(!old||result.echoes<old.echoes||(result.echoes===old.echoes&&result.ticks<old.ticks))scores[s.username]={name:next[s.username].display,...result};
        });
        json(res,200,{ok:true,...result});return;
      }
      if(path==='/api/session' &&req.method==='GET'){
        const a=s&&accounts[s.username];json(res,200,a?{user:{username:a.display},progress:normalizeProgress(a.progress)}:{user:null});return;
      }
      if(path==='/api/register'&&req.method==='POST'){
        if(!allow(req)){json(res,429,{error:'Too many attempts. Try again in a minute.'});return}
        const data=await body(req),display=usernameValue(data?.username),pass=passwordValue(data?.password);
        if(!display||!pass){json(res,400,{error:'Username: 3–24 letters, digits, dots, underscores or hyphens. Password: 10–128 characters.'});return}
        const key=display.toLowerCase();
        if(['__proto__','constructor','prototype'].includes(key)){json(res,400,{error:'Choose another username.'});return}
        const salt=randomBytes(16).toString('hex'),hash=(await derive(pass,salt,64)).toString('hex');
        const created=await update(next=>{if(Object.hasOwn(next,key))return false;next[key]={display,salt,hash,progress:emptyProgress()};return true});
        if(!created){json(res,409,{error:'Username already exists.'});return}if(s)sessions.delete(s.key);login(res,key);return;
      }
      if(path==='/api/login'&&req.method==='POST'){
        if(!allow(req)){json(res,429,{error:'Too many attempts. Try again in a minute.'});return}
        const data=await body(req),display=usernameValue(data?.username),pass=passwordValue(data?.password);
        if(!display||!pass){json(res,401,{error:'Invalid username or password.'});return}
        const key=display.toLowerCase(),a=Object.hasOwn(accounts,key)?accounts[key]:null;
        const actual=await derive(pass,a?.salt||'00000000000000000000000000000000',64);
        const expected=Buffer.from(a?.hash||'0'.repeat(128),'hex');
        if(!a||expected.length!==actual.length||!timingSafeEqual(actual,expected)){json(res,401,{error:'Invalid username or password.'});return}
        if(s)sessions.delete(s.key);login(res,key);return;
      }
      if(path==='/api/logout'&&req.method==='POST'){
        if(s)sessions.delete(s.key);json(res,200,{ok:true},{'Set-Cookie':cookie('',0)});return;
      }
      if(path==='/api/progress'&&req.method==='PUT'){
        if(!s||!Object.hasOwn(accounts,s.username)){json(res,401,{error:'Sign in to save account progress.'});return}
        const progress=normalizeProgress(await body(req));
        await update(next=>{const prior=normalizeProgress(next[s.username].progress);
          const merge=(a,b)=>{const out={...a};for(const [k,v] of Object.entries(b)){const old=out[k];if(!old||v.stars>old.stars||(v.stars===old.stars&&(v.echoes<old.echoes||(v.echoes===old.echoes&&v.seconds<old.seconds))))out[k]=v}return out};
          next[s.username].progress=normalizeProgress({...progress,completed:merge(prior.completed,progress.completed),dailyCompleted:merge(prior.dailyCompleted,progress.dailyCompleted),customCompleted:prior.customCompleted||progress.customCompleted,ending:progress.ending||prior.ending});
        });
        json(res,200,{ok:true,progress:normalizeProgress(accounts[s.username].progress)});return;
      }
      json(res,404,{error:'API route not found.'});
    }catch(e){json(res,e.status||500,{error:e.status?e.message:'Server error. Please try again.'})}
  }
}
