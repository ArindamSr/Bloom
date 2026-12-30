// Local build only. No Firebase initialization or publishing.
import {readFile,writeFile,mkdir,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {getPolicy,targetOrigin} from './release.js';
const root=new URL('./',import.meta.url);
export const output=new URL('sites/bloom/dist/',root);
const assets=['index.html','styles.css','studio.css','personal.css','bloom.svg','garden.svg'];
export async function prepare(directory=output,launchEnv=null){
  let app;
  if(launchEnv){
    getPolicy(launchEnv);
    app=targetOrigin(launchEnv.BLOOM_ORIGIN);
    if(launchEnv.BLOOM_REVIEWED_APP_ORIGIN!==app)throw Error('Review the application origin');
  }
  await mkdir(directory,{recursive:true});
  for(const file of await readdir(directory,{withFileTypes:true})){
    if(!file.isFile()||!assets.includes(file.name))throw Error('Unexpected file in Sites output. Inspect before building.');
  }
  const source=await readFile(new URL('personal.html',root),'utf8');
  const section=source.match(/<section id="login" class="front">[\s\S]+?<\/footer>\s*<\/section>/)?.[0];
  if(!section||!section.includes('<!-- sign-in -->')||!section.includes('<!-- end sign-in -->'))throw Error('Missing front cover');
  let page=source.slice(0,source.indexOf('<script'))+
    '<link rel="stylesheet" href="/personal.css"></head>\n'+
    source.slice(source.indexOf('<body'),source.indexOf('<div class="row">')).replace('<a class="join-link" href="#start">Sign in</a>','<a class="join-link" href="#story">Preview</a>')+
    '</div></header><main id="main" class="wrap" tabindex="-1">'+
    section.replace(/<!-- sign-in -->[\s\S]*?<!-- end sign-in -->/,
      '<a class="launch-link" href="#story">Explore a sample journal</a><small>Preview edition · Registration is closed.</small>')+
    '</main></body></html>';
  if(app)page=page.replace('href="#story">Preview','href="'+app+'/">Sign in')
    .replace('href="#story">Explore a sample journal</a><small>Preview edition · Registration is closed.</small>',
      'href="'+app+'/">Open Bloom</a><small>For approved accounts. <a href="'+app+'/notice">Privacy, terms and support</a></small>')
    .replace(/<details><summary>Do I need to use AI\?[^]*?<\/details>/,'')
    .replace('all students and teachers in the community','students and teachers assigned to your feed');
  if(/<script|<form|<iframe|localhost|firebase|127\.0\.0\.1|#start|\/v1\/|apiKey|\.local\.json|type="password"/i.test(page))
    throw Error('Unexpected app reference in public page');
  for(const name of assets){
    const data=name==='index.html'?page.replace(/(href|src)="\//g,'$1="./'):await readFile(new URL(name,root));
    await writeFile(new URL(name,directory),data);
  }
  return assets;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const linked=process.argv.includes('--linked');
  await prepare(output,linked?process.env:null);
  console.log(linked?'Linked Sites build prepared locally.':'Unpublished Sites preview built in sites/bloom/dist. Registration closed.');
}
