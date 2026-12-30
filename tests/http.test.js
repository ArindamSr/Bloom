// All adapters are test doubles. No project configuration or Firebase SDK involved.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer,request} from 'node:http';
import {once} from 'node:events';
import {createTrustedHandler,transactionStore,sweepExpiredCases} from '../trusted-http.js';

function fixture(){
  const actor=(alias,role,extra={})=>({alias,role,active:true,...extra});
  return {version:1,members:{
    a:actor('author','student',{classId:'A',guardian:'g'}),
    b:actor('peer','student',{classId:'A'}),c:actor('other','student',{classId:'B',guardian:'h'}),
    t:actor('teacher','teacher',{classId:'A'}),g:actor('family','parent',{child:'a'}),
    h:actor('elsewhere','parent',{child:'c'}),m:actor('reviewer','moderator'),z:actor('operator','admin')},
    guardians:{a:{g:true},c:{h:true}},consent:{a:true,b:true,c:true},classes:{A:{a:true,b:true,t:true},B:{c:true}},
    posts:[{id:'early',author:'a',body:'private-source',category:'Studies',createdAt:1},
      {id:'p',previousId:'early',author:'a',body:'later',category:'Studies',createdAt:2,classId:'A',guardian:'g',
        comments:{class:[{id:'class',author:'t',body:'class-only'}],parent:[{id:'family',author:'g',body:'family-only'}]}}],
    challenges:[{classId:'B',body:'wrong-class'}],internal:'secret-store-value'};
}
test('worker removes only expired cases on final transaction retry and is idempotent',async()=>{
  const before={version:3,reports:[{id:'old',expiresAt:100},{id:'open'}]};
  const latest=structuredClone(before);
  latest.reports.push({id:'future',expiresAt:200});
  latest.version++;
  let committed;
  const worker={transact:async(school,fn)=>{
    assert.equal(school,'S');
    fn(before);
    committed=fn(committed??latest);
    return {committed:true,value:committed};
  }};
  assert.equal(await sweepExpiredCases(worker,'S',100),1);
  assert.equal(await sweepExpiredCases(worker,'S',100),0);
  assert.deepEqual(committed.reports.map(r=>r.id),['open','future']);
  assert.equal(committed.version,5);
  assert.equal(latest.reports.length,3);
  await assert.rejects(sweepExpiredCases(worker,'../S',100));
  await assert.rejects(sweepExpiredCases({transact:async()=>({committed:false})},'S',100));
});
function doubles(){
  const rooms={S:fixture(),T:{version:1,members:{outside:{active:true,role:'admin'}}}};
  const verified=[];
  const verifier={async verifyIdToken(token,check){
    verified.push([token,check]);
    if(['expired','revoked','disabled','outage'].includes(token)){
      const code={expired:'auth/id-token-expired',revoked:'auth/id-token-revoked',disabled:'auth/user-disabled'}[token];
      throw Object.assign(Error('secret-verifier-value'),{code});
    }
    if(token==='invalid')return {};
    const claims={uid:token,sub:token,exp:Math.floor(Date.now()/1000)+60,firebase:{sign_in_provider:'google.com'},
      role:'admin',admin:true,school:'T'};
    if(token==='wrong-provider')claims.firebase.sign_in_provider='password';
    if(token==='old')claims.exp=1;
    return claims;
  }};
  const store={async read(id){return structuredClone(rooms[id])},
    async transact(id,apply){
      const next=apply(structuredClone(rooms[id]));
      rooms[id]=structuredClone(next);
      return {committed:true,value:next};
    }};
  return {rooms,verified,verifier,store};
}
async function setup(t,options={}){
  const deps={...doubles(),...options};
  let handler;
  const server=createServer((req,res)=>handler(req,res));
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const port=server.address().port,origin='http://127.0.0.1:'+port;
  handler=createTrustedHandler({origin,...deps});
  async function call(uid='a',body={},opts={}){
    const path=opts.path||'/v1/schools/S/'+(body.op?'command':'view');
    const raw=opts.raw??JSON.stringify(body);
    const response=await new Promise((resolve,reject)=>{
      const req=request({hostname:'127.0.0.1',port,path,method:opts.method||'POST',
        headers:{origin,'content-type':'application/json',...(uid?{authorization:'Bearer '+uid}:{}),...opts.headers}},
        res=>{let text='';res.on('data',b=>text+=b);res.on('end',()=>resolve({status:res.statusCode,text,headers:res.headers}))});
      req.on('error',reject);req.end(opts.method==='GET'?undefined:raw);
    });
    assert.match(response.headers['cache-control'],/no-store/);
    assert.equal(response.headers['access-control-allow-origin'],undefined);
    assert.doesNotMatch(response.text,/secret-|receipts|stack|Bearer /);
    const json=JSON.parse(response.text);
    if(response.status!==200)assert.deepEqual(Object.keys(json),['error']);
    return {...response,...json};
  }
  return {...deps,call};
}
const create={op:'create',requestId:'create1',version:1,body:'new-private',category:'Sports'};
test('unconfigured handler refuses traffic, dependency failures do not expose details',async t=>{
  for(const broken of [{verifier:null},{store:null},{store:{read(){}}},{origin:'*'},
    {store:{read(){throw Error('secret-db')},transact(){}}}]){
    const {call}=await setup(t,broken);
    assert.equal((await call()).status,503);
  }
  assert.throws(()=>transactionStore());
});
test('canonical routes, host and exact origin, JSON limits and typed commands',async t=>{
  const {call,verified}=await setup(t);
  for(const [opts,status] of [
    [{path:'/api/fixture'},404],[{path:'/v1/schools/S/view?role=admin'},404],
    [{path:'/v1/schools/__proto__/view'},404],[{method:'GET'},405],
    ...[{origin:'null'},{origin:''},{origin:'http://localhost:2'},{host:'attacker.invalid'},
      {'x-test-session':'staff'},{'sec-fetch-site':'same-site'},{'x-forwarded-host':'example.invalid'}].map(headers=>[{headers},403]),
    [{headers:{'content-type':'text/plain'}},415],[{headers:{'content-encoding':'gzip'}},415],
    [{raw:'x'.repeat(8200)},413],[{raw:Buffer.from([0xff])},400],
    ...['[]','{','null','{"uid":"b"}','{"x":{}}'].map(raw=>[{raw},400]),
    [{path:'/v1/schools/S/command',raw:'{"op":"delete","\\u006fp":"create"}'},400]
  ])assert.equal((await call('a',{},opts)).status,status,JSON.stringify(opts));
  for(const extra of [{role:'admin'},{uid:'t'},{school:'T'},{category:'bad'},{version:'1'},{version:-1},
    {body:' '},{body:'x'.repeat(1001)},{previousId:'../a'},{share:'public'},{requestId:'constructor'},
    {op:'fixture'}])assert.equal((await call('a',{...create,...extra})).status,422);
  assert.equal(verified.length,0);
});
test('verifier requires Google, expiration and revocation checking before any store access',async t=>{
  const {call,store,verified}=await setup(t);
  store.read=()=>assert.fail('read before verification');
  for(const uid of ['', 'expired','revoked','invalid','disabled','old','wrong-provider'])
    assert.equal((await call(uid)).status,401);
  assert.equal((await call('outage')).status,503);
  assert.equal((await call('a',{}, {headers:{authorization:'Basic a'}})).status,401);
  assert.equal(verified.length,7);
  assert.ok(verified.every(([,check])=>check===true));
});
test('fresh membership, relationship and consent determine projections, ignoring token roles',async t=>{
  const {call,rooms}=await setup(t);
  assert.equal((await call('a',{}, {path:'/v1/schools/T/view'})).status,403);
  assert.equal((await call('outside')).status,403);
  for(const actor of ['t','b','g','h','c','z','m']){
    const result=await call(actor);
    assert.equal(result.status,200);
    assert.doesNotMatch(result.text,/private-source|early/);
    if(['t','b'].includes(actor)){
      assert.match(result.text,/class-only/);
      assert.doesNotMatch(result.text,/family-only|wrong-class/);
    }else if(actor==='g'){
      assert.match(result.text,/family-only/);
      assert.doesNotMatch(result.text,/class-only/);
    }else assert.doesNotMatch(result.text,/later|family-only|class-only/);
  }
  assert.equal((await call('g',{op:'reply',post:'p',thread:'class',body:'forged',version:1,requestId:'x'})).status,403);
  rooms.S.members.g.child='c';
  assert.equal((await call('g')).data.posts.length,0);
  rooms.S.members.g.child='a';
  rooms.S.consent.a=false;
  for(const uid of ['g','a','t'])assert.equal((await call(uid)).data.posts.length,0);
  rooms.S.members.t.active=false;
  assert.equal((await call('t')).status,403);
});
test('replay checks actor and content, returns fresh projection, rejects stale commands',async t=>{
  const {call,rooms}=await setup(t);
  assert.equal((await call('a',create)).data.version,2);
  const replay=await call('a',Object.fromEntries(Object.entries(create).reverse()));
  assert.equal(replay.data.version,2);
  assert.equal(rooms.S.posts.length,3);
  assert.equal((await call('a',{...create,body:'different'})).status,409);
  assert.equal((await call('a',{...create,requestId:'new'})).status,409);
  assert.equal((await call('b',create)).status,409);
  rooms.S.members.a.active=false;
  assert.equal((await call('a',create)).status,403);
});

test('transaction retries recheck changed permissions, consent and revision inside callback',async t=>{
  const {call,store,rooms}=await setup(t);
  const save={...create,share:'both'};
  for(const [modify,status] of [
    [s=>s.members.a.active=false,403],[s=>s.guardians.a.g=false,403],
    [s=>s.classes.A.a=false,403],[s=>s.consent.a=false,403],[s=>s.version++,409]
  ]){
    const fresh=fixture();
    let tried=false;
    store.transact=async(id,apply)=>{
      apply(fresh);
      tried=true;
      modify(fresh);
      return {committed:true,value:apply(fresh)};
    };
    assert.equal((await call('a',save)).status,status);
    assert.ok(tried);
    assert.equal(fresh.posts.length,2);
  }
  store.transact=async(id,apply)=>{apply(rooms.S);return {committed:false}};
  assert.equal((await call('a',save)).status,409);
  store.transact=async()=>({committed:true,value:rooms.S});
  assert.equal((await call('a',save)).status,503);
  store.transact=async()=>{throw Error('secret-storage')};
  assert.equal((await call('a',save)).status,503);
});
test('moderator, author and reporter receive restricted case details through removal and expiry',async t=>{
  const {call,rooms}=await setup(t);
  const send=(uid,op,attrs)=>call(uid,{op,requestId:'r'+rooms.S.version,version:rooms.S.version,...attrs});
  const report=await send('a','report',{post:'p',commentId:'family',reason:'private report'});
  const caseId=report.data.reports[0].id;
  assert.equal((await call('g')).data.reports.length,0);
  assert.equal((await call('t')).data.reports.length,0);
  assert.equal((await send('t','review',{caseId,decision:'hide',reason:'forged'})).status,403);
  assert.equal((await send('m','review',{caseId,decision:'hide',reason:'explain'})).status,200);
  const author=await call('g');
  assert.doesNotMatch(author.text,/private report|reporter/);
  assert.equal((await send('a','appeal',{caseId,reason:'wrong actor'})).status,403);
  assert.equal((await send('g','appeal',{caseId,reason:'restricted appeal'})).status,200);
  assert.equal((await send('a','share',{post:'p',share:'class'})).status,200);
  assert.equal((await send('a','share',{post:'p',share:'both'})).status,200);
  for(const uid of ['a','g','t','b','z']){
    assert.doesNotMatch((await call(uid)).text,/family-only|restricted appeal|private report|explain/);
  }
  const review=await call('m');
  assert.match(review.text,/restricted appeal/);
  assert.doesNotMatch(review.text,/family-only/);
  assert.ok(rooms.S.reports[0].expiresAt<=Date.now()+7*86400000);
  assert.equal((await send('m','review',{caseId,decision:'keep',reason:'cleared'})).status,200);
  assert.ok(rooms.S.reports[0].expiresAt<=Date.now()+86400000);
  assert.doesNotMatch((await call('g')).text,/family-only/);
  rooms.S.reports[0].expiresAt=Date.now()-1;
  assert.equal((await call('m')).data.reports.length,0);
  assert.equal((await send('a','delete',{post:'p'})).status,200);
  assert.equal(rooms.S.reports.length,0);
});
test('relationship changes require trusted assignment and fresh consent before new shares',async t=>{
  const {call,rooms}=await setup(t);
  const submit=(uid,op,args)=>call(uid,{op,version:rooms.S.version,requestId:'k'+rooms.S.version,...args});
  for(const uid of ['a','g','t','m'])assert.equal((await submit(uid,'link',{child:'a',enable:false})).status,403);
  assert.equal((await submit('z','link',{child:'a',enable:false})).status,200);
  assert.equal((await submit('g','consent',{enable:true})).status,403);
  assert.equal((await submit('z','link',{child:'a',enable:true})).status,200);
  assert.equal((await call('a')).data.blocked,true);
  assert.equal((await submit('g','consent',{enable:true})).status,200);
  assert.equal((await call('g')).data.posts.length,0);
  assert.equal((await submit('a','share',{post:'p',share:'both'})).status,200);
  assert.equal((await submit('t','reply',{post:'p',thread:'class',body:'new feedback'})).status,200);
  assert.doesNotMatch((await call('g')).text,/new feedback|family-only/);
  assert.equal((await submit('z','enroll',{child:'a',enable:false})).status,200);
  assert.equal((await call('t')).data.posts.length,0);
  assert.equal((await submit('a','share',{post:'p',share:'class'})).status,403);
});
test('privileged adapter uses a single canonical school ref and committed snapshot',async t=>{
  const paths=[];
  let data=fixture();
  const db={ref(path){
    paths.push(path);
    return {get:async()=>({exists:()=>true,val:()=>data}),transaction:async(fn,done,local)=>{
      assert.equal(local,false);
      data=fn(data);
      return {committed:true,snapshot:{val:()=>data}};
    }};
  }};
  const {call}=await setup(t,{store:transactionStore(db)});
  const result=await call('a',create);
  assert.equal(result.data.version,2);
  assert.doesNotMatch((await call('g')).text,/new-private/);
  assert.deepEqual(paths,['rooms/S','rooms/S']);
});
