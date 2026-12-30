import {createServer} from 'node:http';
import assert from 'node:assert/strict';
import worker from '../sites/bloom-garden/dist/server/index.js';
export function setup(){
 const server=createServer(async(req,res)=>{
  const answer=await worker.fetch(new Request('https://example.test'+req.url),{});
  res.writeHead(answer.status,Object.fromEntries(answer.headers));res.end(Buffer.from(await answer.arrayBuffer()));
 });
 async function check({run,resize,cdp}){
  await run('new Promise(ok=>document.readyState==="complete"?ok(true):window.addEventListener("load",()=>ok(true)))');
  if(process.argv.includes('--live-garden')){
   for(let i=0;i<50&&!await run('document.querySelector("#start")?.disabled===false');i++)await new Promise(resolve=>setTimeout(resolve,100));
   assert.ok(await run('document.querySelector("#start")?.disabled===false'), 'Sign-in should be enabled');
  }
  assert.ok(await run('[...document.images].every(i=>i.naturalWidth>0)'));
  assert.ok(await run('!document.body.innerText.toLowerCase().includes("demo")'));
  assert.equal(await run('document.querySelector(".end-credit a").href'),'https://www.linkedin.com/in/arindam-srivastava-9b257a394/');
  for(const width of [320,375,768,820,1024,1380]){
   await resize(width,900);
   if(process.env.BLOOM_SKY && [375,1380].includes(width)){
    await new Promise(r=>setTimeout(r,180));
    const {data}=await cdp('Page.captureScreenshot',{captureBeyondViewport:true,clip:{x:0,y:0,width,height:await run('document.documentElement.scrollHeight'),scale:width>400?.42:.39}});
    (await import('node:fs')).writeFileSync(process.env.TEMP+'/sky'+width+'.png',Buffer.from(data,'base64'));
   }
   assert.ok(await run('document.documentElement.scrollWidth<=document.documentElement.clientWidth'),String(width));
   await run('document.querySelector("#try").focus()');
   for(const type of ['keyDown','keyUp'])await cdp('Input.dispatchKeyEvent',{type,key:' ',code:'Space',windowsVirtualKeyCode:32});
   assert.ok(await run('document.querySelector("#trial").open'));
   assert.ok(await run('document.querySelector("#trial").contains(document.activeElement)'));
   assert.ok(await run('document.querySelector("#trial-title").textContent.trim() && document.querySelector("#trial").getAttribute("aria-labelledby")==="trial-title"'));
   assert.ok(await run('[...document.querySelectorAll("#trial input,#trial textarea")].every(el=>el.labels.length>0)'));
   await run('document.querySelector("[name=attempt]").value="<img> test";document.querySelector("[name=change]").value="change";document.querySelector("#trial form").requestSubmit()');
   assert.ok(await run('document.querySelector("#trial li strong")?.textContent==="<img> test"'));
   await run('document.querySelector("#clear").click()');
   for(const type of ['keyDown','keyUp'])await cdp('Input.dispatchKeyEvent',{type,key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
   assert.ok(await run('!document.querySelector("#trial").open && !document.querySelector("#trial li")'));
   assert.ok(await run('document.activeElement===document.querySelector("#try")'));
   assert.ok(await run('getComputedStyle(document.querySelector(".scroll-art"),"::before").backgroundImage.includes("constellation.svg")'));
   await run('document.querySelector("#later").click();document.querySelector("#questions summary").click()');
   assert.ok(await run('document.querySelector(".sheet-two").offsetHeight>0 && document.querySelector("#questions details").open'));
   await run('document.querySelector("#first").click();document.querySelector("#questions summary").click()');
  }
  console.log('Garden browser passed at six widths, credit link, labels, text escaping, trial, clear and Escape');
  if(!process.argv.includes('--live-garden'))await (await import('./spaces-browser.js')).checkSpaces({run,resize,cdp});
 }
 return {server,check,close:async()=>{}};
}
