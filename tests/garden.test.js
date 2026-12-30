import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../sites/bloom-garden/dist/server/index.js';
const origin='https://bloom-learning-garden.purelute1025.chatgpt.site';
const env={BLOOM_DATABASE_SESSION:'fixture',BLOOM_WEB_KEY:'fixture',BLOOM_APP_ID:'fixture'};
test('no configuration disables sign-in and API',async()=>{
 assert.equal((await worker.fetch(new Request(origin+'/web-app'),{})).status,503);
 assert.equal((await worker.fetch(new Request(origin+'/v1/bloom/view'),{})).status,503);
});
test('worker with fake Firebase REST endpoints isolates work and checks solo review, appeal and contention',async t=>{
 let room=null,conflict=false,revoked=false;
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  if(url.includes('accounts:lookup')){
   const token=JSON.parse(options.body).idToken;
   const {sub,email}=JSON.parse(Buffer.from(token.split('.')[1],'base64url'));
   return Response.json({users:[{localId:sub,email,emailVerified:true,validSince:revoked?'9999999999':'1'}]});
  }
  if(url.includes('securetoken.googleapis.com'))return Response.json({id_token:'a.b.c'});
  assert.ok(url.includes('bloomDemoV1.json?auth='));
  if(options.method==='PUT'){
    assert.equal(options.headers['if-match'],'fixture');
    if(conflict)return new Response(null,{status:412});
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
 await call('a',{},403,'https://example.invalid');
 for(const [uid,profile] of [['a','student'],['b','teacher'],['owner','teacher'],['c','moderator']]){
  await call(uid,{op:'join',profile,alias:uid,accept:true,notice:'demo-1'},profile==='moderator'?422:200);
 }
 await call('a',{op:'create',body:'Paper fold',category:'Projects'});
 assert.equal((await call('b')).posts.length,0);
 const post=room.posts[0].id;
 conflict=true;await call('a',{op:'share',post,share:'class'},409);conflict=false;
 await call('a',{op:'share',post,share:'class'});
 await call('b',{op:'report',post,reason:'Please check'});
 const caseId=room.reports[0].id;
 const review={op:'review',caseId,decision:'hide',reason:'Test'};
 await call('b',review,403);await call('owner',review);
 await call('a',{op:'appeal',caseId,reason:'Please reconsider'});
 await call('owner',{...review,decision:'keep'});
 assert.equal(room.reports[0].status,'resolved');
 revoked=true;await call('a',{},401);
});
