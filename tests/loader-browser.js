import {createServer} from 'node:http';
import {setTimeout as sleep} from 'node:timers/promises';
import assert from 'node:assert/strict';
import worker from '../sites/bloom-garden/dist/server/index.js';
export function setup(){
 let delay=800,code=200,views=0;
 const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://127.0.0.1');
  if(url.pathname==='/identity.js')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(`
   export async function initialize(){
    await new Promise(r=>setTimeout(r,800));
    return {login:async()=>{await new Promise(r=>setTimeout(r,650));return ()=>"fictional"},logout:()=>{}}
   }`);
  if(url.pathname.startsWith('/v1/')){
   views++;
   const status=code;await sleep(delay);
   res.writeHead(status,{'Content-Type':'application/json'}).end(JSON.stringify({data:{registration:{independent:true,notice:'test'}}}));return;
  }
  if(url.pathname.endsWith('-sdk.js'))return res.writeHead(200,{'Content-Type':'text/javascript'}).end();
  const response=await worker.fetch(new Request(url),{BLOOM_DATABASE_SESSION:'fixture',BLOOM_APP_ID:'fixture',BLOOM_WEB_KEY:'fixture'});
  res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 });
 async function check({run,resize,cdp}){
  const wait=async expr=>{for(let n=0;n<65;n++){if(await run(expr))return;await sleep(55)}assert.fail(expr)};
  const label='document.querySelector("#bloom-wait span")?.textContent';
  const hidden='document.querySelector("#bloom-wait").hidden';
  await wait(label+'==="Preparing sign-in…"');
  await wait('document.querySelector("#start").disabled===false');
  assert.ok(await run(hidden));
  await resize(375,750);
  await run('document.querySelector("#start").click()');
  assert.ok(await run(hidden));
  await wait(label+'==="Waiting for Google…"');
  await wait(label+'==="Opening your space…"');
  assert.equal(await run('document.querySelector("#bloom-wait").getAnimations({subtree:true}).length'),5);
  if(process.env.BLOOM_SKY){
   const {data}=await cdp('Page.captureScreenshot');
   (await import('node:fs')).writeFileSync(process.env.TEMP+'/logo-check.png',Buffer.from(data,'base64'));
  }
  await wait(hidden+' && !!document.querySelector("#space form")');
  await cdp('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await run('document.querySelector("#space form").dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}))');
  await wait(label+'==="Setting up your space…"');
  assert.equal(await run('document.querySelector("#bloom-wait").getAnimations({subtree:true}).length'),0);
  await wait(hidden);
  await run('window.dispatchEvent(new Event("offline"))');
  code=503;
  await run('document.querySelector("#retry").click()');
  await wait('!'+hidden);
  await wait(hidden+' && document.querySelector("#message").textContent.includes("Disconnected")');
  await run('document.querySelector("#retry").click()');
  await wait('!'+hidden);
  await run('window.dispatchEvent(new Event("offline"))');
  assert.ok(await run(hidden+' && !document.querySelector("#space").hasAttribute("aria-busy")'));
  delay=0;code=200;
  await run('window.flashes=0;new MutationObserver(()=>window.flashes++).observe(document.querySelector("#bloom-wait"),{attributes:true,attributeFilter:["hidden"]});document.querySelector("#retry").click()');
  await wait('!!document.querySelector("#space form")');
  assert.ok(await run(hidden));
  await sleep(350);
  assert.ok(await run(hidden+' && !window.flashes'));
  const previous=views;delay=650;
  await run('document.dispatchEvent(new Event("visibilitychange"))');
  await sleep(450);
  assert.ok(views>previous);
  assert.ok(await run(hidden));
  console.log('Loader passed startup, Google handoff, view, registration, reduced motion, failure, offline, retry and quiet refresh');
 }
 return {server,check,close:async()=>{}};
}
