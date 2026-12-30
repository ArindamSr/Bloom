// This module is included inside a request-scoped closure by build-garden.js.
const hashes=new Map();
async function prepare(value){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
 hashes.set(value,Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join(''));
}
function createHash(name){
 return {update(value){return {digest(){
   requireThat(name==='sha256'&&hashes.has(value),503);
   return hashes.get(value);
 }}}};
}
const result=(status,data)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
async function identity(token){
 requireThat(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)&&token.length<=8192,401);
 const response=await fetch('https://identitytoolkit.googleapis.com/v1/accounts:lookup?key='+env.BLOOM_WEB_KEY,{
  method:'POST',redirect:'error',headers:{'Content-Type':'application/json'},body:JSON.stringify({idToken:token})});
 requireThat(response.ok,response.status===400?401:503);
 const user=(await response.json()).users?.[0];
 const claims=JSON.parse(atob(token.split('.')[1].replaceAll('-','+').replaceAll('_','/')));
 requireThat(valid(user?.localId)&&user.localId===claims.sub&&!user.disabled&&user.emailVerified===true&&
  claims.email_verified===true&&claims.email===user.email&&claims.aud===projectId&&
  claims.iss==='https://securetoken.google.com/'+projectId&&claims.firebase?.sign_in_provider==='google.com'&&
  Number.isSafeInteger(claims.auth_time)&&claims.auth_time>=Number(user.validSince)&&
  Number.isSafeInteger(claims.exp)&&claims.exp*1000>Date.now(),401);
 return {...claims,uid:user.localId};
}
try{
 const h=request.headers;
 requireThat(request.method==='POST',405);
 requireThat(new URL(request.url).origin===origin&&h.get('origin')===origin&&
  (!h.has('sec-fetch-site')||h.get('sec-fetch-site')==='same-origin')&&!h.has('x-test-session')&&!h.has('x-bloom-key'),403);
 const op=/^\/v1\/bloom\/(view|registration|command)$/.exec(new URL(request.url).pathname)?.[1];
 requireThat(op,404);
 requireThat(/^application\/json(; *charset=utf-8)?$/i.test(h.get('content-type')||'')&&!h.has('content-encoding'),415);
 requireThat(Number(h.get('content-length'))<=8192,413);
 const reader=request.body?.getReader();
 requireThat(reader);
 let length=0,buffer=new Uint8Array(8192);
 for(;;){
  const {done,value}=await reader.read();if(done)break;
  requireThat(length+value.length<=8192,413);buffer.set(value,length);length+=value.length;
 }
 let raw,input;
 try{raw=new TextDecoder('utf-8',{fatal:true}).decode(buffer.slice(0,length));input=JSON.parse(raw)}catch{throw new Rejection(400)}
 requireThat(input&&Object.getPrototypeOf(input)===Object.prototype&&Object.values(input).every(x=>x!==null&&typeof x!=='object')&&
  (raw.match(/"(?:[^"\\]|\\.)*"\s*:/g)||[]).length===Object.keys(input).length);
 if(op==='view')requireThat(!Object.keys(input).length);
 if(op==='registration')requireThat(Object.keys(input).length===5&&input.op==='join'&&input.accept===true&&
   input.notice==='demo-1'&&text(input.alias,48)&&['parent','teacher','student'].includes(input.profile),422);
 const cmd=op==='command'?validate(input):null;
 const claims=await identity(h.get('x-bloom-id')||'');
 const uid=claims.uid;
 if(cmd?.op==='erase')requireThat(Math.abs(Date.now()-claims.auth_time*1000)<300000,401);
 const refresh=await fetch('https://securetoken.googleapis.com/v1/token?key='+env.BLOOM_WEB_KEY,{
  method:'POST',redirect:'error',body:new URLSearchParams({grant_type:'refresh_token',refresh_token:env.BLOOM_DATABASE_SESSION})});
 requireThat(refresh.ok,503);
 const dbToken=(await refresh.json()).id_token;
 requireThat(dbToken&&dbToken.split('.').length===3,503);
 const url='https://learning-journey-93f5f-default-rtdb.asia-southeast1.firebasedatabase.app/bloomDemoV1.json?auth='+encodeURIComponent(dbToken);
 const res=await fetch(url,{redirect:'error',headers:{'X-Firebase-ETag':'true','Cache-Control':'no-cache'}});
 requireThat(res.ok&&res.headers.has('etag'),503);
 let s=(await res.json())??{mode:'public-demo',version:1,noticeVersion:'demo-1'};
 requireThat(s.mode==='public-demo'&&s.noticeVersion==='demo-1'&&Number.isSafeInteger(s.version)&&s.version>=1,503);
 s.reviewers=claims.email.toLowerCase()==='arindamsrivastava0704@gmail.com'?{[uid]:true}:{};
 const keys=[claims.email.toLowerCase(),...Object.keys(s.members||{}).map(k=>JSON.stringify([uid,k]))];
 if(cmd)keys.push(JSON.stringify(cmd));
 if(cmd?.email)keys.push(cmd.email.toLowerCase());
 await Promise.all(keys.map(prepare));
 if(s.members?.[uid])requireThat(s.members[uid].address===addressKey(claims.email),403);
 if(op!=='view'){
  const now=Date.now();
  const next=cmd?command(s,uid,cmd,now):applyRegistration(s,claims,input,now);
  if(next!==s){
   const protective=['erase','disconnect','block','forget','delete','review'].includes(cmd?.op)||cmd?.share==='private';
   if(!protective){
    const q=(next.quotas??={})[uid];
    const quota=q?.until>now?q:{count:0,until:now+60000};
    requireThat(++quota.count<=20,429);next.quotas[uid]=quota;
   }
   const persisted={...next};delete persisted.reviewers;
   const body=JSON.stringify(persisted);
   requireThat(protective||new TextEncoder().encode(body).length<=1024*1024,503);
   const write=await fetch(url,{method:'PUT',redirect:'error',headers:{'Content-Type':'application/json','if-match':res.headers.get('etag')},body});
   requireThat(write.ok,write.status===412?409:503);s=next;
  }
 }
 return result(200,{data:cmd?.op==='erase'?{erased:true}:accountView(s,claims)});
}catch(err){
 const status=err instanceof Rejection&&Object.hasOwn(errors,err.status)?err.status:503;
 return result(status,{error:errors[status]});
}
