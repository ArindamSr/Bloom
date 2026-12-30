// Test-only process. Both SDK transports must be pinned to loopback before initialization.
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {once} from 'node:events';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getDatabase} from 'firebase-admin/database';
import {sdkAdapters} from '../admin-sdk.js';

const id='demo-bloom-admin';
export async function runtime(){
  const database=process.env.FIREBASE_DATABASE_EMULATOR_HOST;
  if(!/^127\.0\.0\.1:\d+$/.test(database)||Number(database.split(':')[1])>65535)throw Error('Local RTDB required');
  const cli=process.env.BLOOM_CLI_DIR||join(process.env.APPDATA,'npm/node_modules/firebase-tools');
  const {createApp}=createRequire(import.meta.url)(join(cli,'lib/emulator/auth/server.js'));
  const server=(await createApp(id)).listen(0,'127.0.0.1');
  await once(server,'listening');
  const authHost='127.0.0.1:'+server.address().port;
  process.env.FIREBASE_AUTH_EMULATOR_HOST=authHost;
  function guard(){
    if(process.env.FIREBASE_DATABASE_EMULATOR_HOST!==database||process.env.FIREBASE_AUTH_EMULATOR_HOST!==authHost)
      throw Error('Emulator environment changed');
  }
  // Explicit local stub prevents ADC discovery, metadata requests or reading key files.
  const app=initializeApp({projectId:id,databaseURL:'https://'+id+'.firebaseio.com',
    credential:{getAccessToken:async()=>{guard();return {access_token:'owner',expires_in:3600}}}},id);
  const adapters=sdkAdapters(app,guard);
  const auth=getAuth(app),db=getDatabase(app);
  async function signIn(alias){
    const postBody=new URLSearchParams({providerId:'google.com',id_token:JSON.stringify({
      sub:'fiction-'+alias,email:alias+'@example.invalid',email_verified:true,name:alias
    })}).toString();
    const r=await fetch('http://'+authHost+'/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=fake-key',{
      method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({requestUri:'http://localhost',postBody,returnSecureToken:true})});
    if(!r.ok)throw Error('Auth emulator sign-in rejected '+r.status);
    const {localId:uid,idToken:token}=await r.json();
    if(!uid||!token)throw Error('No test identity');
    return {uid,token};
  }
  return {...adapters,db,auth,signIn,close:async()=>{server.close();server.closeAllConnections();await deleteApp(app)}};
}
