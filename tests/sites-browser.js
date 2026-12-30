import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {prepare,output} from '../build-sites.js';

export async function setup(){
  const files=await prepare();
  const requests=new Set();
  const server=createServer(async(req,res)=>{
    const name=req.url==='/'?'index.html':req.url.slice(1);
    requests.add(name);
    if(!files.includes(name))return res.writeHead(404).end();
    const type={html:'text/html',css:'text/css',svg:'image/svg+xml'}[name.split('.').pop()];
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'none'; connect-src 'none'; object-src 'none'; base-uri 'none'"});
    res.end(await readFile(new URL(name,output)));
  });
  async function check({run,resize,shot,cdp}){
    await run('new Promise(ok=>document.readyState==="complete"?ok(true):window.addEventListener("load",()=>ok(true)))');
    assert.ok(await run('!document.querySelector("script,form,#start,#space")'));
    assert.ok(await run('document.body.innerText.includes("Registration is closed")'));
    assert.ok(await run('[...document.images].every(img=>img.complete && img.naturalWidth>0)'));
    for(const width of [320,375,768,1024,1380]){
      await resize(width,900);
      assert.ok(await run('document.documentElement.scrollWidth<=document.documentElement.clientWidth'));
      assert.ok(await run('document.querySelector(".front-nav").getBoundingClientRect().bottom<110'));
      assert.ok(await run('[...document.querySelectorAll(".portrait")].every(p=>p.clientWidth>200 && p.querySelector("span").clientHeight<60)'));
      await shot('journal-public'+width);
    }
    await run('document.querySelector(".launch-link").click()');
    assert.ok(await run('location.hash==="#story"'));
    await run('document.querySelector("#first").focus()');
    for(const type of ['keyDown','keyUp'])await cdp('Input.dispatchKeyEvent',{type,key:'ArrowRight',code:'ArrowRight',windowsVirtualKeyCode:39});
    assert.ok(await run('document.querySelector("#later").checked'));
    await run('document.querySelector(".front-answers summary").click()');
    assert.ok(await run('document.querySelector(".front-answers details").open'));
    assert.ok([...requests].every(name=>files.includes(name)));
    console.log('Sites cover passed at five widths, keyboard sample, FAQ, images and asset isolation');
  }
  return {server,check,close:async()=>{}};
}
