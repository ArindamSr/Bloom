import {providers} from './src/preferences.js';

export class ProviderError extends Error{
  constructor(status,code){super(code);this.status=status}
}
function fail(status,code){throw new ProviderError(status,code)}
const modelOK=id=>typeof id==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_./:@+-]{0,255}$/.test(id)&&!id.includes('..');
async function readBody(response){
  if(!response.ok){
    const reason={400:'unsupported_request',401:'key_rejected',402:'billing_required',403:'provider_denied',404:'model_unavailable',429:'provider_limit'}[response.status];
    fail(502,reason||'provider_unavailable');
  }
  const chunks=[];
  let bytes=0;
  for await(const chunk of response.body){
    bytes+=chunk.byteLength;
    if(bytes>8388608)fail(502,'catalog_too_large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
// Server-owned destinations only. A user cannot supply a host, path or proxy.
export function createProviderGateway(send=fetch){
  const usage=new Map();
  return async function gateway(uid,key,input){
    const {provider,op,model,prompt}=input;
    if(!Object.hasOwn(providers,provider)||typeof provider!=='string'||
       !/^[!-~]{8,1024}$/.test(key||'')||!['models','ask'].includes(op))fail(422,'invalid_ai_request');
    if(op==='models'?Object.keys(input).length!==2:
      Object.keys(input).length!==4||!modelOK(model)||typeof prompt!=='string'||!prompt.trim()||prompt.length>4800)
      fail(422,'invalid_ai_request');
    const now=Date.now();
    for(const [u,r] of usage)if(!r.busy&&r.until<now)usage.delete(u);
    const item=usage.get(uid)||{until:now+60000,calls:0};
    if(item.busy||item.calls>=12)fail(429,'slow_down');
    item.busy=true;item.calls++;usage.set(uid,item);
    try{
      const base=providers[provider][1];
      const gem=provider==='gemini',claude=provider==='claude';
      const auth=gem?{'x-goog-api-key':key}:claude?{'x-api-key':key,'anthropic-version':'2023-06-01'}:{Authorization:'Bearer '+key};
      const signal=AbortSignal.timeout(op==='models'?20000:45000);
      const call=async(path,payload)=>{
        const response=await send(base+path,{headers:{...auth,'Content-Type':'application/json'},signal,
          redirect:'error',cache:'no-store',method:payload?'POST':'GET',body:payload?JSON.stringify(payload):undefined});
        return readBody(response);
      };
      if(op==='models'){
        const models=new Map(),seen=new Set();
        let cursor='',partial=false;
        for(let page=0;page<40;page++){
          const path=gem?'/models?pageSize=100'+(cursor?'&pageToken='+encodeURIComponent(cursor):''):
            claude?'/models?limit=100'+(cursor?'&after_id='+encodeURIComponent(cursor):''):
            provider==='openrouter'?'/models/user':'/models';
          const data=await call(path);
          const rows=gem?data.models:Array.isArray(data)?data:data.data;
          if(!Array.isArray(rows))fail(502,'invalid_catalog');
          for(const row of rows){
            const id=gem?row.name?.replace(/^models\//,''):row.id;
            if(!modelOK(id)||id.includes(key)){partial=true;continue}
            const text=gem&&Array.isArray(row.supportedGenerationMethods)?row.supportedGenerationMethods.includes('generateContent'):
              Array.isArray(row.architecture?.output_modalities)?row.architecture.output_modalities.includes('text'):
              typeof row.capabilities?.completion_chat==='boolean'?row.capabilities.completion_chat:
              /embedding|whisper|^tts-|^dall-e|^gpt-image|^sora-|moderation/i.test(id)?false:null;
            models.set(id,{id,text});
            if(models.size>=10000){partial=true;break}
          }
          cursor=gem?data.nextPageToken:claude&&data.has_more?data.last_id:null;
          if(!cursor){if(data.has_more||data.next_page)partial=true;break}
          if(seen.has(cursor)||page===39||models.size>=10000){partial=true;break}
          seen.add(cursor);
        }
        return {models:[...models.values()].sort((a,b)=>a.id.localeCompare(b.id)),partial};
      }
      const messages=[{role:'user',content:prompt}];
      let result;
      if(gem){
        if(!/^[A-Za-z0-9_.-]+$/.test(model))fail(422,'invalid_ai_request');
        const json=await call('/models/'+model+':generateContent',{contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{maxOutputTokens:1600}});
        result=json.candidates?.[0]?.content?.parts?.filter(p=>!p.thought).map(p=>p.text).join('');
      }else if(claude){
        const json=await call('/messages',{model,messages,max_tokens:1200});
        result=json.content?.filter(p=>p.type==='text').map(p=>p.text).join('\n');
      }else{
        const json=await call('/chat/completions',{model,messages,...(provider==='openai'?{max_completion_tokens:1600,store:false}:{max_tokens:1200})});
        result=json.choices?.[0]?.message?.content;
      }
      if(typeof result!=='string'||!result.trim()||result.includes(key))fail(502,'no_text');
      return {answer:result.slice(0,12000)};
    }catch(e){
      if(e instanceof ProviderError)throw e;
      fail(502,e.name==='TimeoutError'?'provider_timeout':'provider_unavailable');
    }finally{item.busy=false}
  };
}
