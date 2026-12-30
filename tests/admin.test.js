import {test,before,after} from 'node:test';
import {createServer} from 'node:http';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {runtime} from './admin-runtime.js';
import {temporaryRoom} from '../google-local.js';
import {bootstrapSchool,productionBoundary,stageAdmission} from '../admin-sdk.js';
import {createTrustedHandler,sweepExpiredCases} from '../trusted-http.js';

let env,server,origin;
before(async()=>{
  env=await runtime();
  let handle;
  server=createServer((req,res)=>handle(req,res)).listen(0,'127.0.0.1');
  await once(server,'listening');
  origin='http://127.0.0.1:'+server.address().port;
  handle=createTrustedHandler({...env,origin});
});
after(async()=>{server?.close();await env?.close()});
async function api(who,cmd,school='S'){
  const r=await fetch(origin+'/v1/schools/'+school+'/'+(cmd?['register','withdraw'].includes(cmd.op)?'registration':'command':'view'),{
    method:'POST',headers:{'content-type':'application/json',origin,authorization:'Bearer '+who.token},
    body:JSON.stringify(cmd||{})});
  return {status:r.status,...await r.json()};
}
test('production refuses emulator environment and malformed tokens fail closed',async()=>{
  assert.throws(()=>productionBoundary(),/override/);
  assert.equal((await api({token:'invalid'})).status,401);
});
test('Admin verifies emulator Google identity, checks disabled and revoked users',async()=>{
  const a=await env.signIn('revocation');
  const claims=await env.verifier.verifyIdToken(a.token,true);
  assert.equal(claims.uid,a.uid);
  assert.equal((await api(a)).status,403);
  await env.auth.updateUser(a.uid,{disabled:true});
  assert.equal((await api(a)).status,401);
  await env.auth.updateUser(a.uid,{disabled:false});
  await new Promise(resolve=>setTimeout(resolve,1100));
  await env.auth.revokeRefreshTokens(a.uid);
  assert.equal((await api(a)).status,401);
});
test('Admin database transactions use current policy, replay once and reject races',async()=>{
  const a=await env.signIn('alice'),b=await env.signIn('bob');
  const room=env.db.ref('rooms/S');
  await room.set({version:1,members:{[a.uid]:{active:true,role:'student',alias:'Alice',guardian:'g'},
    g:{active:true,role:'parent',child:a.uid,alias:'Guardian'},
    [b.uid]:{active:true,role:'student',alias:'Bob'}},consent:{[a.uid]:true},
    guardians:{[a.uid]:{g:true}},noticeVersion:'v1',consentLog:{[a.uid]:{notice:'v1',guardian:'g',granted:true}}});
  assert.equal((await api(a)).status,200);
  assert.equal((await api(a,null,'Other')).status,403);
  const cmd={op:'create',version:1,requestId:'one',body:'My private work',category:'Arts'};
  assert.equal((await api(a,{...cmd,role:'admin'})).status,422);
  const result=await api(a,cmd);
  assert.equal(result.status,200,result.error);
  assert.equal(result.data.posts[0].share,'private');
  assert.equal((await api(b)).data.posts.length,0);
  assert.equal((await api(a,cmd)).data.version,2);
  const both=await Promise.all(['two','three'].map(requestId=>api(a,{...cmd,requestId,version:2})));
  assert.deepEqual(both.map(x=>x.status).sort(),[200,409]);
  assert.equal((await api(a)).data.posts.length,2);
  await room.child('consent/'+a.uid).set(false);
  assert.equal((await api(a,{...cmd,requestId:'four',version:3})).status,403);
  await room.child('members/'+a.uid+'/active').set(false);
  assert.equal((await api(a)).status,403);
});
test('time-bound verified roster, linkage, notice, moderator separation and suspension',async()=>{
  const school='Group';
  const admin=await env.signIn('registrar'), learner=await env.signIn('learner'), guardian=await env.signIn('guardian');
  const room=env.db.ref('rooms/'+school);
  await room.set({version:1,noticeVersion:'n1',members:{[admin.uid]:{role:'admin',active:true,alias:'Staff'}}});
  const entry={uid:learner.uid,alias:'Learner',role:'student',classId:'A',expires:Date.now()+60000};
  const act=async(who,op,params)=>{
    const {version}=(await room.get()).val();
    return api(who,{op,requestId:'v'+version,version,...params},school);
  };
  await assert.rejects(stageAdmission(env,school,'bad',{...entry,role:'admin'}));
  await assert.rejects(stageAdmission(env,school,'old',{...entry,expires:1}));
  await stageAdmission(env,school,'learn',entry);
  assert.equal((await act(learner,'admit',{entry:'learn'})).status,403);
  assert.equal((await act(admin,'admit',{entry:'learn'})).status,200);
  assert.equal((await act(admin,'admit',{entry:'learn'})).status,403);
  await stageAdmission(env,school,'family',{uid:guardian.uid,alias:'Family',role:'parent',child:learner.uid,expires:entry.expires});
  assert.equal((await act(admin,'admit',{entry:'family'})).status,200);
  assert.equal((await act(guardian,'consent',{enable:true,notice:'n1'})).status,403);
  assert.equal((await act(admin,'link',{child:learner.uid,enable:true})).status,200);
  assert.equal((await act(guardian,'consent',{enable:true,notice:'old'})).status,409);
  assert.equal((await act(guardian,'consent',{enable:true,notice:'n1'})).status,200);
  const create=await act(learner,'create',{body:'Work',category:'Arts',share:'both'});
  const post=create.data.posts[0].id;
  assert.equal((await api(guardian,null,school)).data.posts.length,1);
  await room.child('noticeVersion').set('n2');
  assert.equal((await api(learner,null,school)).data.blocked,true);
  assert.equal((await act(guardian,'consent',{enable:true,notice:'n2'})).status,200);
  assert.equal((await api(guardian,null,school)).data.posts.length,0);
  assert.equal((await act(learner,'share',{post,share:'both'})).status,200);
  const mod=await env.signIn('firstreview');
  await stageAdmission(env,school,'mod',{uid:mod.uid,alias:'Reviewer',role:'moderator',expires:entry.expires});
  await act(admin,'admit',{entry:'mod'});
  const caseId=(await act(guardian,'report',{post,reason:'Test'})).data.reports[0].id;
  assert.equal((await act(mod,'review',{caseId,decision:'hide',reason:'Test'})).status,200);
  assert.equal((await act(learner,'appeal',{caseId,reason:'Reconsider'})).status,200);
  assert.equal((await act(mod,'review',{caseId,decision:'keep',reason:'Test'})).status,403);
  assert.equal((await act(learner,'suspend',{account:admin.uid})).status,403);
  assert.equal((await act(admin,'suspend',{account:guardian.uid})).status,200);
  assert.equal((await api(guardian,null,school)).status,403);
  assert.equal((await api(learner,null,school)).data.blocked,true);
  await room.child('noticeVersion').remove();
  assert.equal((await api(admin,null,school)).status,503);
});
test('verified invitation, isolation, cancellation, withdrawal, replay and account recheck',async()=>{
  const school='Register',room=env.db.ref('rooms/'+school);
  const admin=await env.signIn('office'),a=await env.signIn('join'),b=await env.signIn('other');
  const initial={uid:admin.uid,alias:'Office',noticeVersion:'n',email:'office@example.invalid'};
  await assert.rejects(bootstrapSchool(env,school,{...initial,uid:a.uid}));
  await bootstrapSchool(env,school,initial);
  await assert.rejects(bootstrapSchool(env,school,initial));
  const act=async(who,params)=>api(who,{version:(await room.get()).val().version,requestId:crypto.randomUUID(),...params},school);
  const invite={op:'invite',assignment:'student',label:'School reference',email:'join@example.invalid',classId:'A'};
  assert.equal((await act(a,invite)).status,403);
  assert.equal((await act(admin,{...invite,assignment:'admin'})).status,422);
  assert.equal((await act(admin,invite)).status,200);
  assert.equal((await act(admin,invite)).status,409);
  const application=async()=>{
    const info=(await api(a,null,school)).data;
    assert.deepEqual(Object.keys(info),['registration']);
    return {op:'register',entry:info.registration.entry,notice:'n',alias:'Applicant',accept:true};
  };
  const form=await application();
  assert.equal((await api(b,form,school)).status,403);
  assert.equal((await api(a,form,'Other')).status,403);
  assert.equal((await api(a,{...form,role:'teacher'},school)).status,422);
  assert.equal((await api(a,{...form,accept:false},school)).status,422);
  assert.equal((await api(a,{...form,notice:'old'},school)).status,409);
  await act(admin,{op:'cancel',entry:form.entry});
  assert.equal((await api(a,form,school)).status,403);
  await act(admin,invite);
  const again=await application();
  assert.equal((await api(a,form,school)).status,409);
  for(let i=0;i<2;i++)assert.equal((await api(a,again,school)).data.registration.pending,true);
  assert.equal((await act(a,{op:'create',category:'Arts',body:'No access'})).status,403);
  assert.equal((await api(a,{op:'withdraw',notice:'n',entry:again.entry},school)).data.withdrawn,true);
  assert.equal((await act(admin,{op:'admit',entry:again.entry})).status,403);
  await act(admin,invite);
  const last=await application();
  await api(a,last,school);
  await env.auth.updateUser(a.uid,{disabled:true});
  assert.equal((await act(admin,{op:'admit',entry:last.entry})).status,403);
  await env.auth.updateUser(a.uid,{disabled:false});
  assert.equal((await act(admin,{op:'admit',entry:last.entry})).status,200);
  assert.equal((await api(a,null,school)).data.blocked,true);
  await act(admin,{...invite,email:'other@example.invalid'});
  const pending=(await api(b,null,school)).data.registration;
  await room.child('invitations/'+pending.entry+'/expires').set(Date.now()-1);
  assert.equal((await api(b,null,school)).status,403);
  assert.equal(await sweepExpiredCases(env.store,school),1);
  assert.equal(await sweepExpiredCases(env.store,school),0);
});
test('separate identity project and temporary school only accept the selected administrator',async()=>{
  const admin=await env.signIn('localoffice'),other=await env.signIn('localother');
  const host=process.env.FIREBASE_DATABASE_EMULATOR_HOST;
  const deps=await temporaryRoom(env.auth.app,Number(host.split(':')[1]),()=>assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST),
    {uid:admin.uid,email:'localoffice@example.invalid'});
  try{
    const claims=await deps.verifier.verifyIdToken(admin.token,true);
    const room=await deps.store.read('TEST');
    assert.equal(room.members[claims.uid].role,'admin');
    assert.equal(room.members[other.uid],undefined);
    assert.equal((await env.db.ref('rooms/TEST').get()).exists(),false);
    await assert.rejects(temporaryRoom(env.auth.app,1,()=>{},{uid:other.uid,email:'localother@example.invalid'}));
  }finally{await deps.close()}
});
test('open mode is isolated from school access and forbids staff elevation and private reads',async()=>{
  const host=process.env.FIREBASE_DATABASE_EMULATOR_HOST;
  const a=await env.signIn('openlearner'),b=await env.signIn('openteacher');
  const deps=await temporaryRoom(env.auth.app,Number(host.split(':')[1]),()=>assert.ok(process.env.FIREBASE_AUTH_EMULATOR_HOST),
    {uid:a.uid,email:'openlearner@example.invalid'},true);
  let handle;
  const site=createServer((req,res)=>handle(req,res)).listen(0,'127.0.0.1');
  await once(site,'listening');
  const url='http://127.0.0.1:'+site.address().port;
  let forwarded=0;
  handle=createTrustedHandler({...deps,origin:url,independent:true,gateway:async()=>{forwarded++;return {models:[]}}});
  async function send(actor,path,data={}){
    const res=await fetch(url+'/v1/'+path,{method:'POST',headers:{'x-bloom-key':'fictional-test',origin:url,'content-type':'application/json',authorization:'Bearer '+actor.token},body:JSON.stringify(data)});
    return {status:res.status,...await res.json()};
  }
  const join=(who,profile,extra={})=>send(who,'bloom/registration',{op:'join',notice:'adult-test-1',profile,alias:'Member',accept:true,...extra});
  const act=async(who,op,extra)=>send(who,'bloom/command',{op,version:(await deps.store.read('bloom')).version,requestId:crypto.randomUUID(),...extra});
  try{
    assert.equal((await send(b,'schools/S/view')).status,404);
    assert.equal((await send(b,'bloom/ai',{op:'models',provider:'openai'})).status,403);
    assert.equal(forwarded,0);
    assert.equal((await join(b,'admin')).status,422);
    assert.equal((await join(b,'moderator')).status,422);
    assert.equal((await join(b,'teacher',{reviewer:true})).status,422);
    assert.equal((await join(b,'teacher')).data.reviewer,false);
    assert.equal((await join(b,'student')).status,409);
    await join(a,'student');
    assert.equal((await send(b,'bloom/ai',{op:'models',provider:'openai'})).status,200);
    assert.equal(forwarded,1);
    const personalize=p=>act(a,'personalize',{settings:JSON.stringify({widgets:'Activities',...p})});
    assert.equal((await personalize({apiKey:'forbidden'})).status,422);
    assert.equal((await personalize({theme:'Ocean'})).data.preferences.theme,'Ocean');
    assert.ok(!(await send(b,'bloom/view')).data.preferences);
    assert.ok(!(await act(a,'forget',{})).data.preferences);
    const post=(await act(a,'create',{category:'Arts',body:'Only me'})).data.posts[0].id;
    assert.equal((await send(b,'bloom/view')).data.posts.length,0);
    assert.equal((await act(b,'reply',{post,thread:'class',body:'Forged'})).status,403);
    assert.equal((await act(b,'link',{child:a.uid,enable:true})).status,403);
    assert.equal((await act(b,'suspend',{account:a.uid})).status,403);
    assert.equal((await act(b,'respond',{entry:'fake',enable:true})).status,403);
    assert.equal((await act(b,'plan',{post,next:'forged'})).status,403);
    assert.equal((await act(a,'create',{body:'bad',category:'Arts',ask:'secret'})).status,422);
    assert.equal((await act(a,'create',{body:'bad',category:'Arts',challengeId:'missing'})).status,403);
    const progress=(await act(a,'create',{category:'Arts',body:'Second try',previousId:post,share:'class',
      moment:'Experiment',ask:'Question',next:'Only for my eyes'})).data.posts.at(-1);
    assert.equal(progress.next,'Only for my eyes');
    const visible=(await send(b,'bloom/view')).data.posts[0];
    assert.equal(visible.previousId,null);
    assert.equal(visible.ask,'Question');
    assert.ok(!Object.hasOwn(visible,'next'));
    const reply=(await act(b,'reply',{post:progress.id,thread:'class',body:'Which part?'})).data.posts[0].comments.class[0];
    const marker={post:progress.id,thread:'class',commentId:reply.id,enable:true};
    assert.equal((await act(b,'helpful',marker)).status,403);
    assert.equal((await act(a,'helpful',{...marker,thread:'parent'})).status,403);
    assert.equal((await act(a,'helpful',marker)).status,200);
    assert.equal((await send(b,'bloom/view')).data.posts[0].comments.class[0].helpful,true);
    await act(a,'share',{post:progress.id,share:'private'});
    assert.equal((await act(a,'helpful',marker)).status,403);
  }finally{site.close();await deps.close()}
});
test('independent HTTPS policy on loopback with emulated Google accounts and RTDB',async()=>{
  const {exerciseRelease}=await import('./release-flow.js');
  await exerciseRelease(env);
});
test('database disconnect fails closed even after a successful read',async()=>{
  const a=await env.signIn('disconnect');
  await env.db.ref('rooms/Network').set({version:1,noticeVersion:'one',
    members:{[a.uid]:{role:'admin',active:true,alias:'Operator'}}});
  assert.equal((await api(a,null,'Network')).status,200);
  env.db.goOffline();
  try{assert.equal((await api(a,null,'Network')).status,503)}
  finally{env.db.goOnline()}
});
