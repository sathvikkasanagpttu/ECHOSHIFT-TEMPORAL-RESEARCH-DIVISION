export function createAccountClient(){
  let supported=null;
  async function request(path,method='GET',data){
    if(location.protocol==='file:'){supported=false;throw Error('Accounts need the local Node server. Guest mode works offline.')}
    let res;
    try{res=await fetch('/api/'+path,{method,credentials:'same-origin',headers:method==='GET'?{}:{'Content-Type':'application/json'},body:method==='GET'?undefined:JSON.stringify(data||{})})}catch{supported=false;throw Error('Account server unavailable. Guest mode still works.')}
    if(!res.headers.get('content-type')?.includes('application/json')){supported=false;throw Error('Account server unavailable. Start the Node server for account play.')}
    supported=true;const payload=await res.json();if(!res.ok)throw Error(payload.error||'Account request failed.');return payload;
  }
  return {get supported(){return supported},session:()=>request('session'),signIn:(username,password)=>request('login','POST',{username,password}),register:(username,password)=>request('register','POST',{username,password}),logout:()=>request('logout','POST'),save:progress=>request('progress','PUT',progress),workshop:()=>request('workshop'),publish:(code,proof)=>request('workshop','POST',{code,proof}),score:(id,proof)=>request('workshop/score','POST',{id,proof})};
}
