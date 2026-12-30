import {test} from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {command,view,verifiedCommunity} from '../community.js';
import {labServer,seed,storeFor} from '../lab.js';

const day=86400000;
const change=(s,u,op,args={},time=500)=>command(s,u,{op,...args,version:s.version,requestId:randomUUID()},time);
const encoded=(s,u,time=501)=>JSON.stringify(view(s,u,time));
test('cross-class, cross-child, cross-school and forged access',async()=>{
  const s=seed();
  assert.doesNotMatch(encoded(s,'h'),/train routes|I’m glad/);
  assert.doesNotMatch(encoded(s,'other'),/train routes|Try a different way/);
  assert.doesNotMatch(encoded(s,'t'),/I’m glad|shade for our/);
  assert.doesNotMatch(encoded(s,'g'),/study group tomorrow/);
  for(const [actor,op,fields] of [
    ['outside','create',{}],['a','challenge',{title:'fake'}],['t','review',{caseId:'r1',decision:'hide'}],
    ['a','link',{child:'a',enable:true}],['g','consent',{child:'b',enable:true}],['h','reply',{post:'p3',thread:'parent',body:'x'}],
    ['t','reply',{post:'p3',thread:'parent',body:'x'}],['other','reply',{post:'p3',thread:'class',body:'x'}],
    ['a','delete',{post:'p2'}],['a','create',{body:'x',category:'Arts',role:'teacher'}],
    ['a','create',{body:'x',category:'Arts',previousId:'p2'}],['a','create',{body:'',category:'Studies'}],
    ['a','report',{post:'p4',reason:'fake'}]
  ])assert.throws(()=>change(s,actor,op,fields));
  const host={auth:{verifyIdToken:async()=>({uid:'a'})},db:{ref:path=>({get:async()=>({exists:()=>true,val:()=>path==='rooms/S'?s:{members:{}}})})}};
  await assert.rejects(verifiedCommunity(host,'mock','other'));
  await assert.rejects(verifiedCommunity(host,'mock','../S'));
  assert.equal((await verifiedCommunity(host,'mock','S')).role,'student');
});

test('removed class comment keeps a restricted pending case with bounded lifetime',()=>{
  let s=change(seed(),'a','report',{post:'p3',commentId:'c2',reason:'private reviewer note'});
  const id=s.reports.at(-1).id;
  s=change(s,'a','share',{post:'p3',share:'parent'});
  assert.equal(s.reports.at(-1).snapshot,undefined);
  assert.equal(s.reports.at(-1).status,'pending');
  assert.match(encoded(s,'mod'),/private reviewer note/);
  s=change(s,'a','share',{post:'p3',share:'both'});
  for(const user of ['t','a','b','g','m','mod'])assert.doesNotMatch(encoded(s,user),/study group tomorrow/);
  assert.doesNotMatch(encoded(s,'a'),/private reviewer note/);
  assert.doesNotMatch(encoded(s,'mod',501+7*day),/private reviewer note/);
  const done=change(s,'mod','review',{caseId:id,decision:'keep',reason:'Reviewed'});
  assert.doesNotMatch(encoded(done,'mod',501+day),/private reviewer note/);
  assert.doesNotMatch(encoded(done,'a'),/study group tomorrow/);
});
test('appeal survives deletion or revocation without resurrecting family replies',()=>{
  for(const [actor,op,args] of [['a','delete',{post:'p3'}],['staff','link',{child:'a',enable:false}],
    ['g','consent',{enable:false}],['a','share',{post:'p3',share:'class'}]]){
    let s=change(seed(),'a','report',{post:'p3',commentId:'c3',reason:'review'});
    const caseId=s.reports.at(-1).id;
    s=change(s,'mod','review',{caseId,decision:'hide',reason:'test'});
    s=change(s,'g','appeal',{caseId,reason:'restricted appeal'});
    s=change(s,actor,op,args);
    assert.equal(s.reports.at(-1).status,'appealed');
    assert.match(encoded(s,'mod'),/restricted appeal/);
    if(op==='link')s=change(s,'staff','link',{child:'a',enable:true});
    if(op==='link'||op==='consent')s=change(s,'g','consent',{enable:true});
    if(op!=='delete')s=change(s,'a','share',{post:'p3',share:'both'});
    s=change(s,'mod','review',{caseId,decision:'keep',reason:'Resolved'});
    for(const u of ['a','g','t','b','mod'])assert.doesNotMatch(encoded(s,u),/Will you show me/);
    assert.doesNotMatch(encoded(s,'g'),/restricted appeal/);
    assert.equal(s.reports.at(-1).status,'resolved');
  }
});

test('real loopback RTDB conditional writes, isolated sessions, conflicts and replay',async t=>{
  const port=Number(process.env.FIREBASE_DATABASE_EMULATOR_HOST.split(':')[1]);
  const server=await labServer(port);
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  const api=async(path,body,token='',origin=base)=>{
    const response=await fetch(base+'/api/'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Test-Session':token},body:JSON.stringify(body)});
    return {status:response.status,...await response.json()};
  };
  assert.equal((await api('view',{})).status,403);
  assert.equal((await api('fixture',{fixture:'student'},'','http://other.invalid')).status,403);
  const {token,data}=await api('fixture',{fixture:'student'});
  const teacher=await api('fixture',{fixture:'teacher'});
  const cmd={requestId:'first',op:'create',category:'Arts',body:'unpublished',version:data.version};
  assert.equal((await api('command',{...cmd,role:'teacher'},token)).status,422);
  assert.equal((await api('command',{...cmd,school:'other'},token)).status,422);
  const changed=await api('command',cmd,token);
  assert.equal(changed.status,200);
  assert.equal((await api('command',cmd,token)).data.version,changed.data.version);
  assert.equal((await api('command',{...cmd,body:'different'},token)).status,409);
  assert.doesNotMatch(JSON.stringify(await api('view',{},teacher.token)),/unpublished/);
  const both=await Promise.all(['one','two'].map(requestId=>api('command',{...cmd,version:changed.data.version,requestId,body:requestId},token)));
  assert.deepEqual(both.map(x=>x.status).sort(),[200,409]);
  assert.equal((await api('view',{},token)).data.version,changed.data.version+1);
  // Keep an appeal alive after removing its source and verify physical expiry on RTDB.
  const run=await storeFor(port);
  async function submit(actor,op,fields){
    const {version}=await run(actor);
    return run(actor,{requestId:randomUUID(),version,op,...fields});
  }
  await submit('a','report',{post:'p3',commentId:'c3',reason:'test case'});
  const caseId=(await run('mod')).reports.at(-1).id;
  await submit('mod','review',{caseId,decision:'hide',reason:'test action'});
  await submit('g','appeal',{caseId,reason:'test appeal'});
  await submit('a','share',{post:'p3',share:'class'});
  await submit('a','share',{post:'p3',share:'both'});
  assert.equal((await run('mod')).reports.at(-1).status,'appealed');
  for(const uid of ['g','t','a','b','mod'])assert.doesNotMatch(JSON.stringify(await run(uid)),/Will you show me/);
  await run.sweep(Date.now()+8*day);
  assert.equal((await run('mod')).reports.some(r=>r.id===caseId),false);
  const raw='http://127.0.0.1:'+port+'/rooms/S.json?ns=demo-bloom-slice';
  for(const method of ['GET','PUT']){
    const res=await fetch(raw,{method,body:method==='PUT'?'null':undefined});
    assert.equal(res.status,401);
  }
});
