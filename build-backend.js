// Build a clean source bundle using a fixed allowlist. No network or service account needed.
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
const root=new URL('./',import.meta.url);
const dest=new URL('./release-output/backend/',root);
const assets=['admin-sdk.js','app-server.js','ai-provider.js','check-release.js','community.js',
 'connected-server.js','learning-schema.js','release.js','trusted-http.js',
 'src/google-identity.js','src/preferences.js','src/connected.js','src/personal.js','src/studio.js',
 'personal.html','personal.css','studio.css','styles.css','garden.svg','bloom.svg','study.svg',
 'package.json','package-lock.json','vendor/firebase-app-compat.js','vendor/firebase-auth-compat.js'];
await mkdir(dest,{recursive:true});
async function verify(folder,prefix=''){
 for(const f of await readdir(folder,{withFileTypes:true})){
  const name=prefix+f.name;
  if(f.isDirectory()&&['src','vendor'].includes(name))await verify(new URL(name+'/',dest),name+'/');
  else if(!f.isFile()||!assets.includes(name))throw Error('Unexpected backend output file. Inspect the output directory.');
 }
}
await verify(dest);
for(const sub of ['src/','vendor/'])await mkdir(new URL(sub,dest),{recursive:true});
for(const name of assets){
 const src=name.replace(/^vendor\//,'node_modules/firebase/');
 let data=await readFile(new URL(src,root));
 if(name==='connected-server.js')data=data.toString().replaceAll('node_modules/firebase/','vendor/');
 if(name==='package.json'){
   const pkg=JSON.parse(data);
   pkg.scripts={start:pkg.scripts.start,'check:release':pkg.scripts['check:release']};
   data=JSON.stringify(pkg,null,2);
 }
 await writeFile(new URL(name,dest),data);
}
await verify(dest);
console.log('Built isolated backend sources with browser SDK assets. Server runtime dependencies required on host.');
