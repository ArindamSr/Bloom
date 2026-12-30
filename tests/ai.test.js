import test from 'node:test';
import assert from 'node:assert/strict';
import {createProviderGateway} from '../ai-provider.js';
import {providers,initial,preferences} from '../src/preferences.js';

const key='fictional-only-key';
const json=value=>new Response(JSON.stringify(value));
const list=provider=>({provider,op:'models'});
const ask=provider=>({provider,op:'ask',model:'chat-test',prompt:'Test question'});
for(const [provider,[name,base]] of Object.entries(providers)){
 test(name+' catalog and text transport with synthetic responses',async()=>{
  let count=0;
  const gem=provider==='gemini',claude=provider==='claude';
  const gateway=createProviderGateway(async(url,options)=>{
   count++;
   assert.ok(url.startsWith(base+'/'));
   assert.ok(!url.includes(key)&&!options.body?.includes(key));
   assert.equal(options.redirect,'error');
   assert.equal(options.headers[gem?'x-goog-api-key':claude?'x-api-key':'Authorization'],gem||claude?key:'Bearer '+key);
   if(options.method==='GET'){
    if(provider==='openrouter')assert.equal(url,base+'/models/user');
    const next=count===1;
    const rows=[{id:'chat-test'},{id:'text-embedding'}];
    if(gem)return json({models:rows.map(r=>({name:'models/'+r.id,supportedGenerationMethods:r.id==='chat-test'?['generateContent']:[]})),nextPageToken:next?'abc':undefined});
    if(claude)return json({data:rows,has_more:next,last_id:'abc'});
    return json(provider==='together'?rows:{data:rows});
   }
   assert.ok(options.body.includes('Test question'));
   assert.ok(url.endsWith(gem?'/models/chat-test:generateContent':claude?'/messages':'/chat/completions'));
   return json(gem?{candidates:[{content:{parts:[{text:'ok'}]}}]}:claude?{content:[{type:'text',text:'ok'}]}:{choices:[{message:{content:'ok'}}]});
  });
  const data=await gateway('a',key,list(provider));
  assert.equal(data.models.length,2);
  assert.equal(data.models[1].text,false);
  assert.equal(data.partial,false);
  assert.deepEqual(await gateway('a',key,ask(provider)),{answer:'ok'});
  assert.equal(count,gem||claude?3:2);
 });
}
test('unknown destination, unsafe model, extra fields and missing key blocked before transport',async()=>{
 let count=0;
 const gateway=createProviderGateway(()=>{count++});
 for(const payload of [list('https://localhost'),list('__proto__'),{...list('openai'),url:'elsewhere'},{...ask('gemini'),model:'../test'},{...ask('openai'),prompt:' '}])
  await assert.rejects(gateway('a',key,payload),/invalid_ai_request/);
 await assert.rejects(gateway('a','',list('openai')),/invalid_ai_request/);
 assert.equal(count,0);
});
test('redacts provider failures and rejects key echoes',async()=>{
 for(const [status,message] of [[401,'key_rejected'],[403,'provider_denied'],[429,'provider_limit'],[500,'provider_unavailable']]){
  const gateway=createProviderGateway(async()=>new Response(key,{status}));
  await assert.rejects(gateway('a',key,list('openai')),{message});
 }
 const gate=createProviderGateway(async()=>json({choices:[{message:{content:key}}]}));
 await assert.rejects(gate('a',key,ask('openai')),/no_text/);
});
test('rate limit is per identity, repeated page tokens signal a partial result',async()=>{
 const gateway=createProviderGateway(async()=>json({models:[],nextPageToken:'loop'}));
 const pending=gateway('a',key,list('gemini'));
 await assert.rejects(gateway('a',key,list('gemini')),/slow_down/);
 assert.equal((await pending).partial,true);
 for(let i=0;i<11;i++)await gateway('a',key,list('gemini'));
 await assert.rejects(gateway('a',key,list('gemini')),/slow_down/);
 await gateway('b',key,list('gemini'));
});
test('preference schema accepts only known choices',()=>{
 assert.deepEqual(preferences(initial),initial);
 for(const patch of [{apiKey:key},{role:'admin'},{widgets:''},{widgets:'Activities|Activities'},{language:'<b>'}])
  assert.equal(preferences({...initial,...patch}),null);
});
