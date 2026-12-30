// Run only during initial commissioning of a completely empty demo branch.
if(!process.stdin.isTTY)throw Error('Private terminal required');
process.stdin.setRawMode(true);
process.stdin.setEncoding('utf8');
let raw='';
console.log('Awaiting hidden input');
for await(const chunk of process.stdin){
 raw+=chunk;
 if(/[\r\n]/.test(raw))break;
}
const {key,session,uid}=JSON.parse(raw);
const refresh=await fetch('https://securetoken.googleapis.com/v1/token?key='+key,{method:'POST',body:new URLSearchParams({grant_type:'refresh_token',refresh_token:session})});
const data=await refresh.json();
console.log('refresh',refresh.status,data.user_id===uid);
if(!refresh.ok||data.user_id!==uid)process.exit(1);
const root='https://learning-journey-93f5f-default-rtdb.asia-southeast1.firebasedatabase.app/';
const path=root+'bloomDemoV1.json',auth='?auth='+encodeURIComponent(data.id_token);
const url=path+auth;
const get=async u=>fetch(u,{headers:{'X-Firebase-ETag':'true'}});
const put=async(tag,obj)=>fetch(url,{method:'PUT',headers:{'if-match':tag,'Content-Type':'application/json'},body:JSON.stringify(obj)});
console.log('denials',(await get(path)).status,(await get(root+'private.json'+auth)).status);
const start=await get(url);
console.log('read',start.status);
if(!start.ok||!start.headers.get('etag')||await start.json()!==null)process.exit(1);
const obj={mode:'public-demo',noticeVersion:'demo-1',version:1,probe:crypto.randomUUID()};
const write=await put(start.headers.get('etag'),obj);
console.log('create',write.status);
if(!write.ok)process.exit(1);
const check=await get(url);
if((await check.json()).probe!==obj.probe||!check.headers.get('etag'))process.exit(1);
console.log('conflict',(await put(start.headers.get('etag'),obj)).status);
console.log('cleanup',(await put(check.headers.get('etag'),null)).status);
