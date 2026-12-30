import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const routes=new Map([
  ['/', 'integration.html'],['/styles.css','styles.css'],['/bloom.svg','bloom.svg'],
  ['/src/firebase-adapter.js','src/firebase-adapter.js'],
  ...['app','auth','database'].map(id=>['/sdk/'+id+'.js','node_modules/firebase/firebase-'+id+'-compat.js'])
]);
const project='learning-journey-93f5f';
export function publicConfig(input){
  const {apiKey,authDomain,projectId,databaseURL,appId}=input;
  if(projectId!==project || authDomain!==project+'.firebaseapp.com' ||
    !/^https:\/\/learning-journey-93f5f(-default-rtdb)?\.asia-southeast1\.firebasedatabase\.app\/?$/.test(databaseURL) ||
    !/^[a-zA-Z0-9_-]{20,}$/.test(apiKey||'') || !/^1:\d+:web:[a-z0-9]+$/i.test(appId||''))return null;
  return {apiKey,authDomain,projectId,databaseURL,appId};
}
export function integrationServer(loadConfig=async()=>JSON.parse(await readFile(new URL('firebase.local.json',import.meta.url),'utf8'))){
  return http.createServer(async(req,res)=>{
    const host='localhost:'+req.socket.localPort;
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',[
      "default-src 'self'", "object-src 'none'", "base-uri 'none'", "frame-ancestors 'none'",
      "form-action 'none'", "worker-src 'none'", "script-src 'self' https://apis.google.com",
      "frame-src https://learning-journey-93f5f.firebaseapp.com",
      "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://*.asia-southeast1.firebasedatabase.app wss://*.asia-southeast1.firebasedatabase.app"
    ].join('; '));
    if(req.socket.localAddress!=='127.0.0.1'||req.socket.remoteAddress!=='127.0.0.1'||
        req.headers.host!==host||!['HEAD','GET'].includes(req.method)||
        (req.headers.origin && req.headers.origin!=='http://'+host)||
        ['cross-site','same-site'].includes(req.headers['sec-fetch-site']))return res.writeHead(403).end();
    try{
      if(req.url==='/client-config'){
        const config=await loadConfig();
        return res.writeHead(200,{'Content-Type':'application/json; charset=utf-8'}).end(JSON.stringify(publicConfig(config)));
      }
      const path=routes.get(req.url);
      if(!path)return res.writeHead(404).end();
      const type={js:'text/javascript',css:'text/css',svg:'image/svg+xml',html:'text/html'}[path.split('.').pop()];
      const body=await readFile(new URL(path,import.meta.url));
      res.writeHead(200,{'Content-Type':type+'; charset=utf-8'}).end(body);
    }catch{res.writeHead(503).end('Local integration unavailable.')}
  });
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url){
  integrationServer().listen(48323,'127.0.0.1',()=>console.log('Bloom Firebase diagnostics at http://localhost:48323'));
}
