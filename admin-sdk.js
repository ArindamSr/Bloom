// No implicit initialization. The production constructor never accepts emulator endpoints.
import {initializeApp,deleteApp,applicationDefault} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';
import {getDatabase} from 'firebase-admin/database';
import {createTrustedHandler,transactionStore,sweepExpiredCases} from './trusted-http.js';

const project='learning-journey-93f5f';
// Restricted operator tool only. No web route or automatic first-user promotion.
export async function bootstrapSchool({db,verifier},school,{uid,alias,email,noticeVersion}){
  const {valid}=await import('./community.js');
  if(![school,uid,noticeVersion].every(valid)||typeof alias!=='string'||!alias.trim()||
    alias.length>48||typeof email!=='string'||!email||
    (await verifier.checkAccount(uid))?.toLowerCase()!==email.toLowerCase())
    throw Error('Invalid initial assignment');
  const initial={version:1,noticeVersion,members:{[uid]:{alias:alias.trim(),role:'admin',active:true}}};
  const result=await db.ref('rooms/'+school).transaction(current=>current===null?initial:undefined,undefined,false);
  if(!result.committed)throw Error('School already exists');
}
function productionOnly(){
  if(Object.keys(process.env).some(k=>k.endsWith('_EMULATOR_HOST')||k==='FIREBASE_CONFIG'))
    throw Error('Unexpected Firebase override');
}
export function sdkAdapters(app,guard,authApp=app){
  if(typeof guard!=='function')throw Error('Explicit runtime guard required');
  guard();
  const auth=getAuth(authApp),db=getDatabase(app),id=authApp.options.projectId;
  const raw=transactionStore(db);
  let online=false,seenConnection=false;
  db.ref('.info/connected').on('value',snap=>{
    online=snap.val()===true;
    if(online)seenConnection=true;
  },()=>{online=false});
  function available(){
    guard();
    if(!online)throw Error('Database unavailable');
  }
  async function withConnection(work){
    guard();
    if(seenConnection)available();
    let timer;
    try{
      const result=await Promise.race([work(),new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('Database deadline exceeded')),6000);
      })]);
      available();
      return result;
    }finally{clearTimeout(timer)}
  }
  function configured(room){
    if(room && !/^[a-zA-Z0-9_-]{1,128}$/.test(room.noticeVersion||''))throw Error('Missing current school notice');
    return room;
  }
  const verifier={
    async checkAccount(uid){
      guard();
      const user=await auth.getUser(uid);
      guard();
      if(user.uid!==uid||user.disabled||!user.emailVerified||!user.email||
        !user.providerData.some(p=>p.providerId==='google.com'&&p.email?.toLowerCase()===user.email.toLowerCase()))
        return null;
      return user.email;
    },
    async verifyIdToken(token,check){
      guard();
      if(!id||check!==true)throw Error('Revocation check required');
      const claims=await auth.verifyIdToken(token,true);
      guard();
      if(claims.aud!==id||claims.iss!=='https://securetoken.google.com/'+id||
         claims.uid!==claims.sub||claims.firebase?.sign_in_provider!=='google.com'||
         claims.email_verified!==true||claims.firebase.tenant)
        throw Object.assign(Error('Invalid identity'),{code:'auth/invalid-id-token'});
      return claims;
    }
  };
  const store={
    async read(school){return configured(await withConnection(()=>raw.read(school)))},
    async transact(school,apply){return withConnection(()=>raw.transact(school,s=>{available();return apply(configured(s))}))}
  };
  return {verifier,store};
}
export function productionBoundary({projectId,databaseURL,origin,policy,independent=false}={}){
  productionOnly();
  if(independent&&!/^[a-f0-9]{64}$/.test(policy?.version||''))throw Error('Reviewed notice required');
  if(projectId!==project||!['https://'+project+'-default-rtdb.asia-southeast1.firebasedatabase.app',
    'https://'+project+'.asia-southeast1.firebasedatabase.app'].includes(databaseURL)||
    typeof origin!=='string'||!origin.startsWith('https://')||new URL(origin).origin!==origin)
    throw Error('Explicit approved project, database and HTTPS origin required');
  const app=initializeApp({projectId,databaseURL,credential:applicationDefault()},'bloom-server');
  const deps=sdkAdapters(app,productionOnly);
  const handle=createTrustedHandler({...deps,origin,independent,release:independent?policy.version:false});
  const timer=independent?setInterval(()=>sweepExpiredCases(deps.store,'bloom',Date.now(),policy.version)
    .catch(()=>console.error('Community retention sweep failed')),3600000):null;
  timer?.unref();
  return {handle,close:()=>{clearInterval(timer);return deleteApp(app)}};
}

// Server-side operator job only. No HTTP endpoint can populate the admissions queue.
// The caller must establish the school's independent identity evidence beforehand.
export async function stageAdmission({auth,store},school,entry,{uid,alias,role,classId,child,expires},now=Date.now()){
  const {valid}=await import('./community.js');
  if(!valid(school)||!valid(entry)||!valid(uid)||!['student','teacher','parent','moderator'].includes(role)||
    typeof alias!=='string'||!alias.trim()||alias.length>64||!Number.isSafeInteger(expires)||
    expires<=now||expires>now+86400000)throw Error('Invalid assignment');
  const account=await auth.getUser(uid);
  if(account.uid!==uid||account.disabled||!account.emailVerified||
    !account.providerData.some(p=>p.providerId==='google.com'))throw Error('Unverified account');
  const proposal={uid,role,alias:alias.trim(),expires};
  if(role==='parent'){
    if(!valid(child)||child===uid)throw Error('Expected a child');
    proposal.child=child;
  }
  if(['teacher','student'].includes(role)){
    if(!valid(classId))throw Error('Expected an assigned class');
    proposal.classId=classId;
  }
  const result=await store.transact(school,current=>{
    if(!current||!current.members||current.members[uid]||current.admissions?.[entry]||
      Object.values(current.admissions||{}).some(a=>a.uid===uid&&a.expires>now)||
      (role==='parent'&&current.members[child]?.role!=='student'))throw Error('Unavailable assignment');
    const next=structuredClone(current);
    (next.admissions??={})[entry]=proposal;
    next.version++;
    return next;
  });
  if(!result?.committed)throw Error('Assignment conflict');
}
