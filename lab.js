// Development only. This file is excluded from browser assets and production entry points.
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createDemoServer} from './server.js';
import {initialData,audiences} from './src/model.js';
import {view,command,Rejection,pruneCases} from './community.js';

const fixtures=new Map([['student','a'],['teacher','t'],['parent','g'],['moderator','mod'],['admin','staff']]);
export function seed(){
  const {posts,reports,challenges}=initialData();
  const ids={student:'a',teacher:'t',parent:'g',kabir:'b',maya:'m'};
  const student=(alias,guardian,classId='B')=>({role:'student',active:true,alias,guardian,classId});
  return {
    version:1,
    members:{a:student('student','g'),b:student('kabir','h'),m:student('maya','j'),other:student('maya','k','C'),
      t:{alias:'teacher',role:'teacher',classId:'B',active:true},
      g:{alias:'parent',role:'parent',active:true,child:'a'},h:{alias:'parent',role:'parent',active:true,child:'b'},
      mod:{alias:'moderator',role:'moderator',active:true},staff:{alias:'admin',role:'admin',active:true}},
    classes:{B:{a:true,b:true,m:true,t:true},C:{other:true}},guardians:{a:{g:true},b:{h:true}},
    consent:{a:true,b:true,m:true,other:true},
    posts:posts.map(({share,...p})=>{
      p.author=ids[p.author];
      if(audiences[share].includes('class'))p.classId='B';
      if(audiences[share].includes('parent'))p.guardian='g';
      for(const c of Object.values(p.comments).flat())c.author=ids[c.author];
      return p;
    }),
    reports:reports.map(r=>({...r,author:ids[r.author],reporter:ids[r.reporter]})),
    challenges:challenges.map(c=>({title:c.title,category:c.category,body:c.body,classId:'B'}))
  };
}
export async function storeFor(port){
  if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Local emulator port required');
  const endpoint='http://127.0.0.1:'+port;
  const rest=async(path,method='GET',body,headers={})=>{
    const r=await fetch(endpoint+path+'?ns=demo-bloom-slice',{method,redirect:'error',signal:AbortSignal.timeout(4000),
      headers:{Authorization:'Bearer owner','Content-Type':'application/json',...headers},body});
    if(r.status===412)throw new Rejection(409);
    if(!r.ok)throw Error('Emulator unavailable '+r.status);
    return r;
  };
  await rest('/.settings/rules.json','PUT',await readFile('./database.rules.json','utf8'));
  const path='/rooms/S.json';
  const get=()=>rest(path,'GET',undefined,{'X-Firebase-ETag':'true'});
  const initial=await get();
  if(await initial.json()===null)await rest(path,'PUT',JSON.stringify(seed()),{'if-match':'null_etag'});
  async function perform(uid,cmd){
    const r=await get(), value=await r.json();
    if(!value)throw new Rejection();
    if(!cmd)return view(value,uid);
    const next=command(value,uid,cmd,Date.now());
    const etag=r.headers.get('etag');
    if(!etag)throw Error('Missing concurrency token');
    if(next!==value)await rest(path,'PUT',JSON.stringify(next),{'if-match':etag});
    return view(next,uid);
  }
  perform.sweep=async(now=Date.now())=>{
    const r=await get(), value=await r.json(), etag=r.headers.get('etag');
    if(!value?.reports||!etag)return;
    const before=value.reports.length;
    pruneCases(value,now);
    if(before===value.reports.length)return;
    value.version++;
    await rest(path,'PUT',JSON.stringify(value),{'if-match':etag});
  };
  return perform;
}
export async function labServer(port){
  const perform=await storeFor(port);
  const sessions=new Map();
  const server=createDemoServer(async(req,res)=>{
    res.setHeader('Content-Type','application/json; charset=utf-8');
    const deny=status=>res.writeHead(status).end('{}');
    if(req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host||
      req.headers['content-type']!=='application/json'||req.socket.remoteAddress!=='127.0.0.1')return deny(403);
    try{
      let raw='';
      req.setEncoding('utf8');
      for await(const piece of req){raw+=piece;if(raw.length>8192)return deny(413)}
      let input;
      try{input=JSON.parse(raw)}catch{return deny(400)}
      if(!input||typeof input!=='object'||Array.isArray(input))return deny(400);
      if(req.url==='/api/fixture'){
        const uid=fixtures.get(input.fixture);
        if(!uid||Object.keys(input).length!==1)return deny(403);
        const token=randomUUID();
        const data=await perform(uid);
        sessions.delete(req.headers['x-test-session']);
        sessions.set(token,uid);
        return res.end(JSON.stringify({token,data}));
      }
      const uid=sessions.get(req.headers['x-test-session']);
      if(!uid||!['/api/view','/api/command'].includes(req.url))return deny(403);
      if(req.url==='/api/view'&&Object.keys(input).length)return deny(403);
      res.end(JSON.stringify({data:await perform(uid,req.url==='/api/command'?input:undefined)}));
    }catch(e){deny(e instanceof Rejection?e.status:503)}
  });
  const sweep=setInterval(()=>perform.sweep().catch(()=>console.warn('Case cleanup delayed until next sweep.')),60000);
  sweep.unref();
  server.once('close',()=>clearInterval(sweep));
  return server;
}
