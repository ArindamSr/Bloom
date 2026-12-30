import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createDemoServer} from '../server.js';
import {spawnSync} from 'node:child_process';
import {loadTestAdmin,loadWebSettings,validateSettings} from '../google-local.js';
test('administrator profile cannot opt in or silently complete a partial override',()=>{
  const env={LOCALAPPDATA:'profile'};
  loadTestAdmin(env,()=>JSON.stringify({uid:'operator',email:'office@example.invalid',BLOOM_ALLOW_GOOGLE_TEST:'yes'}));
  assert.equal(env.BLOOM_TEST_ADMIN_UID,'operator');
  assert.equal(env.BLOOM_ALLOW_GOOGLE_TEST,undefined);
  const partial={BLOOM_TEST_ADMIN_UID:'other'};
  loadTestAdmin(partial,()=>assert.fail());
  assert.equal(partial.BLOOM_TEST_ADMIN_EMAIL,undefined);
  assert.throws(()=>loadTestAdmin({},()=>'{'),/profile/);
});
test('Google test loads only public Auth fields and still requires explicit admin and opt-in',()=>{
  const web={projectId:'learning-journey-93f5f',authDomain:'learning-journey-93f5f.firebaseapp.com',
    apiKey:'x'.repeat(39),appId:'1:94946142814:web:abc',databaseURL:'unused'};
  const env={};
  loadWebSettings(env,path=>{
    assert.ok(path.pathname.endsWith('/google-web.local.json'));
    return JSON.stringify(web);
  });
  assert.deepEqual(Object.keys(env).sort(),['BLOOM_API_KEY','BLOOM_APP_ID']);
  assert.throws(()=>validateSettings(env),/administrator/);
  Object.assign(env,{BLOOM_TEST_ADMIN_UID:'operator',BLOOM_TEST_ADMIN_EMAIL:'test@example.invalid'});
  assert.throws(()=>validateSettings(env),/opt-in/);
  validateSettings({...env,BLOOM_ALLOW_GOOGLE_TEST:'yes'});
  assert.throws(()=>loadWebSettings({},()=>JSON.stringify({...web,projectId:'other'})));
});
import {serveConnected} from '../connected-server.js';
import {createServer} from 'node:http';
test('local Google test refuses implicit login, auth overrides and non-localhost traffic',async t=>{
  assert.throws(()=>validateSettings({}));
  assert.throws(()=>validateSettings({FIREBASE_AUTH_EMULATOR_HOST:'127.0.0.1:1'}));
  let site;
  const server=createServer((req,res)=>site.handle(req,res));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const port=server.address().port,origin='http://localhost:'+port;
  site=serveConnected({origin,authDomain:'example.invalid'},{});
  const get=(host,path='/',headers={})=>new Promise((resolve,reject)=>{
    request({hostname:'127.0.0.1',port,path,headers:{host,...headers}},res=>{
      let body='';res.on('data',s=>body+=s);res.on('end',()=>resolve({status:res.statusCode,body}));
    }).on('error',reject).end();
  });
  const host='localhost:'+port;
  assert.equal((await get('127.0.0.1:'+port)).status,403);
  assert.equal((await get(host,'/',{origin:'https://example.invalid'})).status,403);
  assert.match((await get(host)).body,/Continue with Google/);
  assert.equal((await get(host,'/index.html')).status,404);
  assert.equal(JSON.parse((await get(host,'/web-app')).body).local,true);
});
test('default entry refuses missing connected config and never starts a simulation',()=>{
  assert.equal(JSON.parse(read('package.json')).scripts.start,'node app-server.js');
  const result=spawnSync(process.execPath,['app-server.js'],{env:{BLOOM_RUNTIME:'connected'},encoding:'utf8',timeout:15000});
  assert.equal(result.status,1);
  assert.match(result.stderr,/Bloom did not start/);
});

const decode=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes);
const read=path=>decode(readFileSync(path));
const broken=/\uFFFD|\u00c3[\u0080-\u00bf]|\u00c2[\u0080-\u00bf]|\u00e2[\u20ac\u2020\u0152\u0080-\u009f]|\u00f0\u0178/;
test('workspace source and documentation contain clean UTF-8',()=>{
  for(const dir of ['.','src','tests']){
    for(const file of readdirSync(dir).filter(f=>!f.endsWith('.local.json')&&/\.(md|html|css|svg|js|json)$/.test(f))){
      assert.doesNotMatch(read(dir+'/'+file),broken,file);
    }
  }
});
test('README instructions match the dedicated default port and current demo tools',()=>{
  const port=read('server.js').match(/BLOOM_PORT \|\| (\d+)/)[1];
  assert.equal(port,'48321');
  const guide=read('README.md');
  assert.match(guide,/^# Bloom\r?\n/);
  assert.ok(guide.includes('node build-garden.js'));
  assert.ok(guide.includes('npm run demo'));
  assert.ok(guide.includes('Demo tools \u2192 Reset Bloom examples'));
  assert.ok(guide.includes('http://127.0.0.1:'+port));
  assert.doesNotMatch(guide,/4173|Help & safety/);
});
test('loopback serves only demo assets with UTF-8 and no service workers',async t=>{
  const server=createDemoServer();
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const base='http://127.0.0.1:'+server.address().port;
  for(const file of ['/','/src/app.js','/src/model.js','/src/art.js','/styles.css','/study.svg','/bloom.svg']){
    const res=await fetch(base+file);
    assert.equal(res.status,200);
    assert.match(res.headers.get('Content-Type'),/charset=utf-8/);
    assert.equal(res.headers.get('Cache-Control'),'no-store');
    assert.match(res.headers.get('Content-Security-Policy'),/worker-src 'none'/);
    assert.equal(decode(await res.arrayBuffer()),read(file==='/'?'index.html':file.slice(1)));
  }
  for(const file of ['/trusted.js','/src/firebase-adapter.js','/database.rules.json','/README.md','/sw.js','/.env'])
    assert.equal((await fetch(base+file)).status,404);
});

import {request} from 'node:http';
import {integrationServer,publicConfig} from '../integration.js';
test('localhost integration accepts exact loopback Host and denies foreign origins and arbitrary files',async t=>{
  const server=integrationServer(async()=>({}));
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(()=>server.close());
  const {port,address}=server.address();
  assert.equal(address,'127.0.0.1');
  const host='localhost:'+port;
  function check(path,headers={},method='GET'){
    return new Promise((resolve,reject)=>{
      const r=request({hostname:address,port,path,method,headers:{host,...headers}},res=>{
        res.resume();
        resolve(res.statusCode);
      });
      r.on('error',reject);r.end();
    });
  }
  for(const route of ['/','/client-config','/sdk/auth.js','/sdk/database.js'])assert.equal(await check(route),200);
  for(const headers of [{host:'127.0.0.1:'+port},{host:'localhost.attacker.invalid:'+port},{host:'localhost:1'},
    {origin:'http://localhost:1234'},{'sec-fetch-site':'cross-site'},{origin:'null'}])
    assert.equal(await check('/client-config',headers),403);
  for(const path of ['/firebase.local.json','/trusted.js','/src/app.js','/../server.js','/sdk/../.env'])
    assert.equal(await check(path),404);
  assert.equal(await check('/',{},'POST'),403);
  assert.equal(publicConfig({}),null);
  assert.equal(publicConfig({projectId:'other'}),null);
});
