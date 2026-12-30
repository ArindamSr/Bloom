// Server-only policy. A verified UID and school snapshot are supplied by the host.
import {createHash} from 'node:crypto';
import {preferences} from './src/preferences.js';
import {categories,audiences} from './learning-schema.js';
export class Rejection extends Error {
  constructor(status=403){super('Operation unavailable');this.status=status}
}
function allow(ok,status){if(!ok)throw new Rejection(status)}
export const valid=x=>typeof x==='string' && /^[A-Za-z0-9_-]{1,128}$/.test(x) && !(x in Object.prototype);
export function eligible(s,u,now=Date.now()){
  if(!valid(u))return false;
  const g=s.grants?.[u],m=s.members?.[u];
  if(!g||g.active!==true||!valid(s.noticeVersion)||g.notice!==s.noticeVersion||
    !Number.isSafeInteger(g.expires)||g.expires<=now||!/^([a-f0-9]{64})$/.test(g.address)||
    !['student','teacher','parent','moderator'].includes(g.profile)||
    (m&&(!m.active||g.profile!==m.role||g.address!==m.address||m.accepted!==s.noticeVersion)))return false;
  if(g.profile==='moderator')return g.adultVerified===true&&['initial','appeal'].includes(g.duty);
  if(g.profile!=='parent'&&(!valid(g.cohort)||(m&&g.cohort!==m.classId)))return false;
  if(g.profile==='teacher'&&g.educatorVerified!==true)return false;
  if(g.adultVerified===true)return !g.guardian;
  const parent=s.grants?.[g.guardian],consent=s.permissions?.[u];
  return g.profile==='student'&&g.adultVerified===false&&valid(g.guardian)&&
    parent?.profile==='parent'&&parent.adultVerified===true&&eligible(s,g.guardian,now)&&
    consent?.guardian===g.guardian&&consent.notice===s.noticeVersion&&consent.verified===true&&
    consent.enabled===true&&Number.isSafeInteger(consent.at)&&consent.at<=now;
}
const member=(s,u)=>valid(u)&&s.members?.[u]?.active===true&&
  (s.mode!=='community-v1'||eligible(s,u))?s.members[u]:null;
function reviewer(s,u,r){
  if(s.mode!=='community-v1')return s.members[u].role==='moderator'||(open(s)&&s.reviewers?.[u]===true&&r.author!==u&&r.reporter!==u);
  const g=s.grants?.[u];
  return g?.profile==='moderator'&&eligible(s,u)&&r.author!==u&&r.reporter!==u&&
    g.duty===(r.status==='appealed'||r.status==='resolved'?'appeal':'initial');
}
const open=s=>s.mode==='open-local'||s.mode==='community-v1'||s.mode==='public-demo';
const blocked=(s,a,b)=>s.blocks?.[a]?.[b]===true||s.blocks?.[b]?.[a]===true;
const enrolled=(s,u)=>member(s,u)?.role==='student' && (open(s)?s.members[u].accepted===s.noticeVersion:s.consent?.[u]===true &&
  (!s.noticeVersion || (s.consentLog?.[u]?.notice===s.noticeVersion &&
    s.consentLog[u].granted===true && linkedPair(s,u,s.consentLog[u].guardian))));
const linkedPair=(s,u,g)=>member(s,u)?.role==='student' && member(s,g)?.role==='parent'
  && s.members[u].guardian===g && s.members[g].child===u && s.guardians?.[u]?.[g]===true;
const family=(s,u,g)=>enrolled(s,u)&&linkedPair(s,u,g);
const assigned=(s,u,c)=>valid(c)&&member(s,u)?.classId===c&&s.classes?.[c]?.[u]===true;
const own=(s,u,p)=>enrolled(s,u)&&p.author===u;
function access(s,u,p,t){
  if(!p || p.hidden || !enrolled(s,p.author)||blocked(s,u,p.author))return false;
  if(t==='class')return assigned(s,p.author,p.classId)&&assigned(s,u,p.classId)&&
    (enrolled(s,u)||member(s,u)?.role==='teacher');
  return t==='parent' && family(s,p.author,p.guardian)&&(p.author===u||p.guardian===u);
}
function readable(s,u,p){
  return p && (own(s,u,p)||access(s,u,p,'class')||access(s,u,p,'parent'));
}
const shares=(a,b)=>a?(b?'both':'class'):(b?'parent':'private');
function context(s,u){
  const m=member(s,u);
  allow(m && ['student','teacher','parent','moderator','admin'].includes(m.role));
  return m;
}
function normalize(s){
  for(const k of ['posts','reports','challenges'])s[k]??=[];
  for(const p of s.posts){
    p.comments??={};
    for(const t of ['class','parent'])p.comments[t]??=[];
  }
  return s;
}
function targetOf(s,r){
  const p=s.posts.find(p=>p.id===r.postId);
  return r.commentId?p?.comments[r.thread].find(c=>c.id===r.commentId):p;
}
const day=86400000;
// Free-text reports can quote deleted material. Only reviewers see retained notes.
export function pruneCases(s,now){
  if(s.reports)s.reports=s.reports.filter(r=>!r.expiresAt||r.expiresAt>now);
}
export function view(snapshot,u,now=Date.now()){
  const s=normalize(structuredClone(snapshot)), m=context(s,u), role=m.role;
  pruneCases(s,now);
  const linked=role==='parent'&&linkedPair(s,m.child,u);
  const out={version:s.version,role,displayName:m.alias,noticeVersion:s.noticeVersion,
    posts:[],reports:[],challenges:[]};
  if(open(s)){
    allow(m.accepted===s.noticeVersion);
    out.independent=true;
    out.blockedUsers=Object.keys(s.blocks?.[u]||{}).map(id=>({key:addressKeyForBlock(u,id),alias:s.members[id]?.alias||'Former member'}));
    if(m.preferences)out.preferences=preferences(m.preferences);
    out.reviewer=s.reviewers?.[u]===true;
    if(role==='student')out.requested=!!m.request;
    if(role==='parent'&&s.mode==='community-v1')out.permissions=Object.entries(s.permissions||{})
      .filter(([k,a])=>a.guardian===u&&a.enabled&&s.grants?.[k]?.guardian===u)
      .map(([k])=>({entry:addressKeyForBlock(u,k),alias:s.members[k]?.alias||'Unregistered learner'}));
    if(role==='parent'&&!linked)out.requests=Object.entries(s.members)
      .filter(([k,a])=>member(s,k)&&a.role==='student'&&a.request?.to===m.address&&a.request.expires>now&&!blocked(s,k,u))
      .map(([,a])=>({entry:a.request.id,alias:a.alias}));
    if(role==='student'&&family(s,u,m.guardian))out.contact=s.members[m.guardian].alias;
  }
  if(role==='admin'){
    out.invitations=Object.entries(s.invitations||{}).filter(([,a])=>a.expires>now)
      .map(([entry,a])=>({entry,role:a.role,label:a.label,classId:a.classId,expires:a.expires}));
    out.accounts=Object.entries(s.members).filter(([,a])=>a.active===true&&a.role!=='admin')
      .map(([id,a])=>({id,alias:a.alias,role:a.role}));
    out.admissions=Object.entries(s.admissions||{}).filter(([,a])=>a.expires>now)
      .map(([key,a])=>({key,alias:a.alias,label:a.label,role:a.role,classId:a.classId,childName:s.members[a.child]?.alias}));
    out.roster=Object.entries(s.members).filter(([,a])=>a.role==='student').map(([id,a])=>({
      id,alias:a.alias,linked:linkedPair(s,id,a.guardian),consent:enrolled(s,id),
      assigned:assigned(s,id,a.classId),guardianName:s.members[a.guardian]?.alias
    }));
    return out;
  }
  if(role==='parent'){
    out.linked=linked;
    if(linked)out.childName=s.members[m.child].alias;
    out.consent=linked&&enrolled(s,m.child);
    if(!out.consent&&!open(s))return out;
  }
  if(role==='student'){
    out.linked=family(s,u,m.guardian);
    if(!enrolled(s,u))return {...out,blocked:true};
  }
  if(['teacher','student'].includes(role)&&assigned(s,u,m.classId))
    out.challenges=s.challenges.filter(c=>c.classId===m.classId&&!blocked(s,u,c.author)&&(s.mode!=='community-v1'||member(s,c.author))).map(({id,title,body,category,author})=>({
      title,body,category,...(open(s)?{id,mine:author===u,by:member(s,author)?.alias}:{} )
    }));
  for(const p of s.posts){
    if(!readable(s,u,p))continue;
    const comments={class:[],parent:[]};
    for(const t of Object.keys(comments))if(access(s,u,p,t))
      comments[t]=p.comments[t].filter(c=>!c.hidden&&!blocked(s,u,c.author)&&access(s,c.author,p,t)).map(({id,author,body,helpful})=>({
        id,author:s.members[author].alias,mine:author===u,body,
        ...(open(s)&&helpful&&(u===author||u===p.author)?{helpful:true}:{})
      }));
    const prev=s.posts.find(a=>a.id===p.previousId);
    out.posts.push({id:p.id,author:s.members[p.author].alias,mine:p.author===u,body:p.body,category:p.category,
      ...(open(s)?{moment:p.moment,ask:p.ask,
        ...(own(s,u,p)?{next:p.next}:{}),
        ...(p.challengeId&&out.challenges.some(c=>c.id===p.challengeId)?{challengeId:p.challengeId}:{})}:{}),
      createdAt:p.createdAt,hidden:!!p.hidden,comments,
      share:shares(access(s,u,p,'class'),access(s,u,p,'parent')),
      previousId:readable(s,u,prev)?prev.id:null});
  }
  for(const r of s.reports){
    const mod=reviewer(s,u,r),author=r.author===u,reporter=r.reporter===u;
    if(!mod&&!reporter&&!(author&&(r.decision==='hide'||r.status==='resolved')))continue;
    const entry={id:r.id,author:mod||author?s.members[r.author].alias:null,status:r.status,
      decision:r.decision,explanation:r.removed&&!mod?'Source removed':r.explanation,commentId:r.commentId,removed:r.removed};
    entry.canReview=mod&&['pending','appealed'].includes(r.status)&&(s.mode==='public-demo'||!s.noticeVersion||r.reviewer!==u);
    entry.canAppeal=author&&r.status==='reviewed'&&r.decision==='hide';
    if(mod||reporter)Object.assign(entry,{reporter:s.members[r.reporter].alias,reason:r.removed&&!mod?'Source removed':r.reason});
    if(reporter&&!mod&&!author)delete entry.explanation;
    if(mod||author)Object.assign(entry,{appeal:mod||!r.removed?r.appeal:undefined,snapshot:r.removed?'Source removed':r.snapshot});
    else entry.snapshot='Reported item';
    out.reports.push(entry);
  }
  return out;
}

export const fields={
  block:['post','commentId'],unblock:['entry'],erase:['confirmation'],revokePermission:['entry'],
  personalize:['settings'],forget:[],
  contact:['email'],respond:['entry','enable'],disconnect:[],
  invite:['email','label','assignment','classId','child'],cancel:['entry'],
  create:['body','category','share','previousId','moment','ask','next','challengeId'],share:['post','share'],delete:['post'],
  plan:['post','next'],helpful:['post','thread','commentId','enable'],
  reply:['post','thread','body'],challenge:['category','title','body'],
  report:['post','commentId','reason'],review:['caseId','decision','reason'],appeal:['caseId','reason'],
  link:['child','enable'],enroll:['child','enable'],consent:['enable','notice'],admit:['entry'],suspend:['account']
};
function string(x,max=500){
  allow(typeof x==='string'&&x.trim()&&x.length<=max,422);
  return x.trim();
}
export function addressKey(email){
  allow(typeof email==='string'&&email.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email),422);
  return createHash('sha256').update(email.toLowerCase()).digest('hex');
}
function registration(s,claims,now){
  allow(!s.members?.[claims.uid]&&claims.email_verified===true&&typeof claims.email==='string'&&valid(s.noticeVersion));
  const key=addressKey(claims.email);
  for(const [pending,group] of [[true,s.admissions],[false,s.invitations]]){
    for(const [entry,a] of Object.entries(group||{})){
      if(a.address===key&&a.notice===s.noticeVersion&&a.expires>now&&(!pending||a.uid===claims.uid))
        return {entry,pending,assignment:a.role,notice:a.notice,expires:a.expires};
    }
  }
  throw new Rejection();
}
export function accountView(s,claims,now=Date.now()){
  if(open(s)&&!s.members?.[claims.uid])return {registration:{independent:true,notice:s.noticeVersion}};
  if(s.members?.[claims.uid])return view(s,claims.uid,now);
  return {registration:registration(s,claims,now)};
}
export function applyRegistration(current,claims,input,now){
  if(open(current)){
    if(current.mode==='community-v1')allow(eligible(current,claims.uid,now)&&current.grants[claims.uid].profile===input.profile&&
      current.grants[claims.uid].address===addressKey(claims.email)&&current.registrationOpen===true);
    allow(input.op==='join'&&claims.email_verified===true&&valid(claims.uid)&&input.notice===current.noticeVersion);
    allow(['student','teacher','parent'].includes(input.profile)&&input.accept===true,422);
    const alias=string(input.alias,48);
    allow(!/[\p{Cc}\p{Cf}]/u.test(alias),422);
    const existing=current.members?.[claims.uid];
    if(existing){
      allow(existing.active&&existing.role===input.profile&&existing.alias===alias&&existing.accepted===input.notice,409);
      return current;
    }
    const s=structuredClone(current);
    const profile={active:true,alias,role:input.profile,accepted:input.notice,address:addressKey(claims.email)};
    if(profile.role!=='parent'){
      profile.classId=s.mode==='community-v1'?s.grants[claims.uid].cohort:'feed';
      allow(valid(profile.classId));
      ((s.classes??={})[profile.classId]??={})[claims.uid]=true;
    }
    (s.members??={})[claims.uid]=profile;
    s.version++;
    return s;
  }
  allow(input.op!=='join');
  const {entry,pending,notice}=registration(current,claims,now);
  allow(input.entry===entry&&input.notice===notice,409);
  const s=structuredClone(current);
  if(input.op==='withdraw'){
    allow(pending,409);
    delete s.admissions[entry];
  }else{
    const alias=string(input.alias,48);
    allow(input.op==='register'&&input.accept===true&&!/[\p{Cc}\p{Cf}]/u.test(alias),422);
    if(pending){
      allow(s.admissions[entry].alias===alias,409);
      return current;
    }
    allow(!s.admissions?.[entry]&&!Object.values(s.admissions||{}).some(a=>a.uid===claims.uid&&a.expires>now),409);
    (s.admissions??={})[entry]={...s.invitations[entry],uid:claims.uid,alias,acceptedAt:now};
    delete s.invitations[entry];
  }
  s.version++;
  return s;
}
function drop(s,p,t){
  delete p[t==='class'?'classId':'guardian'];
  p.comments[t]=[];
}
function addressKeyForBlock(u,id){
  return createHash('sha256').update(JSON.stringify([u,id])).digest('hex');
}
function splitFamily(s,child){
  const g=s.members[child]?.guardian;
  if(!g)return;
  if(s.members[g]?.child===child)delete s.members[g].child;
  delete s.members[child].guardian;
  if(s.guardians)delete s.guardians[child];
  for(const item of s.posts)if(item.author===child)drop(s,item,'parent');
}
function removeProfile(s,u,now){
  const m=s.members[u];
  if(m.child)splitFamily(s,m.child);
  if(m.guardian)splitFamily(s,u);
  for(const a of Object.values(s.members))if(a.request?.to===m.address)delete a.request;
  for(const group of Object.values(s.classes||{}))delete group[u];
  if(s.blocks){
    delete s.blocks[u];
    for(const group of Object.values(s.blocks))delete group[u];
  }
  s.posts=s.posts.filter(x=>x.author!==u);
  s.challenges=s.challenges.filter(x=>x.author!==u);
  const activeChallenges=new Set(s.challenges.map(x=>x.id));
  for(const x of s.posts){
    if(x.challengeId&&!activeChallenges.has(x.challengeId))delete x.challengeId;
    for(const t of ['parent','class'])x.comments[t]=x.comments[t].filter(c=>c.author!==u);
  }
  for(const r of s.reports){
    if([r.author,r.reporter,r.reviewer,r.appealReviewer].includes(u))r.expiresAt=Math.min(r.expiresAt||Infinity,now+7*day);
  }
  if(s.reviewers)delete s.reviewers[u];
  if(s.grants)delete s.grants[u];
  if(s.quotas)delete s.quotas[u];
  if(s.permissions)delete s.permissions[u];
  for(const a of Object.values(s.permissions||{}))if(a.guardian===u)a.enabled=false;
  delete s.receipts[u];
  s.members[u]={active:false,alias:'Former member',erasedAt:now};
}
export function command(current,u,c,now){
  const s=normalize(structuredClone(current)),m=context(s,u);
  if(open(s))allow(m.accepted===s.noticeVersion&&['create','share','reply','delete','challenge','report','review','appeal','contact','respond','disconnect','plan','helpful','personalize','forget','block','unblock','erase','revokePermission'].includes(c.op));
  pruneCases(s,now);
  allow(c&&valid(c.requestId)&&valid(c.op)&&Object.hasOwn(fields,c.op),422);
  allow(Object.keys(c).every(k=>['requestId','version','op',...fields[c.op]].includes(k)),422);
  const hash=createHash('sha256').update(JSON.stringify(c)).digest('hex');
  const receipts=((s.receipts??={})[u]??={});
  if(receipts[c.requestId]){
    allow(receipts[c.requestId]===hash,409);
    return current;
  }
  allow(c.version===s.version,409);
  const p=s.posts.find(a=>a.id===c.post);
  const id='item-'+(s.version+1);
  const r=s.reports.find(a=>a.id===c.caseId);
  switch(c.op){
    case 'revokePermission':{
      allow(s.mode==='community-v1'&&m.role==='parent');
      const child=Object.keys(s.permissions||{}).find(k=>addressKeyForBlock(u,k)===c.entry);
      allow(child&&s.permissions[child].guardian===u&&s.permissions[child].enabled);
      s.permissions[child].enabled=false;
      s.permissions[child].withdrawnAt=now;
      if(s.members[child]){
        splitFamily(s,child);
        delete s.members[child].request;
        for(const item of s.posts){
          if(item.author===child)drop(s,item,'class');
          item.comments.class=item.comments.class.filter(x=>x.author!==child);
        }
      }
      break;
    }
    case 'erase':
      allow(open(s)&&c.confirmation==='DELETE',422);
      removeProfile(s,u,now);
      break;
    case 'block':{
      allow(open(s)&&p&&!p.hidden&&readable(s,u,p));
      const target=c.commentId?['class','parent'].filter(t=>access(s,u,p,t))
        .flatMap(t=>p.comments[t]).find(x=>x.id===c.commentId&&!x.hidden):p;
      allow(target&&target.author!==u&&!blocked(s,u,target.author));
      ((s.blocks??={})[u]??={})[target.author]=true;
      if(m.guardian===target.author)splitFamily(s,u);
      if(m.child===target.author)splitFamily(s,target.author);
      break;
    }
    case 'unblock':{
      allow(open(s));
      const other=Object.keys(s.blocks?.[u]||{}).find(k=>addressKeyForBlock(u,k)===c.entry);
      allow(other);
      delete s.blocks[u][other];
      break;
    }
    case 'personalize':{
      allow(open(s));
      let prefs;
      try{prefs=preferences(JSON.parse(c.settings))}catch{}
      allow(prefs,422);
      m.preferences=prefs;
      break;
    }
    case 'forget':
      allow(open(s));delete m.preferences;break;
    case 'contact':{
      allow(open(s)&&m.role==='student'&&!m.guardian);
      const to=addressKey(c.email);
      if(s.mode==='community-v1'&&s.grants[u].guardian)allow(to===s.grants[s.grants[u].guardian].address);
      allow(to!==m.address,422);
      m.request={id,to,expires:now+day};
      break;
    }
    case 'respond':{
      allow(open(s)&&m.role==='parent'&&!m.child&&typeof c.enable==='boolean');
      const pair=Object.entries(s.members).find(([,a])=>a.request?.id===c.entry);
      allow(pair);
      const [child,a]=pair;
      if(s.mode==='community-v1'&&s.grants[child]?.guardian)allow(s.grants[child].guardian===u);
      allow(enrolled(s,child)&&!blocked(s,u,child)&&!a.guardian&&a.request.to===m.address&&a.request.expires>now);
      delete a.request;
      if(c.enable){
        m.child=child;a.guardian=u;
        (s.guardians??={})[child]={[u]:true};
      }
      break;
    }
    case 'disconnect':{
      allow(open(s)&&['student','parent'].includes(m.role));
      if(m.request){delete m.request;break}
      const child=m.role==='student'?u:m.child;
      const g=member(s,child)?.guardian;
      allow(linkedPair(s,child,g));
      delete s.members[g].child;delete s.members[child].guardian;
      delete s.guardians[child];
      for(const post of s.posts)if(post.author===child)drop(s,post,'parent');
      break;
    }
    case 'invite':{
      allow(m.role==='admin'&&valid(s.noticeVersion));
      const role=c.assignment,address=addressKey(c.email);
      allow(['student','teacher','parent','moderator'].includes(role)&&
        !/[\p{Cc}\p{Cf}]/u.test(c.label),422);
      const entry={address,role,label:string(c.label,48),notice:s.noticeVersion,expires:now+86400000,by:u};
      if(role==='parent'){
        const child=member(s,c.child);
        allow(child?.role==='student'&&!child.guardian&&!c.classId);
        entry.child=c.child;
      }else if(role==='student'||role==='teacher'){
        allow(valid(c.classId)&&!c.child,422);
        entry.classId=c.classId;
      }else allow(!c.child&&!c.classId,422);
      for(const group of [s.invitations,s.admissions]){
        allow(!group?.[id]&&!Object.values(group||{}).some(a=>a.address===address&&a.expires>now),409);
      }
      (s.invitations??={})[id]=entry;
      break;
    }
    case 'cancel':{
      allow(m.role==='admin'&&valid(c.entry)&&(s.invitations?.[c.entry]||s.admissions?.[c.entry]));
      delete s.invitations?.[c.entry];
      delete s.admissions?.[c.entry];
      break;
    }
    case 'suspend':{
      const profile=member(s,c.account);
      allow(m.role==='admin'&&profile&&profile.role!=='admin');
      profile.active=false;
      (s.suspensions??={})[c.account]={by:u,at:now};
      for(const group of Object.values(s.classes||{}))delete group[c.account];
      const child=profile.role==='student'?c.account:profile.role==='parent'?profile.child:null;
      if(child){
        (s.consent??={})[child]=false;
        delete s.guardians?.[child];
        for(const post of s.posts){
          if(post.author===child){drop(s,post,'class');drop(s,post,'parent')}
          post.comments.class=post.comments.class.filter(x=>x.author!==child);
        }
      }
      break;
    }
    case 'admit':{
      const a=valid(c.entry)&&s.admissions?.[c.entry];
      if(a?.address)allow(a.notice===s.noticeVersion&&a.acceptedAt);
      allow(m.role==='admin'&&a&&Number.isSafeInteger(a.expires)&&a.expires>now&&valid(a.uid)&&!s.members[a.uid]&&
        ['student','teacher','parent','moderator'].includes(a.role));
      const profile={active:true,role:a.role,alias:string(a.alias,64)};
      if(a.role==='teacher'||a.role==='student'){
        allow(valid(a.classId));
        profile.classId=a.classId;
        ((s.classes??={})[a.classId]??={})[a.uid]=true;
      }
      if(a.role==='parent'){
        const child=member(s,a.child);
        allow(child?.role==='student'&&!child.guardian);
        profile.child=a.child;
        child.guardian=a.uid;
      }
      s.members[a.uid]=profile;
      delete s.admissions[c.entry];
      (s.admissionAudit??={})[a.uid]={by:u,at:now,role:a.role};
      break;
    }
    case 'plan':
      allow(open(s)&&p&&own(s,u,p)&&!p.hidden);
      if(c.next==='')delete p.next;
      else p.next=string(c.next,180);
      break;
    case 'helpful':{
      allow(open(s)&&p&&own(s,u,p)&&access(s,u,p,c.thread)&&typeof c.enable==='boolean');
      const comment=p.comments[c.thread].find(x=>x.id===c.commentId);
      allow(comment&&!comment.hidden&&comment.author!==u&&!blocked(s,u,comment.author)&&access(s,comment.author,p,c.thread));
      comment.helpful=c.enable;
      break;
    }
    case 'create':
    case 'share':{
      allow(enrolled(s,u));
      let item=p;
      if(c.op==='create'){
        allow(categories.includes(c.category),422);
        if(c.previousId)allow(s.posts.some(x=>x.id===c.previousId&&own(s,u,x)&&!x.hidden));
        item={id,author:u,createdAt:now,body:string(c.body,1000),category:c.category,
          previousId:c.previousId||null,comments:{class:[],parent:[]}};
        if(c.moment||c.ask||c.next||c.challengeId)allow(open(s));
        if(c.moment!==undefined){
          allow(['Practice','Stuck','Experiment','Breakthrough'].includes(c.moment),422);
          item.moment=c.moment;
        }
        if(c.ask!==undefined){
          allow(['Hint','Question','Encouragement'].includes(c.ask),422);
          item.ask=c.ask;
        }
        if(c.next!==undefined)item.next=string(c.next,180);
        if(c.challengeId!==undefined){
          allow(assigned(s,u,m.classId)&&s.challenges.some(x=>x.id===c.challengeId&&!blocked(s,u,x.author)&&x.classId===m.classId&&x.category===c.category));
          item.challengeId=c.challengeId;
        }
        s.posts.push(item);
      }else allow(item&&own(s,u,item)&&!item.hidden);
      const targets=audiences[c.share===undefined?'private':c.share];
      allow(Array.isArray(targets)&&typeof (c.share??'private')==='string',422);
      if(targets.includes('class')){
        allow(assigned(s,u,m.classId));item.classId=m.classId;
      }else drop(s,item,'class');
      if(targets.includes('parent')){
        allow(family(s,u,m.guardian));item.guardian=m.guardian;
      }else drop(s,item,'parent');
      break;
    }
    case 'delete':
      allow(p&&own(s,u,p));
      s.posts=s.posts.filter(x=>x!==p);
      for(const x of s.posts)if(x.previousId===p.id)delete x.previousId;
      break;
    case 'reply':
      allow(access(s,u,p,c.thread));
      p.comments[c.thread].push({id,author:u,body:string(c.body,400)});
      break;
    case 'challenge':
      allow(m.role==='teacher'&&assigned(s,u,m.classId)&&categories.includes(c.category));
      s.challenges.unshift({...(open(s)?{id,author:u}:{}),classId:m.classId,title:string(c.title,70),body:string(c.body,300),category:c.category});
      break;
    case 'report':{
      allow(p&&!p.hidden&&readable(s,u,p));
      if(c.commentId!==undefined)allow(valid(c.commentId),422);
      const thread=['class','parent'].find(t=>access(s,u,p,t)&&p.comments[t].some(x=>x.id===c.commentId));
      const target=c.commentId?p.comments[thread]?.find(x=>x.id===c.commentId):p;
      allow(target&&!target.hidden&&target.author!==u&&!blocked(s,u,target.author));
      allow(!s.reports.some(x=>x.postId===p.id&&x.commentId===c.commentId&&['pending','appealed'].includes(x.status)),409);
      s.reports.push({id,postId:p.id,...(thread?{thread,commentId:c.commentId}:{}),author:target.author,
        reporter:u,status:'pending',snapshot:target.body,reason:string(c.reason)});
      break;
    }
    case 'review':{
      allow(r&&reviewer(s,u,r)&&['pending','appealed'].includes(r.status)&&['hide','keep'].includes(c.decision));
      allow(s.mode==='public-demo'||!s.noticeVersion||r.reviewer!==u);
      if(r.status==='appealed')r.appealReviewer=u;
      else r.reviewer=u;
      const target=targetOf(s,r);allow(target||r.removed);
      r.status=r.status==='pending'?'reviewed':'resolved';
      r.explanation=string(c.reason);r.decision=c.decision;
      if(target&&!r.removed)target.hidden=c.decision==='hide';
      break;
    }
    case 'appeal':
      allow(r&&r.author===u&&r.status==='reviewed'&&r.decision==='hide'&&
        (m.role!=='student'||enrolled(s,u))&&(m.role!=='parent'||family(s,m.child,u)));
      r.appeal=string(c.reason);r.status='appealed';break;
    case 'link':
    case 'enroll':
    case 'consent':{
      const child=c.op==='consent'?m.child:c.child;
      const student=member(s,child);
      allow(student?.role==='student'&&typeof c.enable==='boolean');
      const guardian=student.guardian;
      if(c.op==='consent'){
        allow(linkedPair(s,child,u));
        allow(!s.noticeVersion||s.noticeVersion===c.notice,409);
        allow(enrolled(s,child)!==c.enable,409);
        (s.consentLog??={})[child]={guardian:u,notice:s.noticeVersion||'lab',granted:c.enable,at:now};
        (s.consent??={})[child]=c.enable;
      }else{
        allow(m.role==='admin');
        if(c.op==='link'){
          allow(member(s,guardian)?.role==='parent'&&s.members[guardian].child===child);
          allow(Boolean(s.guardians?.[child]?.[guardian])!==c.enable,409);
          ((s.guardians??={})[child]??={})[guardian]=c.enable;
          (s.consent??={})[child]=false;
        }else ((s.classes??={})[student.classId]??={})[child]=c.enable;
      }
      // A fresh grant after a notice change must never republish earlier work.
      if(!c.enable||c.op==='link'||c.op==='consent'){
        for(const post of s.posts){
          if(post.author===child){
            drop(s,post,'class');
            if(c.op!=='enroll')drop(s,post,'parent');
          }
          post.comments.class=post.comments.class.filter(x=>x.author!==child);
        }
      }
      break;
    }
    default:throw new Rejection();
  }
  for(const item of s.reports){
    const post=s.posts.find(x=>x.id===item.postId);
    if(!item.removed && (!targetOf(s,item)||(!item.commentId&&post&&!post.classId&&!post.guardian))){
      item.removed=true;
      delete item.snapshot;
      item.expiresAt=now+7*day;
    }
    if(item.removed&&(item.status==='resolved'||item.decision==='keep'))
      item.expiresAt=Math.min(item.expiresAt,now+day);
  }
  if(c.op!=='erase')receipts[c.requestId]=hash;
  s.version++;
  return s;
}

// For a future Admin SDK host. Never accepts an actor from the request body.
export async function verifiedCommunity({auth,db},token,school,cmd){
  allow(valid(school));
  const {uid}=await auth.verifyIdToken(token,true);
  const room=db.ref('rooms/'+school);
  const snap=await room.get();
  allow(snap.exists());
  if(!cmd)return view(snap.val(),uid);
  const now=Date.now();
  const result=await room.transaction(value=>value?command(value,uid,cmd,now):undefined);
  allow(result.committed,409);
  return view(result.snapshot.val(),uid);
}
