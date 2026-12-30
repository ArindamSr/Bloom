import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {findings} from '../check-release.js';
import {prepare} from '../build-sites.js';
import {targetOrigin,getPolicy,releaseHtml} from '../release.js';
import {addressKey,eligible,view,command} from '../community.js';

const notice='Example operator help@example.org '+'Illustrative notice only. '.repeat(10).trim();
const version=createHash('sha256').update(notice).digest('hex');
const cfg={BLOOM_SITE_ORIGIN:'https://cover.example.org',BLOOM_ORIGIN:'https://app.example.org',
  BLOOM_REVIEWED_APP_ORIGIN:'https://app.example.org',BLOOM_PUBLIC_NOTICE:notice,BLOOM_OPERATOR:'Example operator',
  BLOOM_SUPPORT_EMAIL:'help@example.org',BLOOM_REVIEWED_NOTICE_SHA256:version};
test('release excludes local sign-in copy and requires reviewed destinations and notice',()=>{
 for(const url of ['http://app.example.org','https://localhost','https://127.0.0.1','https://foo.invalid','https://a:b@host.example.org','https://app.example.org/path'])
   assert.throws(()=>targetOrigin(url));
 assert.throws(()=>getPolicy({...cfg,BLOOM_PUBLIC_NOTICE:notice+' update'}));
 assert.ok(findings({}).length>=5);
 assert.equal(getPolicy(cfg).version,version);
 assert.doesNotMatch(releaseHtml(),/Local preview|fictional work|local server stops|AI studio uses/);
});
test('linked Sites output contains only the external approved destination and static content',async t=>{
 const path=await mkdtemp(join(tmpdir(),'bloom-release-'));
 const dir=pathToFileURL(path+'/');
 t.after(()=>rm(path,{recursive:true,force:true}));
 await assert.rejects(prepare(dir,{...cfg,BLOOM_REVIEWED_APP_ORIGIN:'https://wrong.example.org'}));
 const assets=await prepare(dir,cfg);
 assert.equal(assets.length,6);
 const html=await readFile(new URL('index.html',dir),'utf8');
 assert.ok(html.includes('https://app.example.org/notice')&&html.includes('https://app.example.org/">Open Bloom'));
 assert.doesNotMatch(html,/Registration is closed|<form|<script|localhost|Firebase|apiKey/i);
});
function room(){
 const s={mode:'community-v1',version:1,noticeVersion:version,grants:{},members:{},classes:{a:{one:true,two:true}},posts:[],reports:[]};
 for(const id of ['one','two']){
   const address=addressKey(id+'@example.org');
   s.grants[id]={profile:'student',cohort:'a',adultVerified:true,address,active:true,expires:Date.now()+60000,notice:version};
   s.members[id]={classId:'a',alias:id,role:'student',accepted:version,address,active:true};
 }
 return s;
}
const act=(s,id,op,extra={})=>command(s,id,{version:s.version,requestId:crypto.randomUUID(),op,...extra},Date.now());
test('expired members lose access and their posts become inaccessible',()=>{
 const s=act(room(),'one','create',{body:'test',category:'Arts',share:'class'});
 assert.equal(view(s,'two').posts.length,1);
 s.grants.one.expires=Date.now()-1;
 assert.equal(eligible(s,'one'),false);
 assert.equal(view(s,'two').posts.length,0);
 assert.throws(()=>view(s,'one'));
});
test('blocking a commenter hides replies in both directions and deletion clears work',()=>{
 let s=act(room(),'one','create',{body:'test',category:'Arts',share:'class'});
 const post=s.posts[0].id;
 s=act(s,'two','reply',{post,thread:'class',body:'comment'});
 const commentId=s.posts[0].comments.class[0].id;
 s=act(s,'one','block',{post,commentId});
 assert.equal(view(s,'two').posts.length,0);
 assert.equal(view(s,'one').posts[0].comments.class.length,0);
 assert.throws(()=>act(s,'one','helpful',{post,commentId,thread:'class',enable:true}));
 s=act(s,'one','erase',{confirmation:'DELETE'});
 assert.equal(s.posts.length,0);
 assert.ok(!s.grants.one&&!s.receipts.one&&!s.members.one.address);
});
