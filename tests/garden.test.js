import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../sites/bloom-garden/dist/server/index.js';
const origin='https://bloom-learning-garden.purelute1025.chatgpt.site';
const env={BLOOM_DATABASE_SESSION:'fixture',BLOOM_WEB_KEY:'fixture',BLOOM_APP_ID:'fixture'};
test('no configuration disables sign-in and API',async()=>{
 assert.equal((await worker.fetch(new Request(origin+'/web-app'),{})).status,503);
 assert.equal((await worker.fetch(new Request(origin+'/v1/bloom/view'),{})).status,503);
});
function fakeFirebase(t){
 let room=null;
 const controls={conflict:false,revoked:false};
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  if(url.includes('accounts:lookup')){
   const token=JSON.parse(options.body).idToken;
   const {sub,email}=JSON.parse(Buffer.from(token.split('.')[1],'base64url'));
   return Response.json({users:[{localId:sub,email,emailVerified:true,validSince:controls.revoked?'9999999999':'1'}]});
  }
  if(url.includes('securetoken.googleapis.com'))return Response.json({id_token:'a.b.c'});
  assert.ok(url.includes('bloomDemoV1.json?auth='));
  if(options.method==='PUT'){
    assert.equal(options.headers['if-match'],'fixture');
    if(controls.conflict)return new Response(null,{status:412});
    room=JSON.parse(options.body);
    assert.ok(!room.reviewers);
  }
  return Response.json(room,{headers:{etag:'fixture'}});
 });
 const p='learning-journey-93f5f';
 async function call(uid,input={},status=200,from=origin){
  const claims={aud:p,sub:uid,email:uid==='owner'?'arindamsrivastava0704@gmail.com':uid+'@example.invalid',email_verified:true,
   iss:'https://securetoken.google.com/'+p,firebase:{sign_in_provider:'google.com'},exp:Math.floor(Date.now()/1000)+600,auth_time:Math.floor(Date.now()/1000)};
  const op=input.op==='join'?'registration':input.op?'command':'view';
  const token='a.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.b';
  const res=await worker.fetch(new Request(origin+'/v1/bloom/'+op,{method:'POST',headers:{origin:from,'content-type':'application/json','x-bloom-id':token},
   body:JSON.stringify(op==='command'?{version:room.version,requestId:crypto.randomUUID(),...input}:input)}),env);
  const data=await res.json();
  assert.equal(res.status,status,uid+' '+input.op+' '+JSON.stringify(data.error)+' '+res.status);
  return data.data;
 }
 return {call,controls,snapshot:()=>structuredClone(room)};
}

test('worker with fake Firebase REST endpoints isolates work and checks solo review, appeal and contention',async t=>{
 const {call,controls,snapshot}=fakeFirebase(t);
 await call('a',{},403,'https://example.invalid');
 for(const [uid,profile] of [['a','student'],['b','teacher'],['owner','teacher'],['c','moderator']]){
  await call(uid,{op:'join',profile,alias:uid,accept:true,notice:'demo-1'},profile==='moderator'?422:200);
 }
 await call('a',{op:'create',body:'Paper fold',category:'Projects'});
 assert.equal((await call('b')).posts.length,0);
 const post=snapshot().posts[0].id;
 controls.conflict=true;await call('a',{op:'share',post,share:'class'},409);controls.conflict=false;
 await call('a',{op:'share',post,share:'class'});
 await call('b',{op:'report',post,reason:'Please check'});
 const caseId=snapshot().reports[0].id;
 const review={op:'review',caseId,decision:'hide',reason:'Test'};
 await call('b',review,403);await call('owner',review);
 await call('a',{op:'appeal',caseId,reason:'Please reconsider'});
 await call('owner',{...review,decision:'keep'});
 assert.equal(snapshot().reports[0].status,'resolved');
 controls.revoked=true;await call('a',{},401);
});

test('worker binds invitations to the intended parent and separates family and class replies across relinking',async t=>{
 const {call,snapshot}=fakeFirebase(t);
 for(const [uid,profile] of [['learner','student'],['coach','teacher'],['first','parent'],['second','parent']]){
  await call(uid,{op:'join',profile,alias:uid,accept:true,notice:'demo-1'});
 }
 const invite=async uid=>{
  await call('learner',{op:'contact',email:uid+'@example.invalid'});
  const {requests}=await call(uid);
  assert.equal(requests.length,1);
  return {op:'respond',entry:requests[0].entry,enable:true};
 };
 const request=await invite('first');
 assert.deepEqual((await call('second')).requests,[]);
 const before=snapshot();
 await call('second',request,403);
 assert.deepEqual(snapshot(),before);
 await call('first',request);
 const created=await call('learner',{op:'create',category:'Arts',body:'Practice sketch'});
 const post=created.posts[0].id;
 assert.equal((await call('first')).posts.length,0);
 await call('learner',{op:'share',share:'both',post});
 const family={op:'reply',post,thread:'parent',body:'Family note'};
 const feedback={op:'reply',post,thread:'class',body:'Class note'};
 await call('coach',family,403);
 await call('first',feedback,403);
 await call('second',family,403);
 await call('first',family);
 await call('coach',feedback);
 async function checkThreads(uid,classNotes,familyNotes){
  const {posts}=await call(uid);
  assert.equal(posts.length,1);
  assert.deepEqual(posts[0].comments.class.map(c=>c.body),classNotes);
  assert.deepEqual(posts[0].comments.parent.map(c=>c.body),familyNotes);
 }
 await checkThreads('coach',[feedback.body],[]);
 await checkThreads('first',[],[family.body]);
 await checkThreads('learner',[feedback.body],[family.body]);
 await call('first',{op:'disconnect'});
 assert.equal((await call('first')).posts.length,0);
 await call('first',family,403);
 await call('second',await invite('second'));
 assert.equal((await call('second')).posts.length,0);
 await call('learner',{op:'share',share:'both',post});
 await checkThreads('second',[],[]);
 await checkThreads('learner',[feedback.body],[]);
 await checkThreads('coach',[feedback.body],[]);
 assert.equal((await call('first')).posts.length,0);
 await call('first',family,403);
});
