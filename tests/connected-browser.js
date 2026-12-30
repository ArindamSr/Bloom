import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {setTimeout as pause} from 'node:timers/promises';
import {createTrustedHandler} from '../trusted-http.js';
import {createProviderGateway} from '../ai-provider.js';
import {asset} from '../connected-server.js';
import {runtime} from './admin-runtime.js';
import {provision,releaseHtml,initializeCommunity,changeAccess} from '../release.js';

export async function setup(){
  const hosted=process.argv.includes('--release-ui');
  const independent=hosted||process.argv.includes('--open');
  const env=await runtime();
  const ids={};
  for(const key of ['admin','student','parent','teacher','moderator','second'])ids[key]=await env.signIn(key);
  const room=env.db.ref('rooms/S');
  await room.set({version:1,noticeVersion:'notice-1',
    members:{[ids.admin.uid]:{alias:'Registrar',active:true,role:'admin'}}});
  let handle,actor='admin';
  const notice='e'.repeat(64);
  const grant=(key,profile,extra={})=>provision(env,{uid:ids[key].uid,email:key+'@example.invalid',notice,
    expires:Date.now()+600000,adultVerified:true,cohort:'arts',profile,...extra});
  if(hosted){
    await initializeCommunity(env.db,notice);
    await grant('admin','moderator',{duty:'initial'});
    await grant('second','moderator',{duty:'appeal'});
    await grant('parent','parent');
    await grant('teacher','teacher',{educatorVerified:true});
    await changeAccess(env.store,{notice,version:(await env.store.read('bloom')).version,enabled:true,registrationOpen:true});
    handle=createTrustedHandler({...env,origin:'https://release.example.invalid',independent:true,release:notice});
  }else if(independent)await env.db.ref('rooms/bloom').set({version:1,mode:'open-local',noticeVersion:'adult-test-1',
    reviewers:{[ids.admin.uid]:true,[ids.second.uid]:true}});
  const server=createServer((req,res)=>{
    const host='127.0.0.1:'+server.address().port;
    if(req.headers.host!==host)return res.writeHead(403).end();
    if(hosted&&req.url.startsWith('/v1/')){
      // Simulate the HTTPS origin inside this loopback test only.
      if(req.headers.origin!=='http://'+host)return res.writeHead(403).end();
      req.headersDistinct.host=['release.example.invalid'];
      req.headersDistinct.origin=['https://release.example.invalid'];
    }
    handle??=createTrustedHandler({...env,origin:'http://'+host,independent,gateway:createProviderGateway(async(url,opts)=>new Response(JSON.stringify(opts.body?
      {choices:[{message:{content:opts.body.includes('unique pairs')?'Moon = Satellite\nSun = Star':'Try comparing two shapes <b>now</b>'}}]}:{data:[{id:'test-chat'},{id:'text-embedding'}]})))}); 
    if(req.url.startsWith('/v1/'))return handle(req,res);
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Content-Security-Policy',"default-src 'self';connect-src 'self'; frame-ancestors 'none'");
    if(hosted&&req.url==='/')return res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(releaseHtml());
    if(req.url==='/identity.js'){
      // Only this harness selects synthetic sign-ins. Browser never chooses a role.
      return res.writeHead(200,{'Content-Type':'text/javascript'}).end(
        "export async function initialize(){return {login:async()=>async()=>"+JSON.stringify(ids[actor].token)+",logout:async()=>{}}}");
    }
    return asset(req,res,independent);
  });
  async function check({run,resize,cdp,shot}){
    const find=q=>'document.querySelector('+JSON.stringify(q)+')';
    async function wait(expr){
      for(let i=0;i<100;i++){
        if(await run(expr))return;
        await pause(60);
      }
      throw Error('Timeout '+expr+' '+await run('document.body.innerText.slice(0,340)'));
    }
    const click=q=>run(find(q)+'.click()');
    const fill=(q,value)=>run(find(q)+'.value='+JSON.stringify(value));
    const contains=text=>wait('document.body.innerText.includes('+JSON.stringify(text)+')');
    const form=async (op,values={},index=0)=>{
      const base='document.querySelectorAll(\'form[data-op="'+op+'"]\')['+index+']';
      for(const [key,v] of Object.entries(values))
        await run(base+'.elements.namedItem('+JSON.stringify(key)+').value='+JSON.stringify(v));
      await run(base+'.requestSubmit()');
      await wait('!document.querySelector("[aria-busy]")');
      assert.equal(await run('document.querySelector("#message").textContent'),'Saved.');
    };
    async function login(key){
      if(actor!==key){
        await click('#logout');
        actor=key;
        await cdp('Page.reload',{ignoreCache:true});
        await pause(260);
      }
      await wait('document.querySelector("#start")?.disabled===false');
      if(!independent)await fill('#school','S');
      else assert.equal(await run('!!document.querySelector("#school")'),false);
      await click('#start');
      await wait('document.querySelector("#space").children.length>0');
      if(independent&&await run('!!document.querySelector("#personalize[open]")'))await click('#personalize [data-close]');
      assert.equal(await run('!!document.querySelector("#role")'),false);
      assert.equal(await run('document.documentElement.scrollWidth-document.documentElement.clientWidth'),0);
    }
    await resize(320,740);
    if(hosted){
      const enroll=async key=>{
        await login(key);
        assert.equal(await run('document.querySelectorAll("[name=profile]").length'),1);
        await click('[name=profile][value='+key+']');await click('[name=accept]');
        await form('join',{alias:'Example '+key,profile:key});
        await click('#personalize [data-close]');
        assert.ok(await run('document.querySelector("#assistant").hidden'));
      };
      await enroll('parent');
      await grant('student','student',{adultVerified:false,guardian:ids.parent.uid,guardianConsentVerified:true});
      await enroll('student');
      await form('create',{body:'Just my notes'});
      await form('create',{body:'Share my idea',share:'class'});
      await enroll('teacher');await contains('Share my idea');
      assert.ok(!await run('document.body.textContent.includes("Just my notes")'));
      await form('report',{reason:'Check this'});
      await login('admin');await contains('Reports and decisions');
      await form('review',{decision:'hide',reason:'Initial review'});
      await login('student');await click('[data-page=Safety]');await form('appeal',{reason:'Please review'});
      await login('second');await form('review',{decision:'keep',reason:'Independent review'});
      await login('teacher');await contains('Share my idea');await form('block');
      await click('[data-page=Safety]');await form('unblock');await click('[data-page=Home]');await contains('Share my idea');
      await login('parent');await click('[data-page=Safety]');
      await fill('[data-op=revokePermission] input','REVOKE');await form('revokePermission');
      await login('student');await contains('Access unavailable');
      console.log('Release screens passed approved registration, isolation, report, independent appeal, block and withdrawal on synthetic loopback.');
      return;
    }
    if(independent){
      await wait('document.querySelector(".cover-print img").naturalWidth>0');
      await shot('journal-login');
      await resize(1380,920);await shot('journal-desktop');
      await run('document.querySelector("#people").scrollIntoView()');await shot('journal-portraits');
      assert.ok(await run('[...document.querySelectorAll(".portrait")].every(p=>p.clientWidth>200)'));
      await click('label[for=later]');await contains('Past the table!');
      await run('scrollTo(0,0)');await resize(320,740);
      const join=async(key,profile=key)=>{
        await login(key);
        await click('[name=profile][value='+profile+']');
        assert.ok(await run('document.querySelector("#profile-art").src.endsWith("#'+profile+'")'));
        if(key==='student')await shot('journal-signup');
        await click('[name=accept]');
        await form('join',{alias:'Example '+key,profile});
        if(key!=='student')await click('#personalize [data-close]');
        assert.equal(await run('document.documentElement.scrollWidth-document.documentElement.clientWidth'),0);
      };
      await join('student');
      const panelFits=async()=>assert.ok(await run('document.querySelector("#personalize").scrollWidth<=document.querySelector("#personalize").clientWidth'));
      await shot('journal-setup');await panelFits();
      for(let i=1;i<=7;i++){await click('[data-forward]');await panelFits()}
      await click('[data-step="5"]');await click('[data-field=theme][data-value=Cosmic]');
      await click('[data-save]');await wait('!document.querySelector("[aria-busy]")');
      assert.equal(await run('document.body.dataset.theme'),'Cosmic');
      await click('#assistant');await fill('#byok','test-key-fictional');await click('[data-list]');
      await wait('!!document.querySelector("#models")');await panelFits();
      assert.equal(await run('document.querySelector("#models").options[2].disabled'),true);
      const change=async(q,v,type='change')=>{await fill(q,v);await run(find(q)+'.dispatchEvent(new Event("'+type+'",{bubbles:true}))')};
      await change('#models','test-chat');await change('#question','Example shapes','input');
      await shot('journal-byok');await click('[data-send]');await contains('Try comparing two shapes');
      assert.ok(!await run('document.querySelector("#result b")!==null'));
      await change('#scope','worked','input');
      assert.equal(await run('document.querySelector("#models").options.length'),2);
      await change('#models','test-chat');
      await click('[data-clear]');
      for(const tool of ['Build a plan','Make a game']){
        await change('#tool',tool);await change('#question','Test','input');
        await click('[data-send]');await wait('!!document.querySelector("[data-import]")');
        await click('[data-import]');
        if(tool==='Build a plan'){
          await contains('Try comparing two shapes <b>now</b>');
          await click('[data-remove]');
        }else assert.equal(await run('document.querySelector("[name=notes]").value'),'Moon = Satellite\nSun = Star');
        await click('[data-page=Home]');await click('#assistant');
      }
      await click('[data-disconnect]');await click('#personalize [data-close]');
      assert.ok(!await run('document.body.innerHTML.includes("test-key-fictional")'));
      await run('scrollTo(0,0)');
      await shot('journal-phone');
      const fits=async()=>assert.equal(await run('document.documentElement.scrollWidth-document.documentElement.clientWidth'),0,await run('document.body.innerText.slice(0,250)'));
      const local=async(tag,value)=>{
        await fill('[data-local='+tag+'] input',value);
        await run(find('[data-local='+tag+']')+'.requestSubmit()');
      };
      await click('[data-page=Discover]');await fits();
      const exp=k=>click('[data-exp="'+k+'"]');
      const setExperiment=(k,v)=>change('[data-exfield="'+k+'"]',v,'input');
      await run('scrollTo(0,0)');await shot('journal-flight');
      await exp('launch');assert.ok(!await run('!!document.querySelector(".lab-result")'));
      await setExperiment('angle','30');await setExperiment('guess','32');await exp('launch');
      await setExperiment('angle','60');await setExperiment('guess','31');await exp('launch');
      await contains('Complementary angles');await fits();
      await resize(1280,900);await run('scrollTo(0,0)');await shot('journal-launch');
      await exp('target');
      assert.equal(await run('document.querySelector(".lab-result .eyebrow").textContent'),'Last target · 38 m · Short of the flag');
      await contains('Target · 51 metres');
      await setExperiment('observation','Angles changed height');await exp('flight-note');
      assert.ok(await run('document.querySelector("[name=body]").value.includes("Angles changed height")'));
      assert.equal(await run('document.querySelector("[name=share]").value'),'private');
      await resize(320,740);await click('[data-page=Discover]');await click('[data-room="1"]');
      await exp('mask');await contains('Highlight');await exp('sample');await exp('mask');await fits();
      await exp('review');await exp('hint');await contains('Starts with');
      await setExperiment('response','water');await exp('reveal');await contains('Text match');
      await exp('repeat');await exp('reveal');await exp('known');await contains('Round complete');
      await click('[data-room="2"]');await exp('lock');await exp('spin');await fits();
      assert.equal(await run('document.querySelector(".reels strong").textContent'),'Geometry');
      const project=await run('document.querySelector(".brief h3").textContent');
      await run('scrollTo(0,0)');await shot('journal-mixer');
      await exp('pin');await contains(project);await click('[data-remove]');
      await click('[data-page=Home]');
      await click('[data-play=numbers]');await fits();
      const pickNumber=async n=>run('[...document.querySelectorAll("[data-pick]")].find(b=>b.textContent==="'+n+'").click()');
      await pickNumber(2);await click('[data-opkey="×"]');await pickNumber(3);
      await click('[data-opkey="+"]');await pickNumber(4);await contains('You made 10!');
      await click('[data-do=exit]');await fits();await click('[data-play=words]');
      for(const letter of 'ORBIT')await pickNumber(letter);
      await contains('You found the word!');await fits();
      await click('[data-do=exit]');await click('[data-play=memory]');
      await click('[data-flip="0"]');await click('[data-flip="1"]');await fits();
      assert.equal(await run('document.querySelectorAll(".shown,.matched").length'),2);
      await fill('[name=notes]','apple = red\npear = green');
      await run('document.querySelector("[data-local=deck]").requestSubmit()');
      assert.equal(await run('document.querySelectorAll("[data-flip]").length'),4);
      await click('[data-flip="0"]');await click('[data-flip="1"]');
      await fits();
      await click('[data-do=exit]');await click('[data-play=pixels]');
      await click('[data-do=mirror]');await click('[data-pixel="0"]');
      assert.equal(await run('document.querySelectorAll(".pixel-board .paint1").length'),2);
      await click('[data-do=undo]');await fits();
      assert.equal(await run('document.querySelectorAll(".pixel-board .paint1").length'),0);
      await click('[data-do=gameNote]');
      assert.equal(await run('document.querySelector("[name=category]").value'),'Arts');
      await click('[data-page=Plans]');await local('task','Draw a new icon');await contains('Draw a new icon');
      await local('step','Choose a palette');await click('[data-check]');
      await run('const move=document.querySelector("[data-move]");move.value=1;move.dispatchEvent(new Event("change",{bubbles:true}))');
      assert.ok(await run('document.querySelector(\'[data-lane="1"] input[type=checkbox]\').checked'));
      await fits();await click('[data-taskfocus]');await contains('Draw a new icon');await fits();
      await click('[data-theme=Ocean]');await local('park','Later thought');await contains('Later thought');
      assert.ok(await run('document.querySelector(".focus-steps input").checked'));
      await click('[data-quiet]');await fits();await click('[data-quiet]');
      await fill('#customLength','12');await click('[data-length]');await contains('12:00');
      await click('#toggleTimer');await click('#takeBreak');await contains('Back to focus');
      await click('#takeBreak');await click('#resetTimer');await contains('12:00');
      await click('[data-promote]');await contains('Later thought');await click('[data-page=Focus]');
      await fits();await run('scrollTo(0,0)');await shot('journal-focusphone');
      await resize(1320,950);
      for(const page of ['Home','Plans','Challenges','Focus','Family','Safety']){
        await click('[data-page='+page+']');await run('scrollTo(0,0)');await fits();await shot('space-'+page);
      }
      await resize(320,740);
      await click('[data-page=Focus]');await click('#toggleTimer');await contains('Pause');
      await click('[data-page=Home]');
      assert.equal(await run('document.querySelector("[name=share]").value'),'private');
      await form('create',{body:'Private draft'});
      await click('[data-page=Family]');await form('contact',{email:'parent@example.invalid'});
      await join('parent');await form('respond');
      assert.ok(!await run('document.querySelector("[data-page=Discover]")'));
      await login('student');
      await click('[data-page=Discover]');await click('[data-room="1"]');
      await contains('My cards · 0/30');
      assert.equal(await run('document.querySelector("#recall-source").options[1].textContent'),'Private draft');
      await click('[data-page=Home]');
      assert.equal(await run('document.body.dataset.theme'),'Cosmic');
      const earlier=await run('document.querySelector("[name=previousId]").options[1].value');
      await form('create',{body:'Open progress',share:'both',previousId:earlier,next:'Private rehearsal',ask:'Hint',moment:'Experiment'});
      await click('[data-page="My journey"]');await contains('Open progress');
      await contains('See what changed');await contains('Private rehearsal');
      await fits();await resize(1320,950);await run('scrollTo(0,0)');await shot('space-map');await resize(320,740);
      await click('[data-story]');await contains('How I got here');
      assert.equal(await run('document.querySelectorAll(".story input:checked").length'),1);
      assert.equal(await run('document.querySelector(".story input").checked'),false);
      assert.ok(!await run('document.querySelector(".story").textContent.includes("Private rehearsal")'));
      await cdp('Emulation.setEmulatedMedia',{media:'print'});
      assert.equal(await run('getComputedStyle(document.querySelector(".story article")).display'),'none');
      assert.equal(await run('getComputedStyle(document.querySelector(".work")).display'),'none');
      await cdp('Emulation.setEmulatedMedia',{media:'screen'});
      await click('[data-close]');
      await click('[data-page=Plans]');await click('[data-focus]');
      await contains('Private rehearsal');await click('[data-minutes="5"]');await contains('05:00');
      await fill('#reflection','New private reflection');await run('document.querySelector("#reflection").dispatchEvent(new Event("input",{bubbles:true}))');
      await click('#reflect');
      assert.equal(await run('document.querySelector("[name=body]").value'),'New private reflection');
      assert.equal(await run('document.querySelector("[name=share]").value'),'private');
      await resize(1280,900);await click('[data-page=Home]');await shot('journal-home');
      await resize(1280,900);await join('teacher');
      await click('#assistant');await fill('#byok','test-key-fictional');await click('[data-list]');
      await wait('!!document.querySelector("#tool")');
      assert.equal(await run('document.querySelector("#tool").value'),'Feedback draft');
      assert.ok(!await run('document.querySelector("#preview").textContent.includes("Open progress")'));
      await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
      await wait('!document.querySelector("#personalize").open');
      const absent=async text=>assert.ok(!await run('document.body.textContent.includes('+JSON.stringify(text)+')'));
      await absent('Private draft');await contains('Open progress');
      await absent('Private rehearsal');await click('[data-lens=Requests]');await contains('Open progress');
      await click('[data-request=Hint]');await contains('Open progress');
      await change('[data-find-entry]','unrelated phrase','input');await contains('0 matching attempts');
      await change('[data-find-entry]','progress','input');await contains('1 matching attempts');
      await click('[data-seed="0"]');
      assert.equal(await run('document.querySelector("[data-op=challenge] [name=title]").value'),'Find the missing step');
      await click('[data-page=Focus]');await change('#goal','Example lesson','input');
      await change('[data-prep="0"]','Opening','input');await click('[data-outline]');
      assert.equal(await run('document.querySelector("[data-op=challenge] [name=body]").value'),'Opening');
      await resize(320,740);await fits();await click('[data-page=Home]');await fits();
      await resize(1280,900);await run('scrollTo(0,0)');
      await click('[data-starter]');await shot('journal-teacher');
      await form('reply',{body:'Feed only'});await form('challenge',{title:'Optional',body:'Draw it'});
      await login('parent');await absent('Feed only');await absent('Private draft');
      await click('[data-talk="1"]');await click('[data-draw]');await contains('What feels different');
      await click('[data-lens=Unanswered]');await contains('Open progress');
      assert.ok(await run('document.querySelector(".hearth .link").clientHeight<75'));
      await run('scrollTo(0,0)');await shot('journal-parent');await resize(320,740);await fits();
      await resize(1280,900);
      await absent('Private rehearsal');
      await form('reply',{body:'Family only reply'});
      await login('teacher');await absent('Family only reply');
      await form('report',{reason:'Please review'});
      await join('admin','teacher');await click('[data-page=Safety]');
      await form('review',{decision:'hide',reason:'Review test'});
      await login('student');await click('[data-page=Safety]');await form('appeal',{reason:'Check again'});
      await join('second','student');await click('[data-page=Safety]');
      await form('review',{decision:'keep',reason:'Restored'});
      await login('student');await contains('Open progress');await contains('Draw it');
      await form('helpful');await contains('Open progress');
      await click('[data-page=Family]');await click('[data-do=question]');await fits();
      await click('[data-page=Safety]');await click('[data-look=class]');await contains('Open progress');await fits();
      await click('[data-page=Home]');
      await click('[data-challenge]');
      assert.equal(await run('document.querySelector("[name=share]").value'),'private');
      await form('create',{body:'A private challenge attempt'});
      await click('[data-page=Challenges]');await contains('Visible attempts');
      await click('[data-page=Family]');await form('disconnect');
      await login('parent');await absent('Open progress');
      await login('student');await form('share',{share:'private'},1);
      await login('teacher');await absent('Open progress');
      await click('[data-page=Safety]');await contains('Account controls');await fits();
      await fill('[name=confirmation]','DELETE');
      await run('document.querySelector("[data-op=erase]").requestSubmit()');
      await contains('Bloom profile removed');
      await wait('!document.querySelector("#login").hidden');
      console.log('Open registration, responsive role journeys, focus, private links, feedback, family, review, appeal and withdrawal passed');
      return;
    }
    await login('admin');
    for(const key of ['student','teacher','parent','moderator','second']){
      const index=['student','teacher','parent','moderator'].indexOf(key==='second'?'moderator':key);
      await form('invite',{label:'Roster '+key,email:key+'@example.invalid',
        ...(index<2?{classId:'Group1'}:index===2?{child:ids.student.uid}:{})},index);
      await login(key);
      await contains('Register as');
      assert.ok(await run('[...document.querySelectorAll("input")].every(el=>el.labels.length>0)'));
      await click('[name=accept]');
      await form('register',{alias:'Example '+key});
      await contains('Waiting for school approval');
      await login('admin');
      await form('admit');
    }
    await form('link');
    await resize(320,740);
    await login('student');await contains('Waiting for consent');
    await login('parent');await form('consent');
    await login('student');
    await run('document.querySelector("#space summary").focus()');
    for(const type of ['keyDown','keyUp'])
      await cdp('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:type==='keyDown'?'\r':''});
    await wait('document.querySelector("#space details").open');
    await cdp('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
    await cdp('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
    assert.equal(await run('document.activeElement.name'),'body');
    assert.ok(await run('[...document.querySelectorAll("textarea,select,input")].every(el=>el.labels.length>0)'));
    const ax=await cdp('Accessibility.getFullAXTree');
    assert.ok(ax.nodes.some(n=>n.role.value==='textbox'&&n.name?.value.includes('What did you try')));
    assert.equal(await run('document.querySelector("[name=share]").value'),'private');
    await form('create',{body:'Private planning'});
    const earlier=await run('document.querySelector("[name=previousId]").options[1].value');
    await form('create',{body:'New approach',share:'both',previousId:earlier});
    assert.equal(await run('document.documentElement.scrollWidth-document.documentElement.clientWidth'),0);
    await shot('connected');
    await resize(1280,900);
    await login('teacher');await contains('New approach');
    assert.ok(!await run('document.body.textContent.includes("Private planning")'));
    await form('reply',{body:'Class feedback only'});
    await form('challenge',{title:'Try a diagram',body:'Sketch an equation'});
    await login('parent');
    assert.ok(!await run('document.body.textContent.includes("Class feedback only")'));
    await form('reply',{body:'Family reply only'});
    await login('student');
    for(const text of ['Family reply only','Class feedback only','Try a diagram'])
      assert.ok(await run('document.body.textContent.includes('+JSON.stringify(text)+')'));
    await login('teacher');
    assert.ok(!await run('document.body.textContent.includes("Family reply only")'));
    await form('report',{reason:'Check this example'});
    await login('moderator');await form('review',{decision:'hide',reason:'Please clarify'});
    await login('student');await form('appeal',{reason:'Please reconsider'});
    await login('moderator');await contains('Another reviewer');
    await login('second');await form('review',{decision:'keep',reason:'Resolved'});
    await login('student');await form('share',{share:'class'});
    await login('parent');await contains('No attempts');
    await form('consent');
    await login('student');await contains('Waiting for consent');
    await cdp('Network.enable');
    await cdp('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:-1,uploadThroughput:-1});
    await contains('Offline.');
    assert.equal(await run('document.querySelector("#profile").innerText'),'');
    await cdp('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
    await click('#retry');await contains('Waiting for consent');
    console.log('Connected Chrome passed roster, consent, private links, replies, challenge, separate appeal reviewers, unshare and withdrawal at 320 and 1280px');
  }
  return {server,check,close:env.close};
}
