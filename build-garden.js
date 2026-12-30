import {readFileSync as read,writeFileSync,mkdirSync,copyFileSync,existsSync} from 'node:fs';
import {illustrate} from './sites/bloom-garden/spaces.js';
const base='sites/bloom-garden/',get=f=>read(f,'utf8'), files={};
const mail='arindamsrivastava0704@gmail.com';
const footer=`<footer class="garden-end"><div class="wrap">
<div class="end-links"><div><div class="brand"><img src="/bloom.svg" width="38" alt="">Bloom</div><p>Every try counts.</p></div>
<div class="explore"><strong>Explore</strong><a href="#people">Who it’s for</a><a href="#story">Inside Bloom</a><a href="#questions">FAQ</a></div>
<div><strong>Contact &amp; support</strong><a href="mailto:${mail}">${mail}</a></div>
<a class="top-link" href="#main">Back to top ↑</a></div>
<div class="end-credit"><span>© 2026 Bloom</span><span>Created by <a href="https://www.linkedin.com/in/arindam-srivastava-9b257a394/" target="_blank" rel="noopener noreferrer" aria-label="Arindam Srivastava on LinkedIn (opens in a new tab)">Arindam Srivastava <b aria-hidden="true">in</b></a></span></div>
</div></footer>`;
const clean=s=>s.replace(/Appeals (need a different|require another) reviewer\./g,'The same moderator reconsiders appeals. For conflicts, contact support.');
for(const n of ['garden.svg','study.svg','bloom.svg','personal.css','studio.css','styles.css'])files[n]=get(n);
files['sky.svg']=get(base+'sky.svg');
for(const name of ['constellation.svg','paper-edge.svg','orbit.svg'])files[name]=get(base+name);
files['personal.css']+=get(base+'sky.css');
illustrate(files);
files['personal.css']+=get(base+'spaces.css');
files['personal.css']+=get(base+'brand.css');
const icon=files['bloom.svg'].replace('<svg ', '<svg class="book-flower" aria-hidden="true" ');
const lettering=get(base+'lettering.svg').replace('<svg ', '<svg class="bloom-type" aria-hidden="true" ');
const logo='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 288 76" color="#103e35"><title>Bloom</title>'+
 icon.replace('<svg ', '<svg width="76" height="76" ')+lettering.replace('<svg ', '<svg x="85" y="16" width="203" height="49" ')+'</svg>';
files['bloom-logo.svg']=logo;
writeFileSync('bloom-logo.svg',logo);
const signature='<div class="brand bloom-signature" role="img" aria-label="Bloom">'+icon+lettering+'</div>';
const indicator='<div id="bloom-wait" hidden role="status" aria-live="polite" aria-atomic="true">'+icon+'<span></span></div>';
for(const n of ['connected','personal','studio','preferences','identity'])files[n+'.js']=clean(get('src/'+(n==='identity'?'google-identity':n)+'.js'))
 .replaceAll("document.body.classList.contains('release')",n==='personal'?'true':"document.body.classList.contains('release')")
 .replace('(!release||!document.hidden)','!document.hidden').replace('release?30000:4000','60000')
 .replace('if(release)document.addEventListener','document.addEventListener')
 .replace("Authorization:'Bearer '+jwt","'X-Bloom-ID':jwt")
 .replace("import('./studio.js')","import('./studio.js?v=spaces1')")
 .replace("import('./personal.js')","import('./personal.js?v=controls1')")
 .replaceAll('I’m an adult testing with fictional content.', 'I’m 18 or older and will use only fictional work.')
 .replaceAll('I’m an adult testing with fictional learning content.', 'I’m 18 or older and will use only fictional work.')
 .replace('AbortSignal.timeout(8000)','AbortSignal.timeout(20000)');
for(const n of ['app','auth'])files[n+'-sdk.js']=get('node_modules/firebase/firebase-'+n+'-compat.js');
files['try.js']=get(base+'try.js');
const trial=`<button type="button" id="try">Try a journal entry ↗</button>
<dialog id="trial" aria-labelledby="trial-title"><button id="close">Close</button><h2 id="trial-title">One small experiment</h2>
<p>Use fictional work. This stays in the page until you clear it or reload.</p><ol aria-live="polite"></ol>
<form><label>What did you try?<textarea name="attempt" required maxlength="400" placeholder="I folded a paper plane, but it spun left."></textarea></label>
<label>Next time I’ll<input name="change" required maxlength="160" placeholder="line up both wings"></label>
<button class="primary">Add attempt</button> <button type="button" id="clear">Clear all</button></form></dialog>`;
files['personal.css']+='\n#trial{width:min(94%,32rem);max-height:88dvh;overflow:auto;padding:1.4rem;border:0;border-radius:1.5rem;color:#192e27;background:#fffaf0;overflow-wrap:anywhere}#trial::backdrop{background:#123b35aa}#close{float:right}#trial label,#trial input,#trial textarea{display:block;width:100%;margin:1em 0}#trial h2{font-size:1.6rem}#try{margin-top:12px}footer a,.support{overflow-wrap:anywhere}.support{padding:1rem;text-align:center}';
files['index.html']=clean(get('personal.html')).replace('</head>','<script defer src="/try.js"></script></head>')
.replace('/personal.css','/personal.css?v=book1')
.replace('/connected.js','/connected.js?v=controls1')
.replaceAll('/bloom.svg','/bloom.svg?v=book1')
.replace('<section class="roles-band"', '<div class="scroll-art"><section class="roles-band"')
.replace('Local preview · Adult test accounts only','Account &amp; privacy details')
.replace('New here? Pick a profile after signing in. Returning? Use the same Google account.', 'For ages 18+ · Use fictional work only.')
.replace('The journal resets when the local server stops.','Profiles, preferences and work persist in Firebase. Use an alias. Everyone in the learning feed can read feed posts. Family links are invitations, not proof of guardianship. Erasing a journal leaves the sign-in account. Email support for account removal.')
.replace('<!-- sign-in -->','')
.replace('<!-- end sign-in -->',trial)
.replace(/The optional AI studio.*?apply\./,'AI connections are currently off.')
.replace(/<footer>.*?<\/footer>/s,'</div>')
.replace('</main>','</main>'+footer+indicator)
.replace(/<div class="brand"><img [^>]+>Bloom<\/div>/g,signature);
files['limited.html']=files['index.html'].replace(/<script src="\/app-sdk.*?personal.css[^"]*">/s,'<link rel="stylesheet" href="/personal.css?v=book1">')
.replace(/<form><button id="start".*?<\/details>/s,'<p id="start">Try a private entry here. Google sign-in and shared journals are unavailable while the database connection is being set up.</p>')
.replace('>Sign in<','>Try Bloom<').replace('One journal.','Coming up.');
let src='const files='+JSON.stringify(files)+';\n'+get(base+'shell.js');
if(existsSync(base+'backend.js')){
 const strip=f=>get(f).replace(/^import .*$/gm,'').replace(/^export /gm,'');
 src+='\nasync function handleDemo(request,env){\n'+strip('src/preferences.js').replace(/\bfields\b/g,'prefFields')+'\n'+strip('learning-schema.js')+'\n'+strip('community.js').split('async function verifiedCommunity')[0]+'\n'+strip('trusted-http.js').split('async function parse(req)')[0]+'\n'+get(base+'backend.js')+'\n}';
}
mkdirSync(base+'worker',{recursive:true});
writeFileSync(base+'worker/index.js',src);
for(const n of ['server','.openai'])mkdirSync(base+'dist/'+n,{recursive:true});
copyFileSync(base+'worker/index.js',base+'dist/server/index.js');
// A public clone can validate the Worker locally without a Sites deployment target.
if(existsSync(base+'.openai/hosting.json'))copyFileSync(base+'.openai/hosting.json',base+'dist/.openai/hosting.json');
else writeFileSync(base+'dist/.openai/hosting.json','{}\n');
