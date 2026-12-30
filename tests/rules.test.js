import {readFileSync} from 'node:fs';
import {before,beforeEach,after,test} from 'node:test';
import {initializeTestEnvironment,assertFails,assertSucceeds} from '@firebase/rules-unit-testing';
import {ref,get,set,update,onValue,query,orderByChild,limitToLast} from 'firebase/database';
import {applySchoolCommand} from '../trusted.js';

const address=process.env.FIREBASE_DATABASE_EMULATOR_HOST;
if(!/^127\.0\.0\.1:\d+$/.test(address)) throw Error('Run against the loopback emulator only');
let env;
before(async()=>{
  env=await initializeTestEnvironment({projectId:'demo-bloom-rules',
    database:{host:'127.0.0.1',port:Number(address.split(':')[1]),rules:readFileSync('database.rules.json','utf8')}});
});
const asServer=changes=>env.withSecurityRulesDisabled(ctx=>update(ref(ctx.database(),'schools/S'),changes));
beforeEach(async()=>{
  await env.clearDatabase();
  const student={active:true,role:'student'};
  const card={p:{body:'test',createdAt:1}};
  await asServer({
    members:{a:student,b:student,c:student,t:{active:true,role:'teacher'},g:{active:true,role:'parent'},
      h:{active:true,role:'parent'},mod:{active:true,role:'moderator'},admin:{active:true,role:'admin'}},
    classes:{X:{a:true,b:true,t:true},Y:{c:true}},guardians:{a:{g:true}},
    consent:{a:{active:true},b:{active:true},c:{active:true}},
    privatePosts:{a:card},classFeed:{X:{a:card}},parentFeed:{g:{a:card,c:card}},
    classThreads:{X:{a:{p:{comment:'class'}}}},parentThreads:{g:{a:{p:{comment:'family'}}}},
    reports:{r:{reason:'confidential'}}
  });
  await env.withSecurityRulesDisabled(ctx=>set(ref(ctx.database(),'schools/Other'),
    {members:{outside:student},classes:{X:{outside:true}},consent:{outside:{active:true}}}));
});
after(async()=>env?.cleanup());
const read=(uid,path)=>get(ref(env.authenticatedContext(uid).database(),'schools/S/'+path));
test('anonymous and broad reads denied',async()=>{
  await assertFails(get(ref(env.unauthenticatedContext().database(),'schools/S/classFeed/X/a')));
  for(const path of ['','classFeed/X','parentFeed/g','members','reports/r','privatePosts/a'])
    await assertFails(read('t',path));
});
test('current class only, including learner consent',async()=>{
  for(const uid of ['a','b','t'])await assertSucceeds(read(uid,'classFeed/X/a'));
  for(const uid of ['outside','c','g'])await assertFails(read(uid,'classFeed/X/a'));
  await assertSucceeds(read('a','privatePosts/a'));
  await asServer({'classes/X/b':null,'members/t/active':false});
  for(const uid of ['b','t'])await assertFails(read(uid,'classFeed/X/a'));
  await asServer({'consent/a/active':false});
  for(const path of ['privatePosts/a','classFeed/X/a'])await assertFails(read('a',path));
  await assertFails(read('g','parentFeed/g/a'));
});
test('child specific reads, separate conversations and removed shares',async()=>{
  await assertSucceeds(read('g','parentFeed/g/a'));
  await assertFails(read('g','parentFeed/g/c'));
  await assertSucceeds(read('a','parentThreads/g/a/p'));
  await assertSucceeds(read('g','parentThreads/g/a/p'));
  await assertSucceeds(read('t','classThreads/X/a/p'));
  await assertFails(read('g','classThreads/X/a/p'));
  await assertFails(read('t','parentThreads/g/a/p'));
  await asServer({'parentFeed/g/a/p':null,'classFeed/X/a/p':null});
  await assertFails(read('g','parentThreads/g/a/p'));
  await assertFails(read('b','classThreads/X/a/p'));
  await asServer({'guardians/a/g':null});
  await assertFails(read('g','parentFeed/g/a'));
});
test('clients cannot self-authorize, submit raw reports or write content',async()=>{
  const db=env.authenticatedContext('a',{admin:true,role:'teacher'}).database();
  for(const path of ['members/a','guardians/a/g','classes/Y/a','consent/a','privatePosts/a/p',
    'classFeed/X/a/p','parentFeed/g/a/p','parentThreads/g/a/p','reports/r','appeals/r']){
    await assertFails(set(ref(db,'schools/S/'+path),{active:true,role:'teacher'}));
  }
});

test('own membership only, assigned roles and bounded client queries',async()=>{
  for(const uid of ['a','b','t','g','h','mod','admin']){
    const db=env.authenticatedContext(uid).database();
    await assertSucceeds(get(ref(db,'schools/S/members/'+uid)));
    await assertFails(get(ref(db,'schools/S/members/'+(uid==='a'?'b':'a'))));
    await assertFails(read(uid,'reports/r'));
    await assertFails(read(uid,'guardians/a'));
  }
  for(const [uid,path] of [['a','privatePosts/a'],['b','classFeed/X/a'],['t','classFeed/X/a'],['g','parentFeed/g/a']]){
    const db=env.authenticatedContext(uid).database();
    const result=await assertSucceeds(get(query(ref(db,'schools/S/'+path),orderByChild('createdAt'),limitToLast(20))));
    if(!result.exists())throw Error('Missing projected post');
  }
  for(const uid of ['h','mod','admin','b','g','outside']){
    await assertFails(read(uid,'privatePosts/a'));
    if(uid!=='g')await assertFails(read(uid,'parentFeed/g/a'));
    if(uid!=='b')await assertFails(read(uid,'classThreads/X/a/p'));
  }
});
test('forged token roles, stale consent and wrong class grants confer no access',async()=>{
  const forged=env.authenticatedContext('c',{role:'teacher',admin:true,guardian:true}).database();
  for(const path of ['classFeed/X/a','parentFeed/g/a','privatePosts/a','reports/r'])
    await assertFails(get(ref(forged,'schools/S/'+path)));
  await asServer({'classes/X/g':true,'classes/X/mod':true,'consent/b/active':false});
  for(const uid of ['g','mod','b'])await assertFails(read(uid,'classFeed/X/a'));
  await asServer({'members/g/active':false,'classes/X/a':null});
  await assertFails(read('g','parentFeed/g/a'));
  await assertFails(read('a','parentThreads/g/a/p'));
  await assertFails(read('t','classFeed/X/a'));
  await assertFails(read('a','classThreads/X/a/p'));
});
test('anonymous, malformed, delete and multi-path writes fail across roles',async()=>{
  const anon=env.unauthenticatedContext().database();
  for(const path of ['members/a','privatePosts/a','parentFeed/g/a','reports/r','classThreads/X/a/p','parentThreads/g/a/p'])
    await assertFails(get(ref(anon,'schools/S/'+path)));
  await assertFails(set(ref(anon,'schools/S/members/a'),true));
  for(const uid of ['a','g','t','mod','admin']){
    const base=ref(env.authenticatedContext(uid).database(),'schools/S');
    await assertFails(update(base,{'members/a/role':'teacher','classFeed/X/a/p':{body:'fake'}}));
    await assertFails(update(base,{'privatePosts/a/p':null,'parentFeed/g/a/p':null}));
    await assertFails(update(base,{'classThreads/X/a/p/id':{author:'t',body:42}}));
    await assertFails(update(base,{'reports/r/status':'closed','appeals/id':'x'}));
  }
  await assertSucceeds(read('g','parentFeed/g/a'));
});
test('active family listener is cancelled after guardian revocation',async()=>{
  const db=env.authenticatedContext('g').database();
  await new Promise((resolve,reject)=>{
    let received=false;
    const timeout=setTimeout(()=>{stop();reject(Error('No listener revocation'))},6000);
    const stop=onValue(ref(db,'schools/S/parentFeed/g/a'),()=>{
      if(received)return;
      received=true;
      asServer({'guardians/a/g':null}).catch(reject);
    },error=>{
      clearTimeout(timeout);
      if(received && /permission.denied/i.test(error.message))resolve();
      else reject(error);
    });
  });
});
test('trusted transitions on emulator data publish, unshare, replay, revoke and delete',async()=>{
  const execute=(uid,command)=>env.withSecurityRulesDisabled(async ctx=>{
    const base=ref(ctx.database(),'schools/S');
    await set(base,applySchoolCommand((await get(base)).val(),uid,command,123));
  });
  const cmd={op:'save',id:'demo',requestId:'r1',revision:0,category:'Arts',body:'Practice',share:'private'};
  const check=async(uid,path,expected)=>{
    if((await read(uid,path+'/demo')).exists()!==expected)throw Error('Unexpected projection '+path);
  };
  await execute('a',cmd);
  await check('a','privatePosts/a',true);
  await check('t','classFeed/X/a',false);
  await check('g','parentFeed/g/a',false);
  const shared={...cmd,share:'both',parents:['g'],classId:'X',revision:1,requestId:'r2'};
  await execute('a',shared);
  await check('t','classFeed/X/a',true);
  await check('g','parentFeed/g/a',true);
  await execute('a',{...shared,revision:2,requestId:'r3',share:'parent'});
  await execute('a',shared);
  await check('b','classFeed/X/a',false);
  await execute('admin',{id:'a',op:'unlinkGuardian',parent:'g',requestId:'unlink'});
  await assertFails(read('g','parentFeed/g/a'));
  await execute('a',{id:'demo',op:'delete',revision:4,requestId:'delete'});
  await check('a','privatePosts/a',false);
});

test('role matrix checks exact denial codes on every audience path and direct write',async()=>{
  const paths={
    'privatePosts/a':['a'],
    'classFeed/X/a':['a','b','t'],
    'classThreads/X/a/p':['a','b','t'],
    'parentFeed/g/a':['g'],
    'parentThreads/g/a/p':['g','a'],
    'guardians/a':[], 'consent/a':[], 'classes/X':[], 'processed/a':[],
    'reports/r':[], 'appeals/r':[], 'members/a':['a']
  };
  for(const uid of ['a','b','c','t','g','h','outside','mod','admin',null]){
    const context=uid?env.authenticatedContext(uid):env.unauthenticatedContext();
    const db=context.database();
    for(const [path,allowed] of Object.entries(paths)){
      const target=ref(db,'schools/S/'+path);
      try{
        const snap=await get(target);
        if(!allowed.includes(uid)||!snap.exists())throw Error('Unexpected successful read or missing fixture');
      }catch(e){
        if(allowed.includes(uid)||!/permission.denied/i.test(e.message))throw Error(uid+' '+path+' '+e.message);
      }
    }
    // Attempt a valid-looking write even where the same actor has read access.
    await assertFails(update(ref(db,'schools/S/classFeed/X/a/p'),{body:'Changed'}));
    await assertFails(update(ref(db,'schools/S/parentThreads/g/a/p'),{comment:'Changed'}));
  }
});
