import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
// A lightweight DOM/canvas contract harness for deterministic UI event tests.
// It tests the real browser entry module without a browser or network dependency.
class Element {
  constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.style={};this.dataset={};this.hidden=false;this.disabled=false;this.value='';this.textContent='';this.innerHTML='';this.className='';this.handlers={};this.classList={toggle:(v,on)=>{const set=new Set(this.className.split(' ').filter(Boolean));const active=on??!set.has(v);if(active)set.add(v);else set.delete(v);this.className=[...set].join(' ')},add:v=>this.classList.toggle(v,true),remove:v=>this.classList.toggle(v,false)};}
  append(...nodes){this.children.push(...nodes)}
  replaceChildren(...nodes){this.children=[...nodes]}
  get firstElementChild(){return this.children.find(a=>a instanceof Element)}
  get lastElementChild(){return this.children.filter(a=>a instanceof Element).at(-1)}
  get firstChild(){return this.children[0]}
  get lastChild(){return this.children.at(-1)}
  setAttribute(k,v){this[k]=v}
  addEventListener(k,f){this.handlers[k]=f}
  focus(){}
  select(){}
  click(){if(!this.disabled)this.onclick?.()}
  getBoundingClientRect(){return{width:850,height:550}}
  getContext(){return new Proxy({},{get:(t,p)=>t[p]||(()=>{}),set:(t,p,v)=>(t[p]=v,true)})}
}
test('UI: boot, record echo, clear first chamber, daily, Studio share/test and replay lab',async()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
 const ids=new Map();for(const [,tag,rest,id] of html.matchAll(/<([a-z][a-z0-9]*)\b([^<>]*?)\bid="([^"]+)"/gi)){const e=new Element(tag);e.hidden=/\bhidden\b/.test(rest);ids.set(id,e)}
 // Static child button labels used by the camera switch.
 ids.get('camera').append(new Element('span'));ids.get('studio-width').value='11';ids.get('studio-height').value='9';ids.get('studio-echoes').value='2';
 const win={},doc={},storage=new Map(),buttons=['up','left','down','right'].map(key=>{const b=new Element('button');b.dataset.key=key;return b});
 globalThis.document={getElementById:id=>ids.get(id),createElement:tag=>new Element(tag),createTextNode:t=>t,querySelectorAll:()=>buttons,hidden:false,addEventListener:(k,f)=>doc[k]=f};
 globalThis.window={addEventListener:(k,f)=>win[k]=f};globalThis.location={protocol:'file:',href:'file:///echo/index.html'};
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{clipboard:{writeText:async()=>{}}}});
 globalThis.localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
 storage.set('echoshift-progress-v2',JSON.stringify({completed:Object.fromEntries(Array.from({length:14},(_,i)=>[i,{echoes:1,seconds:3,stars:3}]))}));
 globalThis.Image=class{constructor(){this.complete=false;this.naturalWidth=0}};
 globalThis.devicePixelRatio=1;let frame;globalThis.requestAnimationFrame=f=>{frame=f;return 1};
 await import('../src/main.mjs');
 const $=id=>ids.get(id);assert.equal($('level-title').textContent,'First Contact');
 let t=performance.now()+190;
 const move=key=>{const e={key,repeat:false,preventDefault(){},target:$('board')};win.keydown(e);win.keyup(e);t+=185;frame(t)};
 move('ArrowUp');move('ArrowUp');assert.match($('status').textContent,/Pressure plate/);$('rewind').click();assert.match($('echoCount').textContent,/1 \/ 1/);
 for(let i=0;i<6;i++)move('ArrowRight');assert.equal($('modal-title').textContent,'Synchronization achieved.');
 $('modal-actions').firstElementChild.click();assert.equal($('level-title').textContent,'Double Take');
 $('daily').click();assert.match($('level-title').textContent,/Daily:/);assert.equal($('mode-label').textContent,'DAILY OPERATION');
 $('studio').click();assert.equal($('studio-overlay').hidden,false);$('studio-export').click();assert.match($('chamber-code').value,/^ES2\./);$('studio-import').click();$('studio-play').click();assert.equal($('mode-label').textContent,'CUSTOM CHAMBER');
 move('ArrowRight');$('replay').click();assert.equal($('replay-overlay').hidden,false);$('replay-slider').value='1';$('replay-slider').oninput();frame(t+200);assert.match($('replay-info').textContent,/Player:/);$('replay-close').click();assert.equal($('replay-overlay').hidden,true);
 $('profile').click();assert.equal($('profile-overlay').hidden,false);$('profile-actions').firstElementChild.click();assert.equal($('auth-overlay').hidden,false);$('guest').click();assert.equal($('auth-overlay').hidden,true);
 assert.ok(JSON.parse(storage.get('echoshift-progress-v2')).completed[0]);
 $('campaign').click();$('levels').children[14].click();assert.match($('level-title').textContent,/Yesterday/);assert.equal($('era').hidden,false);
 $('era').click();t+=185;frame(t);assert.match($('era-hud').textContent,/FUTURE/);
 $('era').click();t+=185;frame(t);assert.match($('era-hud').textContent,/PAST/);
 $('camera').click();assert.equal($('camera').lastElementChild.textContent,'3D perspective');
 for(let i=0;i<6;i++)move('ArrowRight');assert.equal($('modal-title').textContent,'Synchronization achieved.');
 $('modal-actions').firstElementChild.click();assert.equal($('level-title').textContent,'Bridge of Cause');
 $('coop').click();assert.equal($('partner-controls').hidden,false);assert.equal($('mode-label').textContent,'CO-OP ACTIVE');
 $('workshop').click();assert.equal($('workshop-overlay').hidden,false);await Promise.resolve();await Promise.resolve();assert.match($('workshop-status').textContent,/offline/);

});
