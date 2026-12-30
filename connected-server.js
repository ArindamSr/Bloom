// This module exports a handler only. No credential or config file discovery.
import {readFile} from 'node:fs/promises';
import {productionBoundary} from './admin-sdk.js';
import {releaseHtml} from './release.js';
const assets=new Map([
  ['/personal.js','src/personal.js'],['/preferences.js','src/preferences.js'],['/personal.css','personal.css'],
  ['/studio.js','src/studio.js'],['/studio.css','studio.css'],['/garden.svg','garden.svg'],
  ['/','connected.html'],['/styles.css','styles.css'],['/bloom.svg','bloom.svg'],['/study.svg','study.svg'],
  ['/connected.js','src/connected.js'],['/identity.js','src/google-identity.js'],
  ['/app-sdk.js','node_modules/firebase/firebase-app-compat.js'],
  ['/auth-sdk.js','node_modules/firebase/firebase-auth-compat.js']
]);
export async function asset(req,res,independent=false){
  const path=independent&&req.url==='/'?'personal.html':assets.get(req.url);
  if(!path||req.method!=='GET')return res.writeHead(404).end();
  try{
    const mime={html:'text/html',js:'text/javascript',css:'text/css',svg:'image/svg+xml'}[path.split('.').pop()];
    const body=await readFile(new URL(path,import.meta.url));
    res.writeHead(200,{'Content-Type':mime+'; charset=utf-8'}).end(body);
  }catch{res.writeHead(503).end()}
}
export function connectedSite(config){
  const {projectId,authDomain,appId,apiKey,origin}=config;
  if(!apiKey||!appId||authDomain!==projectId+'.firebaseapp.com')throw Error('Explicit registered web app required');
  const server=productionBoundary(config);
  return serveConnected(config,server);
}
export function serveConnected({projectId,authDomain,appId,apiKey,origin,independent=false,policy},server){
  const local=origin.startsWith('http://localhost:');
  const cover=policy?releaseHtml():null;
  if(!local&&independent&&!cover)throw Error('Missing community policy');
  return {close:server.close,handle(req,res){
    if(cover){
      res.setHeader('Strict-Transport-Security','max-age=31536000');
      res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
      res.setHeader('Cross-Origin-Opener-Policy','same-origin-allow-popups');
    }
    if(local&&(req.socket.localAddress!=='127.0.0.1'||req.socket.remoteAddress!=='127.0.0.1'||
      req.headersDistinct.host?.length!==1||req.headers.origin&&req.headers.origin!==origin||
      ['same-site','cross-site'].includes(req.headers['sec-fetch-site'])))return res.writeHead(403).end();
    if(req.headers.host!==new URL(origin).host)return res.writeHead(403).end();
    if(req.url.startsWith('/v1/'))return server.handle(req,res);
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; script-src 'self' https://apis.google.com; frame-src https://"+authDomain+"; connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com");
    if(cover&&req.method==='GET'){
      if(req.url==='/')return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(cover);
      if(req.url==='/notice')return res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8'}).end(policy.notice);
    }
    if(req.url==='/web-app'&&req.method==='GET')
      return res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({projectId,authDomain,appId,apiKey,local}));
    return asset(req,res,independent);
  }};
}
