import {createServer} from 'node:http';
import {createReadStream,statSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,extname,sep} from 'node:path';
import {createAccountService} from './backend/accounts.mjs';
const root=fileURLToPath(new URL('.',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.json':'application/json'};
const port=Number(process.env.PORT||5173);
const accounts=await createAccountService({directory:process.env.ECHO_DATA_DIR||resolve(root,'.echo-data'),secureCookies:process.env.ECHO_SECURE_COOKIES==='1',allowedOrigin:process.env.ECHO_PUBLIC_ORIGIN||null});
const security={'x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY','content-security-policy':"default-src 'self' data:; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"};
const server=createServer(async(req,res)=>{
  try{
    const raw=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(raw.startsWith('/api/')){await accounts(req,res,raw);return}
    if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405);res.end();return}
    const route=raw==='/'?'/index.html':raw;
    if(!/^\/(?:index\.html|src\/[a-z0-9._-]+|assets\/[a-z0-9._-]+|dist\/index\.html)$/i.test(route))throw Error('not found');
    const path=resolve(root,'.'+route);
    if(!path.startsWith(root.endsWith(sep)?root:root+sep)||!statSync(path).isFile())throw Error('not found');
    const headers={'content-type':types[extname(path)]||'application/octet-stream',...security};
    // The offline build embeds its own script; regular app remains strict.
    if(route==='/dist/index.html')headers['content-security-policy']="default-src data: 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; object-src 'none'";
    res.writeHead(200,headers);
    if(req.method==='HEAD')res.end();else createReadStream(path).pipe(res);
  }catch{if(!res.headersSent)res.writeHead(404,{'content-type':'text/plain',...security});res.end('Not found');}
});
server.listen(port,process.env.HOST||'127.0.0.1',()=>console.log('EchoShift 2.0 running at http://localhost:'+port));
