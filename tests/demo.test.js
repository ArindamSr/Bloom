import test from 'node:test';
import assert from 'node:assert/strict';
import {initialData,canView,threads,predecessor,setAudience,addPost,addComment,report,review,appeal,deletePost} from '../src/model.js';

test('private work and private ancestors stay out of other views',()=>{
  const data=initialData();
  const draft=data.posts[3];
  addPost(data,'student',{body:'Another attempt',category:'Arts',share:'both',previousId:draft.id},'new');
  for (const role of ['teacher','parent']){
    assert.equal(canView(draft,role),false);
    assert.equal(predecessor(data.posts,data.posts.at(-1),role),null);
  }
  assert.equal(predecessor(data.posts,data.posts.at(-1),'student'),draft);
});

test('a parent sees only linked work and the family thread',()=>{
  const {posts}=initialData();
  assert.equal(canView({...posts[1],share:'both'},'parent'),false);
  const p=posts[0];
  assert.deepEqual(threads(p,'parent'),['parent']);
  assert.deepEqual(threads(p,'student'),['class','parent']);
  assert.deepEqual(threads(p,'teacher'),['class']);
  assert.throws(()=>addComment(p,'teacher','parent','wrong thread','id'));
  assert.throws(()=>setAudience(p,'parent','both'));
  setAudience(p,'student','parent');
  assert.deepEqual(threads(p,'student'),['parent']);
  assert.equal(canView(p,'teacher'),false);
  setAudience(p,'student','both');
  assert.equal(p.comments.class.length,0);
});

test('an ineligible reviewer cannot hide a reply, authors can appeal and restore it',()=>{
  const data=initialData(),p=data.posts[1];
  report(data,'teacher',p,'c4','Test reason','r2');
  const r=data.reports.at(-1);
  assert.throws(()=>review(data,'teacher',r,'hide','Reason'));
  assert.ok(!p.comments.class[0].hidden);
  review(data,'moderator',r,'hide','Decision');
  assert.ok(p.comments.class[0].hidden);
  assert.throws(()=>appeal(r,'teacher','Invalid'));
  appeal(r,'student','Please review');
  review(data,'moderator',r,'keep','Restored');
  assert.ok(!p.comments.class[0].hidden);
  assert.throws(()=>appeal(r,'student','Repeat'));
});

test('validation and deletion cover references and reports',()=>{
  const data=initialData(),p=data.posts[0];
  for (const body of ['   ','a'.repeat(1001)]) {
    assert.throws(()=>addPost(data,'student',{category:'Sports',body},'fake'));
  }
  report(data,'parent',p,null,'review','r2');
  deletePost(data,'student',p);
  assert.ok(!data.posts.some(x=>x.previousId===p.id));
  assert.ok(!data.reports.some(x=>x.postId===p.id));
});
