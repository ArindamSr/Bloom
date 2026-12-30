// No listener, SDK initialization, environment discovery or fixture fallback.
// Mount on the explicitly configured same-origin host only.
import {accountView,addressKey,applyRegistration,command,fields,pruneCases,Rejection,valid,eligible} from './community.js';
import {categories,audiences} from './learning-schema.js';
import {ProviderError} from './ai-provider.js';
import {staffed} from './release.js';

const errors={
  400:'bad_request',401:'authentication_required',403:'access_denied',404:'unknown_route',
  405:'post_required',409:'conflict',413:'too_large',415:'json_required',
  422:'invalid_command',429:'slow_down',503:'unavailable'
};
function requireThat(condition,status=400){
  if(!condition)throw new Rejection(status);
}
function header(req,key){
  const values=req.headersDistinct[key];
  requireThat(!values||values.length===1);
  return values?.[0];
}
const text=(value,max)=>typeof value==='string' && value.trim().length>0 &&
  value.length<=max && value.isWellFormed() && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value);
const optional=new Set(['create.share','create.previousId','report.commentId','block.commentId','consent.notice','invite.classId','invite.child']);
for(const name of ['moment','ask','next','challengeId'])optional.add('create.'+name);
function validate(input){
  const {op,version,requestId}=input;
  requireThat(valid(op)&&Object.hasOwn(fields,op)&&valid(requestId)&&
    Number.isSafeInteger(version)&&version>=0,422);
  const keys=fields[op];
  requireThat(Object.keys(input).every(k=>['op','version','requestId',...keys].includes(k)),422);
  const out={op,version,requestId};
  for(const key of keys){
    if(!Object.hasOwn(input,key)&&optional.has(op+'.'+key))continue;
    const x=input[key];
    let ok;
    switch(key){
      case 'settings':ok=op==='personalize'&&text(x,3600);break;
      case 'next':ok=text(x,180)||(op==='plan'&&x==='');break;
      case 'email':ok=text(x,254);break;
      case 'label':ok=text(x,48);break;
      case 'body':ok=text(x,op==='create'?1000:op==='reply'?400:300);break;
      case 'reason':ok=text(x,500);break;
      case 'title':ok=text(x,70);break;
      case 'category':ok=categories.includes(x);break;
      case 'share':ok=typeof x==='string'&&Object.hasOwn(audiences,x);break;
      case 'thread':ok=x==='class'||x==='parent';break;
      case 'decision':ok=x==='hide'||x==='keep';break;
      case 'enable':ok=typeof x==='boolean';break;
      default:ok=valid(x);
    }
    requireThat(ok,422);
    out[key]=x;
  }
  return out; // fixed property order for retry receipts
}

async function parse(req){
  requireThat(/^application\/json(?:\s*;\s*charset=utf-8)?$/i.test(header(req,'content-type')||'')
    && !header(req,'content-encoding'),415);
  const max=8192;
  requireThat(Number(header(req,'content-length')||0)<=max,413);
  let size=0;
  const chunks=[];
  for await(const chunk of req.iterator({destroyOnReturn:false})){
    size+=chunk.length;
    requireThat(size<=max,413);
    chunks.push(chunk);
  }
  try{
    const raw=new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
    const value=JSON.parse(raw);
    requireThat(value&&Object.getPrototypeOf(value)===Object.prototype);
    // The protocol is flat. Count key tokens before JSON duplicate-key collapse.
    requireThat(Object.values(value).every(v=>v!==null&&typeof v!=='object'));
    const tokens=raw.match(/"(?:[^"\\]|\\.)*"\s*:/g)||[];
    requireThat(tokens.length===Object.keys(value).length);
    return value;
  }catch{throw new Rejection(400)}
}

const invalidAuth=new Set(['auth/argument-error','auth/id-token-expired','auth/id-token-revoked',
  'auth/invalid-id-token','auth/user-disabled','auth/user-not-found']);
async function identity(verifier,req){
  const match=/^Bearer ([A-Za-z0-9._-]{1,8192})$/.exec(header(req,'authorization')||'');
  requireThat(match,401);
  let claims;
  try{claims=await verifier.verifyIdToken(match[1],true)}
  catch(e){throw new Rejection(invalidAuth.has(e?.code)?401:503)}
  requireThat(valid(claims?.uid)&&claims.sub===claims.uid&&claims.firebase?.sign_in_provider==='google.com'
    && Number.isSafeInteger(claims.exp)&&claims.exp*1000>Date.now()&&!claims.revoked&&!claims.disabled,401);
  return claims;
}
function checkRoom(room){
  requireThat(room,403);
  requireThat(Number.isSafeInteger(room.version)&&room.version>=0&&room.version<Number.MAX_SAFE_INTEGER,503);
}
function approvedOrigin(origin){
  try{
    const url=new URL(origin);
    if(url.origin===origin && (url.protocol==='https:' ||
      (url.protocol==='http:' && ['localhost','127.0.0.1'].includes(url.hostname))))return url;
  }catch{}
}

export function createTrustedHandler({origin,verifier,store,independent=false,gateway,release=false}={}){
  const base=approvedOrigin(origin);
  return async function handle(req,res){
    const reply=(status,result)=>{
      res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store',
        'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin',
        'Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",
        ...(status===405?{Allow:'POST'}:{}),...(status===401?{'WWW-Authenticate':'Bearer'}:{})});
      res.end(JSON.stringify(result));
    };
    try{
      requireThat(base&&typeof verifier?.verifyIdToken==='function'&&
        typeof store?.read==='function'&&typeof store?.transact==='function',503);
      requireThat(req.method==='POST',405);
      requireThat(header(req,'host')===base.host&&header(req,'origin')===origin&&
        (!req.headers['sec-fetch-site']||header(req,'sec-fetch-site')==='same-origin')&&
        !req.headers['x-test-session']&&!req.headers.forwarded&&!req.headers['x-forwarded-host'],403);
      if(release){
        requireThat(independent&&base.protocol==='https:'&&/^[a-f0-9]{64}$/.test(release)&&!gateway&&typeof verifier.checkAccount==='function',503);
        requireThat(!req.headers['x-bloom-key'],403);
      }else if(independent)requireThat(['localhost','127.0.0.1'].includes(base.hostname),403);
      const route=independent?/^\/v1\/(bloom)\/(view|command|registration|ai)$/.exec(req.url):
        /^\/v1\/schools\/([A-Za-z0-9_-]+)\/(view|command|registration)$/.exec(req.url);
      requireThat(route&&valid(route[1]),404);
      const [,school,operation]=route;
      const input=await parse(req);
      if(operation==='view')requireThat(Object.keys(input).length===0);
      const cmd=operation==='command'?validate(input):null;
      const registering=operation==='registration';
      if(registering&&independent){
        requireThat(input.op==='join'&&valid(input.notice)&&valid(input.profile)&&input.accept===true&&
          text(input.alias,48)&&Object.keys(input).length===5,422);
      }else if(registering){
        requireThat(valid(input.entry)&&valid(input.notice)&&(
          (input.op==='register'&&input.accept===true&&text(input.alias,48)&&Object.keys(input).length===5)||
          (input.op==='withdraw'&&Object.keys(input).length===3)),422);
      }
      const claims=await identity(verifier,req);
      if(independent)requireThat(claims.email_verified===true&&typeof claims.email==='string',403);
      if(release){
        requireThat(operation!=='ai',404);
        const verified=await verifier.checkAccount(claims.uid);
        requireThat(verified&&addressKey(verified)===addressKey(claims.email),403);
        if(cmd?.op==='erase')requireThat(Number.isSafeInteger(claims.auth_time)&&Math.abs(Date.now()-claims.auth_time*1000)<300000,401);
      }
      const checkMode=(s,after=false)=>{
        if(!release)return requireThat(s.mode!=='community-v1'&&s.mode!=='public-demo'&&independent===(s.mode==='open-local'),403);
        requireThat(s.mode==='community-v1'&&s.enabled===true&&s.noticeVersion===release,403);
        if(after&&cmd?.op==='erase')return;
        const grant=s.grants?.[claims.uid],m=s.members?.[claims.uid];
        requireThat(eligible(s,claims.uid)&&grant.address===addressKey(claims.email),403);
        if(grant.profile==='moderator')requireThat(m&&(!cmd||cmd.op==='review')&&!registering,403);
        if(m)requireThat(m.active===true&&m.address===grant.address&&m.role===grant.profile,403);
        if(registering)requireThat(input.profile===grant.profile&&s.registrationOpen===true&&staffed(s),403);
        if(cmd&&['create','share','reply','challenge','contact','respond'].includes(cmd.op)&&
          !(cmd.op==='share'&&cmd.share==='private')&&!(cmd.op==='respond'&&!cmd.enable))requireThat(staffed(s),503);
      };
      if(operation==='ai'){
        requireThat(typeof gateway==='function',503);
        const current=await store.read(school);
        checkRoom(current);checkMode(current);
        const m=current.members?.[claims.uid];
        requireThat(m?.active===true&&current.noticeVersion&&m.accepted===current.noticeVersion&&
          ['student','teacher','parent'].includes(m.role),403);
        try{
          const data=await gateway(claims.uid,header(req,'x-bloom-key'),input);
          return reply(200,{data});
        }catch(e){
          if(e instanceof ProviderError)return reply(e.status,{error:e.message});
          throw e;
        }
      }
      let room;
      if(cmd||registering){
        let checked;
        if(cmd?.op==='admit'){
          const before=await store.read(school);
          const actor=before?.members?.[claims.uid];
          requireThat(actor?.active===true&&actor.role==='admin',403);
          const proposal=before.admissions?.[cmd.entry];
          if(proposal){
            requireThat(typeof verifier.checkAccount==='function',503);
            const email=await verifier.checkAccount(proposal.uid);
            requireThat(email,403);
            checked={uid:proposal.uid,address:addressKey(email)};
          }
        }
        let evaluated=false;
        const result=await store.transact(school,current=>{
          checkRoom(current);
          checkMode(current);
          if(cmd?.op==='admit'){
            const a=current.admissions?.[cmd.entry];
            if(a)requireThat(checked&&checked.uid===a.uid&&(!a.address||a.address===checked.address),403);
          }
          const now=Date.now();
          const next=registering?applyRegistration(current,claims,input,now):command(current,claims.uid,cmd,now);
          const protective=cmd&&(['erase','delete','block','revokePermission','disconnect','forget'].includes(cmd.op)||
            (cmd.op==='share'&&cmd.share==='private'));
          if(release&&next!==current&&!protective){
            const quota=(next.quotas??={})[claims.uid];
            const period=quota?.until>now?quota:{until:now+60000,count:0};
            requireThat(period.count<30,429);
            period.count++;
            next.quotas[claims.uid]=period;
            requireThat(Buffer.byteLength(JSON.stringify(next))<=4*1024*1024,503);
          }
          evaluated=true;
          return next;
        });
        requireThat(result?.committed===true,409);
        requireThat(evaluated&&result.value,503);
        room=result.value;
      }else room=await store.read(school);
      checkRoom(room);
      checkMode(room,true);
      const projection=cmd?.op==='erase'?{erased:true}:registering&&input.op==='withdraw'?{withdrawn:true}:accountView(room,claims);
      if(release&&projection.registration)projection.registration.approvedProfile=room.grants[claims.uid].profile;
      // The only response data comes from policy projections, never storage metadata.
      reply(200,{data:projection});
    }catch(error){
      if(!req.readableEnded)req.resume();
      const code=error instanceof Rejection&&Object.hasOwn(errors,error.status)?error.status:503;
      reply(code,{error:errors[code]});
    }
  };
}

// Adapter for an explicitly supplied privileged Database instance. No implicit app.
export function transactionStore(db){
  if(typeof db?.ref!=='function')throw new Error('Database dependency required');
  const ref=school=>{
    requireThat(valid(school),403);
    return db.ref('rooms/'+school);
  };
  return {
    async read(school){return (await ref(school).get()).val()},
    async transact(school,apply){
      const target=ref(school);
      // A one-shot get can release the local cache before transaction() starts.
      // Pin this ref for the operation, but authorize only inside each retry.
      const pin=()=>{};
      target.on?.('value',pin);
      try{
        requireThat((await target.get()).exists(),403);
        let failure;
        const result=await target.transaction(current=>{
          if(current===null)return;
          try{return apply(current)}
          catch(error){failure=error;return undefined}
        },undefined,false);
        if(failure)throw failure;
        return result.committed?{committed:true,value:result.snapshot.val()}:{committed:false};
      }finally{target.off?.('value',pin)}
    }
  };
}

// Call from an authenticated maintenance worker only. No HTTP route invokes this.
export async function sweepExpiredCases(store,school,now=Date.now(),release){
  requireThat(typeof store?.transact==='function'&&valid(school)&&Number.isSafeInteger(now)&&now>0,503);
  let removed=0;
  const result=await store.transact(school,current=>{
    checkRoom(current);
    if(release)requireThat(current.mode==='community-v1'&&current.noticeVersion===release,403);
    removed=0;
    const next=structuredClone(current);
    pruneCases(next,now);
    removed=(current.reports?.length||0)-(next.reports?.length||0);
    for(const [uid,m] of Object.entries(next.members||{})){
      if(m.request?.expires<=now){delete m.request;removed++}
      if(m.erasedAt&&m.erasedAt+7*86400000<=now&&!next.reports?.some(r=>[r.author,r.reporter,r.reviewer,r.appealReviewer].includes(uid))){
        delete next.members[uid];removed++;
      }
    }
    for(const [uid,q] of Object.entries(next.quotas||{}))if(q.until<=now){delete next.quotas[uid];removed++}
    for(const group of [next.invitations,next.admissions]){
      for(const [id,proposal] of Object.entries(group||{})){
        if(proposal.expires<=now){delete group[id];removed++}
      }
    }
    if(!removed)return current;
    next.version++;
    return next;
  });
  requireThat(result?.committed===true,409);
  return removed;
}
