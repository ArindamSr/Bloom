import {test} from 'node:test';
import assert from 'node:assert/strict';
import {applySchoolCommand,executeSchoolCommand} from '../trusted.js';

export function school(){
  const members=Object.fromEntries(Object.entries({student:'student',peer:'student',
    sibling:'student',teacher:'teacher',parent:'parent',other:'parent',admin:'admin'})
    .map(([id,role])=>[id,{role,active:true}]));
  return {members,consent:{student:{active:true},peer:{active:true},sibling:{active:true}},
    classes:{A:{student:true,teacher:true,peer:true},B:{sibling:true}},guardians:{student:{parent:true}}};
}
const post={op:'save',id:'p',requestId:'r',revision:0,share:'both',category:'Arts',classId:'A',parents:['parent'],body:'First attempt'};
const apply=(s,cmd=post,actor='student')=>applySchoolCommand(s,actor,cmd,555);

test('projections omit private metadata and cannot be forged by command fields',()=>{
  const s=apply(school(),{...post,author:'peer',role:'teacher',consent:true});
  assert.deepEqual(s.parentFeed.parent.student.p,{category:'Arts',body:post.body,createdAt:555});
  assert.equal(s.members.student.role,'student');
  assert.equal(s.classFeed.A.peer,undefined);
  assert.deepEqual(apply(s),s);
  assert.throws(()=>apply(s,{...post,requestId:'new'}));
});

test('class, guardian, identity, body and consent checked before publication',()=>{
  for(const change of [{classId:'B'},{parents:['other']},{id:'../'},{requestId:'constructor'},
    {body:''},{body:'a'.repeat(1001)},{share:'everyone'},{category:'Fake'}]){
    assert.throws(()=>apply(school(),{...post,...change}));
  }
  for(const actor of ['teacher','sibling','unknown','parent'])assert.throws(()=>apply(school(),post,actor));
  const s=school();
  s.consent.student.active=false;
  assert.throws(()=>apply(s));
});

test('unsharing removes only affected routes and retries cannot restore them',()=>{
  const s=apply(school());
  s.parentThreads={parent:{student:{p:{id:'family'}}}};
  s.classThreads={A:{student:{p:{id:'class'}}}};
  const changed=apply(s,{...post,revision:1,requestId:'change',share:'class'});
  assert.equal(changed.parentFeed.parent.student.p,undefined);
  assert.equal(changed.parentThreads.parent.student.p,undefined);
  assert.ok(changed.classThreads.A.student.p);
  assert.deepEqual(apply(changed),changed);
  const deleted=apply(changed,{op:'delete',revision:2,requestId:'del',id:'p'});
  assert.equal(deleted.classFeed.A.student.p,undefined);
  assert.equal(deleted.classThreads.A.student.p,undefined);
  assert.equal(deleted.privatePosts.student.p,undefined);
  assert.deepEqual(apply(deleted),deleted);
});
test('only admin unlinks guardian and a stale save cannot reshare',()=>{
  const s=apply(school());
  const cmd={op:'unlinkGuardian',id:'student',parent:'parent',requestId:'unlink'};
  assert.throws(()=>apply(s,cmd,'student'));
  const cleared=apply(s,cmd,'admin');
  assert.equal(cleared.guardians.student.parent,undefined);
  assert.equal(cleared.parentFeed.parent.student,undefined);
  assert.throws(()=>apply(cleared,{...post,revision:2,requestId:'stale'}));
});
test('server derives actor from revocation-checked token and returns no school snapshot',async()=>{
  const deps={auth:{async verifyIdToken(token,revoke){
    assert.equal(token,'test'); assert.equal(revoke,true);return {uid:'student'};
  }},db:{ref(path){
    assert.equal(path,'schools/A');
    return {get:async()=>({exists:()=>true}),transaction:async fn=>({committed:true,snapshot:fn(school())})};
  }}};
  assert.deepEqual(await executeSchoolCommand(deps,'test','A',post),{requestId:'r'});
});
