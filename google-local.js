import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {once} from 'node:events';
import {applicationDefault,initializeApp,deleteApp} from 'firebase-admin/app';
import {getDatabase} from 'firebase-admin/database';
import {sdkAdapters,bootstrapSchool} from './admin-sdk.js';
import {valid} from './community.js';
import {createTrustedHandler} from './trusted-http.js';
import {serveConnected} from './connected-server.js';
import {createProviderGateway} from './ai-provider.js';

const projectId='learning-journey-93f5f';
const origin='http://localhost:48325';
export function loadWebSettings(env,read=readFileSync){
  if(env.BLOOM_API_KEY!==undefined||env.BLOOM_APP_ID!==undefined)return;
  let web;
  try{web=JSON.parse(read(new URL('./google-web.local.json',import.meta.url),'utf8'))}
  catch{throw Error('Missing or malformed google-web.local.json')}
  if(web?.projectId!==projectId||web.authDomain!==projectId+'.firebaseapp.com'||
     typeof web.apiKey!=='string'||typeof web.appId!=='string')
    throw Error('Expected the registered Bloom web application.');
  env.BLOOM_API_KEY=web.apiKey;
  env.BLOOM_APP_ID=web.appId;
}
export function loadTestAdmin(env,read=readFileSync){
  if(env.BLOOM_TEST_ADMIN_UID!==undefined||env.BLOOM_TEST_ADMIN_EMAIL!==undefined)return;
  let account;
  try{account=JSON.parse(read(join(env.LOCALAPPDATA,'Bloom','google-admin.local.json'),'utf8'))}
  catch{throw Error('Missing test administrator profile. See GOOGLE_TEST.md.')}
  if(!valid(account?.uid)||typeof account.email!=='string'||!/^\S+@\S+\.\S+$/.test(account.email))
    throw Error('Invalid test administrator profile.');
  env.BLOOM_TEST_ADMIN_UID=account.uid;
  env.BLOOM_TEST_ADMIN_EMAIL=account.email;
}
export function validateSettings(env){
  if(Object.keys(env).some(k=>k.endsWith('_EMULATOR_HOST')||k==='FIREBASE_CONFIG'))
    throw Error('Remove Firebase environment overrides from this terminal before starting.');
  if(!/^[A-Za-z0-9_-]{20,}$/.test(env.BLOOM_API_KEY||'')||
     !/^1:94946142814:web:[a-z0-9]+$/i.test(env.BLOOM_APP_ID||''))
    throw Error('Invalid web configuration. Check google-web.local.json or both web environment settings.');
  if(!valid(env.BLOOM_TEST_ADMIN_UID)||!/^\S+@\S+\.\S+$/.test(env.BLOOM_TEST_ADMIN_EMAIL||''))
    throw Error('Set the approved test administrator UID and email locally. See GOOGLE_TEST.md.');
  if(env.BLOOM_ALLOW_GOOGLE_TEST!=='yes')throw Error('Live Google authentication requires explicit test opt-in.');
}

// Never supply a cloud credential or production database URL to the RTDB instance.
export async function temporaryRoom(authApp,port,guard,{uid,email},independent=false){
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid port');
  const target='127.0.0.1:'+port;
  function localOnly(){
    guard();
    if(process.env.FIREBASE_DATABASE_EMULATOR_HOST!==target)throw Error('Local database required');
  }
  localOnly();
  const sandbox=initializeApp({projectId:'demo-bloom-local',databaseURL:'https://demo-bloom-local.firebaseio.com',
    credential:{async getAccessToken(){localOnly();return {access_token:'owner',expires_in:3600}}}},'temporary-room');
  try{
    const deps=sdkAdapters(sandbox,localOnly,authApp);
    const db=getDatabase(sandbox);
    if(independent){
      if(!valid(uid)||(await deps.verifier.checkAccount(uid))?.toLowerCase()!==email.toLowerCase())throw Error('Reviewer unavailable');
      await db.ref('rooms/bloom').set({version:1,mode:'open-local',noticeVersion:'adult-test-1',reviewers:{[uid]:true}});
    }else await bootstrapSchool({db,verifier:deps.verifier},'TEST',{uid,email,alias:'Test registrar',noticeVersion:'local-1'});
    return {...deps,close:()=>deleteApp(sandbox)};
  }catch(e){await deleteApp(sandbox);throw e}
}

export async function startGoogleLocal(port,independent=false){
  const localPort=independent?48328:48325;
  const siteOrigin=independent?'http://localhost:48328':origin;
  const env=process.env;
  validateSettings(env);
  env.FIREBASE_DATABASE_EMULATOR_HOST='127.0.0.1:'+port;
  const guard=()=>{
    if(Object.keys(env).some(k=>k==='FIREBASE_CONFIG'||k.endsWith('_EMULATOR_HOST')&&k!=='FIREBASE_DATABASE_EMULATOR_HOST'))
      throw Error('Authentication override refused');
  };
  guard();
  const authApp=initializeApp({projectId,credential:applicationDefault()},'google-only');
  let deps,server;
  const stop=async()=>{
    if(server?.listening){server.close();server.closeAllConnections()}
    await deps?.close();
    await deleteApp(authApp);
  };
  try{
    deps=await temporaryRoom(authApp,port,guard,{uid:env.BLOOM_TEST_ADMIN_UID,email:env.BLOOM_TEST_ADMIN_EMAIL},independent);
    const site=serveConnected({origin:siteOrigin,independent,projectId,authDomain:projectId+'.firebaseapp.com',
      appId:env.BLOOM_APP_ID,apiKey:env.BLOOM_API_KEY},{handle:createTrustedHandler({...deps,origin:siteOrigin,independent,
        gateway:independent?createProviderGateway():undefined}),close:stop});
    server=createServer(site.handle).listen(localPort,'127.0.0.1');
    await once(server,'listening');
    console.log('Bloom at '+siteOrigin+' · Real Google Auth · '+(independent?'Open registration':'Temporary school TEST')+' · Ctrl+C discards data.');
    return stop;
  }catch{
    await stop();
    throw Error('Startup failed. Check credentials, test operator, emulator and port '+localPort);
  }
}
