// No listeners, accounts or cloud mutations on import.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {valid,eligible,addressKey,Rejection} from './community.js';

export function targetOrigin(value){
  const u=new URL(value);
  if(u.origin!==value||u.protocol!=='https:'||u.port||
     !/^(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$/.test(u.hostname)||
     /\.(local|invalid|localhost|test|example)$/.test(u.hostname))throw Error('Public HTTPS origin required');
  return value;
}
export function getPolicy(env){
  const notice=env.BLOOM_PUBLIC_NOTICE?.trim();
  if(!notice||notice.length<200||notice.length>32000||!env.BLOOM_SUPPORT_EMAIL||
    !notice.includes(env.BLOOM_SUPPORT_EMAIL)||!env.BLOOM_OPERATOR||!notice.includes(env.BLOOM_OPERATOR)||
    !env.BLOOM_SITE_ORIGIN||targetOrigin(env.BLOOM_SITE_ORIGIN)===targetOrigin(env.BLOOM_ORIGIN))
    throw Error('Missing public policy or distinct origins');
  addressKey(env.BLOOM_SUPPORT_EMAIL);
  const version=createHash('sha256').update(notice).digest('hex');
  if(env.BLOOM_REVIEWED_NOTICE_SHA256!==version)throw Error('Notice changed');
  return {version,notice};
}
export function releaseHtml(){
  const source=readFileSync(new URL('./personal.html',import.meta.url),'utf8');
  const html=source.replace('studio personal"','studio personal release"')
    .replace(/<small>New here\?[^]*?<!-- end sign-in -->/,
      '<small>Use the Google account approved for your profile. Young learners need verified guardian permission before joining.</small><a href="/notice" target="_blank" rel="noopener">Terms, privacy and support</a>')
    .replace(/<details><summary>Do I need to use AI\?[^]*?<\/details>/,'')
    .replace('all students and teachers in the community','students and teachers assigned to your feed');
  if(!html.includes('personal release')||html.includes('Local preview')||!html.includes('href="/notice"'))throw Error('Review sign-in template');
  return html;
}
export function staffed(room,now=Date.now()){
  return ['initial','appeal'].every(duty=>Object.entries(room.grants||{}).some(([id,g])=>
    g.profile==='moderator'&&g.duty===duty&&room.members?.[id]?.active&&eligible(room,id,now)));
}
// No web route. Create a disabled workspace exactly once on an operator-selected DB.
export async function initializeCommunity(db,notice){
  if(!/^[a-f0-9]{64}$/.test(notice))throw new Rejection(422);
  const initial={mode:'community-v1',version:1,noticeVersion:notice,enabled:false,registrationOpen:false};
  const tx=await db.ref('rooms/bloom').transaction(value=>value===null?initial:undefined,undefined,false);
  if(!tx.committed)throw new Rejection(409);
}
export async function changeAccess(store,{version,notice,enabled,registrationOpen}){
  if(typeof enabled!=='boolean'||typeof registrationOpen!=='boolean'||(registrationOpen&&!enabled))throw new Rejection(422);
  const result=await store.transact('bloom',room=>{
    if(room?.mode!=='community-v1'||room.noticeVersion!==notice||room.version!==version)throw new Rejection(409);
    if(registrationOpen&&!staffed(room))throw new Rejection(403);
    return {...room,enabled,registrationOpen,version:version+1};
  });
  if(!result.committed)throw new Rejection(409);
}
// Called only from a trusted operator process after human verification.
// Do not expose this function over the browser API.
export async function provision({store,verifier},record,now=Date.now()){
  const {uid,email,profile,cohort,duty,guardian,expires,notice,adultVerified,educatorVerified}=record;
  if(!valid(uid)||!valid(notice)||!['student','parent','teacher','moderator'].includes(profile)||
    !Number.isSafeInteger(expires)||expires<=now||expires>now+366*86400000||
    typeof adultVerified!=='boolean'||(profile!=='student'&&!adultVerified)||
    (profile==='teacher'&&educatorVerified!==true)||
    (profile==='moderator'&&!['initial','appeal'].includes(duty))||
    (['teacher','student'].includes(profile)&&!valid(cohort))||
    (!adultVerified&&(!valid(guardian)||guardian===uid||record.guardianConsentVerified!==true)))
    throw new Rejection(422);
  const checked=await verifier.checkAccount(uid);
  if(!checked||addressKey(checked)!==addressKey(email))throw new Rejection(403);
  return store.transact('bloom',room=>{
    if(room?.mode!=='community-v1'||room.noticeVersion!==notice||room.members?.[uid]||room.grants?.[uid])throw new Rejection(409);
    const s=structuredClone(room);
    if(Object.values(s.grants||{}).some(g=>g.address===addressKey(checked)))throw new Rejection(409);
    const g={profile,active:true,notice,address:addressKey(checked),adultVerified,expires};
    if(profile==='moderator'){
      g.duty=duty;
      (s.members??={})[uid]={active:true,role:'moderator',alias:duty==='initial'?'Report reviewer':'Appeals reviewer',address:g.address,accepted:notice};
    }
    if(profile==='teacher')g.educatorVerified=true;
    if(['student','teacher'].includes(profile))g.cohort=cohort;
    if(profile==='student'&&Object.values(s.grants||{}).some(a=>a.profile==='student'&&a.cohort===cohort&&a.adultVerified!==adultVerified))throw new Rejection(403);
    if(!adultVerified){
      if(!eligible(s,guardian,now)||s.grants[guardian].profile!=='parent'||!s.members?.[guardian]?.active)throw new Rejection(403);
      g.guardian=guardian;
      (s.permissions??={})[uid]={guardian,at:now,notice,verified:true,enabled:true};
    }
    (s.grants??={})[uid]=g;
    s.version++;
    return s;
  });
}
