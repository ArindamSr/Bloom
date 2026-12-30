import {createServer,request} from 'node:http';
import {once} from 'node:events';
import assert from 'node:assert/strict';
import {createTrustedHandler,sweepExpiredCases} from '../trusted-http.js';
import {provision,staffed,initializeCommunity,changeAccess} from '../release.js';
import {serveConnected} from '../connected-server.js';

export async function exerciseRelease(env){
  const origin='https://bloom.example.invalid',notice='a'.repeat(64);
  const ref=env.db.ref('rooms/bloom');
  const ids={};
  for(const k of ['learner','guardian','educator','visitor','reports','appeals','another'])ids[k]=await env.signIn(k);
  await ref.remove();
  await initializeCommunity(env.db,notice);
  await assert.rejects(initializeCommunity(env.db,notice));
  const enable=async()=>changeAccess(env.store,{version:(await ref.get()).val().version,notice,enabled:true,registrationOpen:true});
  await assert.rejects(enable());
  const policy={version:notice,notice:'Fictional notice'};
  const handle=createTrustedHandler({...env,origin,release:notice,independent:true});
  const site=serveConnected({origin,independent:true,policy,authDomain:'example.invalid'}, {handle});
  const server=createServer(site.handle).listen(0,'127.0.0.1');
  await once(server,'listening');
  function call(k,op='view',body={},headers={}){
    return new Promise((resolve,reject)=>{
      const req=request({hostname:'127.0.0.1',port:server.address().port,path:'/v1/bloom/'+op,method:'POST',
        headers:{host:new URL(origin).host,origin,'content-type':'application/json',authorization:'Bearer '+ids[k].token,...headers}},res=>{
        let text='';
        res.on('data',c=>text+=c);
        res.on('end',()=>resolve({status:res.statusCode,...JSON.parse(text)}));
      });
      req.on('error',reject);req.end(JSON.stringify(body));
    });
  }
  const grant=(k,profile,extra={})=>provision(env,{uid:ids[k].uid,email:k+'@example.invalid',profile,notice,
    adultVerified:true,cohort:'group1',expires:Date.now()+3600000,...extra});
  const join=(k,profile)=>call(k,'registration',{op:'join',profile,notice,alias:k,accept:true});
  const act=async(k,op,params={})=>call(k,'command',{op,version:(await ref.get()).val().version,requestId:crypto.randomUUID(),...params});
  try{
    assert.equal((await call('visitor')).status,403);
    assert.equal((await call('visitor','view',{},{origin:'https://unrelated.example.invalid'})).status,403);
    assert.equal((await call('visitor','ai')).status,404);
    await assert.rejects(grant('visitor','teacher'));
    await assert.rejects(grant('reports','moderator',{duty:'initial',email:'another@example.invalid'}));
    await grant('guardian','parent');
    assert.equal((await join('guardian','parent')).status,403);
    await grant('reports','moderator',{duty:'initial'});
    await grant('appeals','moderator',{duty:'appeal'});
    assert.ok(staffed((await ref.get()).val()));
    await enable();
    assert.equal((await join('guardian','teacher')).status,403);
    assert.equal((await join('guardian','parent')).status,200);
    await assert.rejects(grant('learner','student',{adultVerified:false,guardian:ids.guardian.uid}));
    await grant('learner','student',{adultVerified:false,guardian:ids.guardian.uid,guardianConsentVerified:true});
    await assert.rejects(grant('another','student'));
    await grant('educator','teacher',{educatorVerified:true});
    assert.equal((await join('learner','student')).status,200);
    assert.equal((await join('educator','teacher')).status,200);
    assert.equal((await act('learner','contact',{email:'another@example.invalid'})).status,403);
    await act('learner','contact',{email:'guardian@example.invalid'});
    const entry=(await call('guardian')).data.requests[0].entry;
    assert.equal((await act('guardian','respond',{entry,enable:true})).status,200);
    const post=(await act('learner','create',{category:'Arts',body:'Painting',share:'both'})).data.posts[0].id;
    const start=Date.now();
    const burst=await Promise.all(Array.from({length:12},(_,i)=>call(i%2?'guardian':'educator')));
    assert.ok(burst.every(r=>r.status===200&&r.data.posts.length===1));
    console.log('Emulator only, 12 parallel reads in '+(Date.now()-start)+' ms');
    const update={op:'create',body:'Private practice',category:'Arts',version:(await ref.get()).val().version};
    const batch=[{...update,requestId:crypto.randomUUID()},{...update,requestId:crypto.randomUUID()}];
    const writes=await Promise.all(batch.map(c=>call('learner','command',c)));
    assert.deepEqual(writes.map(x=>x.status).sort(),[200,409]);
    assert.equal((await call('learner','command',batch[writes.findIndex(x=>x.status===200)])).status,200);
    assert.equal((await call('learner')).data.posts.length,2);
    const quota=ref.child('quotas/'+ids.educator.uid);
    await quota.set({count:30,until:Date.now()+60000});
    assert.equal((await act('educator','reply',{post,thread:'class',body:'Limited'})).status,429);
    await quota.remove();
    assert.equal((await call('guardian')).data.posts.length,1);
    assert.equal((await call('appeals')).data.posts.length,0);
    await act('educator','report',{post,reason:'Check it'});
    const caseId=(await call('reports')).data.reports[0].id;
    const review={caseId,decision:'hide',reason:'Review'};
    assert.equal((await act('appeals','review',review)).status,403);
    assert.equal((await act('reports','review',review)).status,200);
    assert.equal((await act('learner','appeal',{caseId,reason:'Please reconsider'})).status,200);
    assert.equal((await act('reports','review',review)).status,403);
    assert.equal((await act('appeals','review',{...review,decision:'keep'})).status,200);
    const blocked=await act('educator','block',{post});
    assert.equal(blocked.data.posts.length,0);
    assert.equal((await act('educator','reply',{post,thread:'class',body:'No'})).status,403);
    assert.equal((await act('educator','unblock',{entry:blocked.data.blockedUsers[0].key})).data.posts.length,1);
    const permission=(await call('guardian')).data.permissions[0].entry;
    assert.equal((await act('guardian','revokePermission',{entry:permission})).status,200);
    assert.equal((await call('learner')).status,403);
    assert.equal((await call('educator')).data.posts.length,0);
    assert.equal((await call('guardian')).data.posts.length,0);
    assert.ok((await ref.get()).val().posts.some(p=>p.id===post&&!p.classId&&!p.guardian));
    assert.equal((await act('educator','erase',{confirmation:'bad'})).status,422);
    assert.equal((await act('educator','erase',{confirmation:'DELETE'})).data.erased,true);
    assert.equal((await call('educator')).status,403);
    await sweepExpiredCases(env.store,'bloom',Date.now()+8*86400000,notice);
    const out=(await ref.get()).val();
    assert.ok(!out.members[ids.educator.uid]&&!out.reports);
    const restore=env.db.ref('rooms/isolated-restore');
    await restore.set(JSON.parse(JSON.stringify(out)));
    const recovered=await env.store.read('isolated-restore');
    assert.deepEqual(recovered,out);
    assert.ok(!recovered.permissions[ids.learner.uid].enabled&&!recovered.grants[ids.educator.uid]);
    assert.equal((await call('guardian')).data.posts.length,0);
    await restore.remove();
    await ref.child('mode').set('open-local');
    assert.equal((await call('guardian')).status,403);
  }finally{server.closeAllConnections();server.close()}
}
