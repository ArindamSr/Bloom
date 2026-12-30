// Private upstream for an approved same-origin TLS proxy. No fallback to demo data.
import {createServer} from 'node:http';
import {connectedSite} from './connected-server.js';
import {getPolicy} from './release.js';

function start(env){
  const config={
    projectId:env.BLOOM_PROJECT_ID,databaseURL:env.BLOOM_DATABASE_URL,
    authDomain:env.BLOOM_AUTH_DOMAIN,origin:env.BLOOM_ORIGIN,
    appId:env.BLOOM_APP_ID,apiKey:env.BLOOM_API_KEY
  };
  const port=Number(env.BLOOM_UPSTREAM_PORT);
  if(!['connected','community'].includes(env.BLOOM_RUNTIME)||!Number.isInteger(port)||port<1024||port>65535||
    Object.values(config).some(s=>!s||s!==s.trim()))throw Error();
  if(env.BLOOM_RUNTIME==='community'){
    config.policy=getPolicy(env);
    config.independent=true;
  }
  const site=connectedSite(config);
  const server=createServer({requestTimeout:15000,headersTimeout:8000,maxHeaderSize:16384},site.handle);
  server.on('error',async()=>{
    console.error('Bloom could not bind its private upstream.');
    process.exitCode=1;
    await site.close();
  });
  server.listen(port,'127.0.0.1',()=>console.log('Bloom connected upstream listening on loopback.'));
  const stop=()=>server.close(()=>site.close());
  process.once('SIGINT',stop);
  process.once('SIGTERM',stop);
}
try{start(process.env)}
catch{
  console.error('Bloom did not start. Check the approved connected runtime and server configuration.');
  process.exitCode=1;
}
