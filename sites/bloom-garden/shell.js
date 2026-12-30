const origin='https://bloom-learning-garden.purelute1025.chatgpt.site',projectId='learning-journey-93f5f';
const unavailable=()=>Response.json({error:'unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});
export default {async fetch(request,env){
 const url=new URL(request.url), path=url.pathname;
 const ready=!!(env.BLOOM_DATABASE_SESSION&&env.BLOOM_WEB_KEY&&env.BLOOM_APP_ID);
 if(path.startsWith('/v1/')){
   if(!ready)return unavailable();
   try{return await handleDemo(request,env)}catch{return unavailable()}
 }
 if(request.method!=='GET'&&request.method!=='HEAD')return new Response(null,{status:405});
 if(path==='/web-app'){
  if(!ready)return unavailable();
  return Response.json({apiKey:env.BLOOM_WEB_KEY,appId:env.BLOOM_APP_ID,projectId,authDomain:projectId+'.firebaseapp.com'},{headers:{'Cache-Control':'no-store'}});
 }
 const key=path==='/'||path==='/index.html'?(ready?'index.html':'limited.html'):path.slice(1);
 if(!Object.hasOwn(files,key)||path==='/limited.html')return new Response('Page not found',{status:404});
 const mime={html:'text/html',css:'text/css',svg:'image/svg+xml',js:'text/javascript'}[key.split('.').pop()];
 return new Response(request.method==='HEAD'?null:files[key],{headers:{'Content-Type':mime+'; charset=utf-8','Cache-Control':mime==='text/html'?'no-store':'public,max-age=300','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' https://apis.google.com; connect-src 'self' https://*.googleapis.com https://*.firebaseapp.com; frame-src https://learning-journey-93f5f.firebaseapp.com https://accounts.google.com; object-src 'none'; base-uri 'none'; form-action 'self'"}});
}};
