// Local by default. --garden --live-garden checks the hosted landing page in a fresh profile.
import {spawn} from 'node:child_process';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname,basename} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';
import {createDemoServer} from '../server.js';
import {integrationServer} from '../integration.js';

const lab=process.argv.includes('--lab');
const connected=process.argv.includes('--loader')?await (await import('./loader-browser.js')).setup():
  process.argv.includes('--garden')?await (await import('./garden-browser.js')).setup():
  process.argv.includes('--sites')?await (await import('./sites-browser.js')).setup():
  process.argv.includes('--connected')?await (await import('./connected-browser.js')).setup():null;
const server=connected?connected.server:lab?await (await import('../lab.js')).labServer(Number(process.env.FIREBASE_DATABASE_EMULATOR_HOST.split(':')[1])):createDemoServer();
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const hosted=process.argv.includes('--garden')&&process.argv.includes('--live-garden');
const base=hosted?'https://bloom-learning-garden.purelute1025.chatgpt.site':'http://127.0.0.1:'+server.address().port;
const integration=integrationServer(async()=>({}));
await new Promise(resolve=>integration.listen(0,'127.0.0.1',resolve));
const profile=await mkdtemp(join(tmpdir(),'bloom-check-'));
const chrome=spawn(process.env.BLOOM_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',
 ['--headless=new','--no-first-run','--disable-extensions','--disable-sync','--disable-default-apps',
  '--disable-background-networking','--disable-component-update','--no-default-browser-check',
  ...(hosted?[]:['--host-resolver-rules=MAP localhost 127.0.0.1,MAP * ~NOTFOUND,EXCLUDE 127.0.0.1']),'--remote-debugging-port=0',
  '--user-data-dir='+profile,'about:blank'],{windowsHide:true,stdio:'ignore'});
let ws,cdp;
const exited=new Promise(resolve=>chrome.once('exit',code=>{console.log('Chrome exited',code);resolve()}));
try {
  let port;
  for(let i=0;i<80&&!port;i++){
    await delay(100);
    try{port=Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0])}catch{}
    if(chrome.exitCode!==null)throw Error('Chrome exited '+chrome.exitCode);
  }
  assert.ok(port,'No debugging port');
  console.log('Browser started');const tabs=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
  ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{
    ws.onopen=resolve;
    ws.onerror=()=>reject(Error('Could not open Chrome test socket'));
    setTimeout(()=>reject(Error('Chrome test socket timeout')),5000).unref();
  });
  const pending=new Map(),errors=[];
  let seq=0;
  ws.onmessage=({data})=>{
    const msg=JSON.parse(data);
    if(msg.method==='Runtime.exceptionThrown')errors.push(msg.params.exceptionDetails.exception?.description);
    if(pending.has(msg.id)){pending.get(msg.id)(msg);pending.delete(msg.id)}
  };
  cdp=(method,params={})=>new Promise((resolve,reject)=>{
    setTimeout(()=>reject(Error(method+' timed out')),6000).unref();
    pending.set(++seq,msg=>msg.error?reject(Error(msg.error.message)):resolve(msg.result));
    ws.send(JSON.stringify({id:seq,method,params}));
  });
  const run=async expression=>{
    const r=await cdp('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||expression);
    return r.result.value;
  };
  const resize=(width,height)=>cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<850});
  const shot=async title=>{
    if(!process.env.BLOOM_SHOTS)return;
    await delay(80);
    const {data}=await cdp('Page.captureScreenshot');
    await writeFile(join(tmpdir(),'bloom-'+title+'.png'),Buffer.from(data,'base64'));
  };
  await cdp('Runtime.enable');
  await cdp('Page.enable');
  await resize(1380,920);
  await cdp('Page.navigate',{url:base});
  if(connected){
    await connected.check({run,resize,cdp,shot});
    assert.deepEqual(errors,[]);
  }else{
  for(let i=0;i<60;i++){
    await delay(50);
    if(await run('!!document.querySelector(".hero")'))break;
  }
  const text=()=>run('document.body.innerText');
  assert.deepEqual(errors,[]);
  const first=await text();
  console.log(first.slice(0,550));
  assert.match(first,/Hi, Aanya!/);
  assert.doesNotMatch(first,/\uFFFD|\u00c3|\u00c2|\u00e2\u20ac|\u00f0\u0178/);
  assert.ok(await run('document.querySelectorAll("svg").length>12 && [...document.images].every(i=>i.complete&&i.naturalWidth>0)'));
  await shot('desktop');
  await resize(390,844);
  await shot('mobile');
  const overflow=()=>run('document.documentElement.scrollWidth-document.documentElement.clientWidth');
  assert.equal(await overflow(),0);
  const el=selector=>'document.querySelector('+JSON.stringify(selector)+')';
  async function settle(){
    if(!lab)return;
    for(let i=0;i<100;i++){
      if(await run('!document.body.hasAttribute("aria-busy") && !!document.querySelector("main") && !document.querySelector("main").innerText.includes("Loading…")'))return;
      await delay(40);
    }
    throw Error('Timeout waiting for emulator');
  }
  const key=async (key,code)=>{
    for(const type of ['keyDown','keyUp'])
      await cdp('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:code,
        text:key==='Enter'&&type==='keyDown'?'\r':''});
  };
  const click=async selector=>{
    await run(el(selector)+'.click()');
    await delay(32);
    await settle();
  };
  const fill=(selector,value)=>run(el(selector)+'.value='+JSON.stringify(value));
  const form=async values=>{
    for(const [name,v] of Object.entries(values)) await fill('dialog [name="'+name+'"]',v);
    await click('dialog [type=submit]');
  };
  const change=async role=>{
    await fill('#role',role);
    await run(el('#role')+'.dispatchEvent(new Event("change",{bubbles:true}))');
    await delay(30);
    await settle();
  };
  const nav=page=>click('nav [data-go="'+page+'"]');
  const act=action=>click('[data-act="'+action+'"]');
  await key('Tab',9);
  assert.equal(await run('document.activeElement.className'),'skip');
  await run(el('[data-act=compose]')+'.focus()');
  await key('Enter',13);
  assert.equal(await run('document.activeElement.tagName'),'TEXTAREA');
  assert.equal(await run(el('dialog [name=share]')+'.value'),'private');
  await key('Escape',27);
  await delay(50);
  assert.equal(await run('document.activeElement.dataset.act'),'compose');
  console.log('Skip link, keyboard opening, Escape and focus return passed');
  await act('compose');
  await form({body:'   '});
  assert.match(await text(),/Spaces alone/);
  const original='Private café — छात्र · “draft” <b>test</b>';
  await form({body:original});
  assert.ok((await text()).includes(original));
  if(lab){
    await cdp('Page.reload',{ignoreCache:true});
    await delay(400);
    await settle();
    await nav('journey');
    assert.ok((await text()).includes(original));
    assert.equal(await run('localStorage.length'),0);
    console.log('Emulator persisted private work through reload without localStorage');
  }
  await change('parent');
  assert.ok(!(await text()).includes(original));
  assert.doesNotMatch(await text(),/Kabir Mehta/);
  await change('student');
  await nav('journey');
  await click('[data-previous]');
  await form({body:'Second attempt',share:'both'});
  await change('teacher');
  assert.match(await text(),/Second attempt/);
  assert.ok(!(await text()).includes(original));
  await act('thread');
  await form({body:'Specific feedback'});
  await act('close');
  await act('challenge');
  await form({title:'Rehearsal',body:'Try in pairs'});
  await change('parent');
  await act('thread');
  assert.doesNotMatch(await text(),/Specific feedback/);
  await form({body:'Parent reply'});
  await act('close');
  await change('student');
  assert.match(await text(),/Rehearsal/);
  await click('[data-thread=parent]');
  assert.match(await text(),/Parent reply/);
  assert.doesNotMatch(await text(),/Specific feedback/);
  await act('close');
  await click('[data-thread=class]');
  assert.match(await text(),/Specific feedback/);
  assert.doesNotMatch(await text(),/Parent reply/);
  await act('close');
  await act('manage');
  await form({share:'class'});
  await change('parent');
  assert.doesNotMatch(await text(),/Second attempt/);
  console.log('Private default, linked update, feedback, challenge, threads and unsharing passed');
  await change('teacher');
  await act('report');
  await form({reason:'Confidential report text'});
  await change('student');
  await nav('safety');
  assert.doesNotMatch(await text(),/Confidential/);
  await change('moderator');
  await click('[data-case]:last-child [data-act=review]');
  await form({decision:'hide',reason:'Test decision'});
  await change('teacher');
  assert.doesNotMatch(await text(),/Second attempt/);
  await change('student');
  await nav('safety');
  assert.doesNotMatch(await text(),/Confidential/);
  await act('appeal');
  await form({reason:'Please reconsider'});
  await change('moderator');
  await click('[data-case]:last-child [data-act=review]');
  await form({decision:'keep',reason:'Restored on appeal'});
  await change('teacher');
  assert.match(await text(),/Second attempt/);
  console.log('Report privacy, review, hiding, appeal and restoration passed');
  await change('student');
  await act('manage');
  await act('delete');
  await form({});
  assert.doesNotMatch(await text(),/Second attempt/);
  await nav('focus');
  await run(el('#task')+'.value="Test task";'+el('#task')+'.dispatchEvent(new Event("input",{bubbles:true}))');
  await act('clock');
  await delay(1300);
  await act('clock');
  assert.match(await text(),/24:5/);
  assert.equal(await run(el('#task')+'.value'),'Test task');
  await change('teacher');
  await change('student');
  await nav('focus');
  assert.equal(await run(el('#task')+'.value'),'');
  await nav('home');
  if(lab){
    await change('admin');
    await click('[data-access=link]');
    await form({});
    await change('parent');
    assert.match(await text(),/Guardian link required/);
    await change('admin');
    await click('[data-access=link]');
    await change('parent');
    await click('[data-access=consent]');
    assert.doesNotMatch(await text(),/train routes/);
    await change('student');
    await cdp('Network.enable');
    const offline=value=>cdp('Network.emulateNetworkConditions',{offline:value,latency:0,downloadThroughput:-1,uploadThroughput:-1});
    await offline(true);
    await delay(250);
    assert.match(await text(),/Offline or disconnected/);
    await offline(false);
    await act('refresh');
    assert.match(await text(),/Hi, Aanya!/);
    console.log('Link revocation, new consent, offline and retry passed');
  }else for(const mode of ['loading','offline','error','revoked']){
    await act('settings');
    await click('[data-state="'+mode+'"]');
    await click('main [data-state=online]');
    assert.match(await text(),/Hi, Aanya!/);
  }
  await click('[data-filter=Other]');
  assert.match(await text(),/No posts/);
  await click('[data-filter=All]');
  console.log('Deletion, focus session reset and simulated states passed');
  for(const width of [320,375,390,768,900,1440]){
    await resize(width,width<400?700:900);
    for (const role of ['teacher','parent','moderator','student']){
      await change(role);
      assert.equal(await overflow(),0,role+' at '+width);
      assert.doesNotMatch(await text(),/\uFFFD|\u00c3|\u00c2|\u00e2\u20ac|\u00f0\u0178/);
      assert.equal(await run('[...document.querySelectorAll("button,select")].filter(b=>!b.innerText.trim()&&!b.ariaLabel).length'),0);
    }
    if(width===320 || width===390)await shot(String(width));
  }
  await act('compose');
  await resize(320,568);
  assert.ok(await run('document.querySelector("dialog").scrollWidth<=document.querySelector("dialog").clientWidth'));
  await shot('form');
  console.log('No page overflow for four roles at six widths');
  await cdp('Page.navigate',{url:'http://localhost:'+integration.address().port});
  for(let i=0;i<60;i++){
    await delay(50);
    if(/Setup pending|Ready for an authorized/.test(await text()))break;
  }
  assert.equal(await run('location.hostname'),'localhost');
  assert.ok(await run('!!window.firebase?.auth && !!window.firebase.database && firebase.apps.length===0'));
  if((await text()).includes('Setup pending')) assert.ok(await run('document.querySelector("#login").disabled'));
  else assert.match(await text(),/Ready for an authorized/);
  assert.ok(await run('performance.getEntriesByType("resource").every(x=>new URL(x.name).origin===location.origin)'));
  console.log('localhost SDK assets loaded with no initialized Firebase apps or external resources');
  assert.deepEqual(errors,[]);
  console.log('Chrome checks passed');
  }
}finally{
  if(ws?.readyState===1)ws.send(JSON.stringify({method:'Browser.close',id:100000}));
  if(ws?.readyState===1)ws.close();
  server.close();
  integration.close();
  await connected?.close();
  await Promise.race([exited,delay(1500)]);
  if(chrome.exitCode===null){chrome.kill();await Promise.race([exited,delay(1500)])}
  if(dirname(profile)===tmpdir() && basename(profile).startsWith('bloom-check-'))
    await rm(profile,{recursive:true,force:true,maxRetries:3});
}
