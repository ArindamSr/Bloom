import {people,roles,categories,labels,initialData,canView,threads,audienceLabel,
  predecessor,clean,addPost,setAudience,addComment,report,review,appeal,deletePost} from './model.js';
import {icon,portrait} from './art.js';

const $ = selector=>document.querySelector(selector);
const app=$('#app'), panel=$('#panel'), notice=$('#notice');
const key='bloom-local-v2';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>crypto.randomUUID();
const byId=id=>data.posts.find(p=>p.id===id);
const name=id=>people[id].name;
let data=initialData(), storageError='', role='student', page='home', filter='All', state='online';
const lab=document.documentElement.dataset.lab==='true';
let token='',busy=false,sequence=0,failure='';
if(lab){
  people.admin={name:'Sam Patel',role:'Test admin'};
  roles.push('admin');
  state='loading';
}
async function request(path,body){
  const response=await fetch('/api/'+path,{method:'POST',cache:'no-store',signal:AbortSignal.timeout(6000),
    headers:{'Content-Type':'application/json','X-Test-Session':token},body:JSON.stringify(body)});
  if(!response.ok)throw Object.assign(Error('Unavailable'),{status:response.status});
  return response.json();
}
function unavailableLab(error){
  if(panel.open)panel.close();
  data={};state=error.status===403?'revoked':'error';
  failure=state==='revoked'?'Access denied. Check the test relationship, membership or consent.':
    'Emulator unavailable. Check the connection and refresh before resubmitting. No offline queue.';
  render();
}
async function refresh(fixture,background=false,initial=false){
  if(background&&(busy||!token||state!=='online'))return;
  const seq=++sequence;
  if(!background){state='loading';render()}
  try{
    const result=await request(fixture?'fixture':'view',fixture?{fixture}:{});
    if(seq!==sequence)return;
    if(result.token)token=result.token;
    if(background&&result.data.version===data.version)return;
    if(panel.open){panel.close();say('Data changed. Please reopen the item.')}
    data=result.data;role=data.role;state='online';failure='';
    if(fixture&&!initial)navigate('home');else render();
  }catch(e){if(seq===sequence)unavailableLab(e)}
}
async function send(cmd,next,message,after){
  if(busy)return;
  busy=true;sequence++;
  document.body.setAttribute('aria-busy','true');
  try{
    const result=await request('command',{...cmd,requestId:uid(),version:data.version});
    data=result.data;
    if(after){render();after();return}
    finish(message||'Saved in the emulator',next);
  }catch(e){
    if(e.status===409){
      panel.close();await refresh();say('Conflict. Review the latest changes and try again.');
    }else if(e.status===422&&panel.open){
      $('#invalid').textContent='Check your entry. Spaces alone don’t count.';
    }else unavailableLab(e);
  }finally{busy=false;document.body.removeAttribute('aria-busy')}
}
function accessPage(){
  if(role==='admin')return `<section class="narrow"><h1>Test roster</h1>
    <p>Simulate school verification for Aanya and Riya. Linking requires the parent to confirm consent again. Removing a link or withdrawing consent removes existing shares and replies.</p>
    ${data.roster.filter(x=>x.alias==='student').map(x=>`<article class="card">
      <h2>Aanya Sharma</h2><p>Parent consent · ${x.consent?'Granted':'Pending'}</p>
      <button class="primary" data-access="link" data-child="${x.id}" data-enable="${!x.linked}">${x.linked?'Revoke':'Approve'} guardian link</button>
      <button data-access="enroll" data-child="${x.id}" data-enable="${!x.assigned}">${x.assigned?'Remove from':'Enroll in'} class 9B</button></article>`).join('')}</section>`;
  if(role==='student'&&data.blocked)return '<article class="card"><h1>Access paused</h1><p>Guardian verification and consent are required. Your attempts stay unavailable until renewed.</p></article>';
  if(role==='parent'&&!data.linked)return '<article class="card"><h1>Guardian link required</h1><p>Awaiting verification by the test administrator.</p></article>';
  if(role==='parent'&&!data.consent)return '<article class="card"><h1>Test consent for Aanya</h1><p>This simulation enables classroom participation and optional family sharing. Only fictional data may be used. Withdraw at any time through Account.</p><button class="primary" data-access="consent" data-enable="true">Grant test consent</button></article>';
}

if(!lab)try {
  const stored=localStorage.getItem(key);
  if(stored) {
    const loaded=JSON.parse(stored);
    validateSnapshot(loaded);
    data=loaded;
  }
} catch {storageError='Saved examples are unavailable. Using temporary data. Reset to try storage again.'}
function validateSnapshot(snapshot){
  const validId=value=>typeof value==='string' && /^[\w-]+$/.test(value);
  const author=item=>validId(item.id) && Object.hasOwn(people,item.author) && typeof item.body==='string';
  const validPost=p=>author(p) && Object.hasOwn(labels,p.share) && categories.includes(p.category)
    && Number.isFinite(p.createdAt) && ['class','parent'].every(t=>Array.isArray(p.comments[t]) && p.comments[t].every(author));
  const validCase=r=>validId(r.id) && Object.hasOwn(people,r.author) && roles.includes(r.reporter)
    && ['pending','reviewed','appealed','resolved'].includes(r.status);
  if(!snapshot.posts.every(validPost) || !snapshot.reports.every(validCase) ||
    !snapshot.challenges.length || !snapshot.challenges.every(c=>typeof c.title==='string' && typeof c.body==='string'))
    throw Error('Unrecognized demo data');
}
function save(){
  if(lab)return;
  try{localStorage.setItem(key,JSON.stringify(data)); storageError=''}
  catch {storageError='Storage is unavailable. Changes only last until this page closes or reloads.'}
}
let noticeTimeout;
function say(message){
  notice.textContent=message;
  clearTimeout(noticeTimeout);
  noticeTimeout=setTimeout(()=>{notice.textContent=''},4200);
}

const menus={
  admin:{home:'Roster'},
  student:{home:'Home',journey:'My journey',challenges:'Challenges',focus:'Focus',safety:'Safety'},
  teacher:{home:'Class feed',challenges:'Challenges',safety:'Safety'},
  parent:{home:'Shared with me',journey:'Journey',safety:'Safety'},
  moderator:{home:'Review queue',safety:'Safety'}
};
const categoryIcons={Studies:'journey',Sports:'sports',Arts:'arts',Projects:'projects',Other:'spark'};
function chip(category){
  return `<span class="chip ${category}">${icon(categoryIcons[category],15)}${category}</span>`;
}
function shell(){
  const controls=Object.entries(menus[role]).map(([id,label])=>
    `<button data-go="${id}" ${page===id?'aria-current="page"':''}>${icon(id,20)}${label}</button>`).join('');
  return `<div class="demo">${icon('screen',16)}<strong>${lab?'RTDB emulator':'Local demo'}</strong><span>Fictional identities · Anyone can switch accounts. No real authentication.</span>
    <button data-act="settings">${lab?'Account':'Demo tools'} ${icon('down',15)}</button></div>
    <header><div class="wrap bar">
      <a class="brand" href="/" data-go="home"><img src="/bloom.svg" width="37" height="37" alt="">Bloom</a>
      <nav aria-label="Main">${controls}</nav>
      <label class="account">${portrait(role==='admin'?'moderator':role)}<span><b>${name(role)}</b><small>${people[role].role}</small></span>${icon('down',16)}
      <select id="role" aria-label="Switch local demo role">${roles.map(r=>`<option value="${r}" ${role===r?'selected':''}>${people[r].role} · ${name(r)}</option>`).join('')}</select></label>
    </div></header>
    <main id="main" class="wrap" tabindex="-1">
      ${storageError?`<p class="warning" role="alert">${storageError}</p>`:''}
      ${state==='offline'||!navigator.onLine?`<p class="warning">${state==='offline'?'Simulated offline':'Offline'} · Your changes stay here. Nothing will sync. ${state==='offline'?'<button data-state="online">End simulation</button>':''}</p>`:''}
      ${['loading','error','revoked'].includes(state)?unavailable():view()}
    </main>
    <footer class="wrap">Local development only. Role filters provide no privacy or security. Use invented examples only.</footer>`;
}
function unavailable(){
  if(lab)return `<section class="card empty"><h1>${state==='loading'?'Loading…':state==='revoked'?'Access denied':'Offline or disconnected'}</h1><p>${esc(failure)}</p>${state==='loading'?'':'<button data-act="refresh" class="primary">Retry</button>'}</section>`;
  const [title,detail]={
    loading:['Loading your space…','Waiting for the sample feed.'],
    error:['Couldn’t load your space','Your local posts are still here. Retry to return to the demo.'],
    revoked:['Access changed','This role no longer has access. In a school, contact the designated administrator.']
  }[state];
  return `<section class="card empty" role="${state==='loading'?'status':'alert'}"><small>Simulated state</small><h1>${title}</h1><p>${detail}</p><button class="primary" data-state="online">${state==='error'?'Retry':'End simulation'}</button></section>`;
}
function hero(){
  const [eyebrow,title,copy,action]={
    student:['Class 9B','Hi, Aanya!','What are you learning today?','New post'],
    teacher:['Teaching · Class 9B','Hi, Ms. Rao!','Offer feedback where it helps.','New challenge'],
    parent:['Family view · Aanya Sharma','Hi, Riya!','Explore the moments Aanya shared with you.','View journey']
  }[role];
  return `<section class="hero">
    <img src="/study.svg" alt=""><div><div class="eyebrow">${icon('class',17)}${eyebrow}</div>
    <h1>${title}</h1><p>${copy}</p>
    <button class="primary" ${role==='parent'?'data-go="journey"':'data-act="'+(role==='student'?'compose':'challenge')+'"'}>${icon(role==='parent'?'journey':'plus')}${action}</button></div>
  </section>`;
}
function challenge(c,index){
  return `<article class="card challenge">
    <div class="eyebrow">${icon('challenges',21)}Class challenge</div>
    <h3>${esc(c.title)}</h3><p>${esc(c.body)}</p>
    <small>Optional · Ms. Rao</small>
    ${role==='student'?`<button class="link" data-act="compose" data-challenge="${index}">Try this challenge ${icon('arrow',17)}</button>`:''}
    </article>`;
}
function side(){
  if(role==='parent') return `<aside><article class="card challenge"><div class="eyebrow">${icon('parent')}Aanya’s space</div><h3>Ask about the process</h3><p>“What was tricky at first? What helped you try again?”</p><small>Your encouragement stays in the family thread with Aanya.</small></article></aside>`;
  return `<aside>${data.challenges.length?challenge(data.challenges[0],0):''}
    ${role==='student'?`<article class="card mini-focus"><div class="eyebrow">${icon('focus',21)}Focus timer</div>
      <div class="counter" data-clock>${clockText()}</div>
      <button class="link" data-go="focus">Open focus space ${icon('arrow',16)}</button></article>`:
    `<article class="card"><h3>Selective feedback</h3><p>Try naming one change you noticed. You can skip posts without leaving a comment.</p></article>`}
  </aside>`;
}
function relative(time){
  const minutes=Math.max(0,Math.floor((Date.now()-time)/60000));
  if(minutes<1) return 'Just now';
  if(minutes<60) return minutes+'m ago';
  if(minutes<1440) return Math.floor(minutes/60)+'h ago';
  return Math.floor(minutes/1440)+'d ago';
}
function postCard(p){
  const own=p.author===role, prev=predecessor(data.posts,p,role);
  const threadButtons=threads(p,role).map(t=>{
    const count=p.comments[t].filter(c=>!c.hidden).length;
    const label=t==='parent'?'Family':role==='teacher'?'Feedback':own?'Class':'Comments';
    return `<button data-act="thread" data-thread="${t}">${icon(t==='parent'?'parent':'reply',17)}${label} (${count})</button>`;
  }).join('');
  return `<article class="card post" data-post="${p.id}">
    <div class="row">${portrait(p.author)}<div class="byline"><h3>${name(p.author)}</h3>
      <small>${relative(p.createdAt)} · ${audienceLabel(p,role)}</small></div>${chip(p.category)}</div>
    <p class="post-text">${esc(p.body)}</p>
    ${prev?`<details><summary>${icon('link',16)}Earlier attempt <span>${relative(prev.createdAt)}</span>${icon('down',16)}</summary><p>${esc(prev.body)}</p></details>`:''}
    <div class="actions">${threadButtons}
    ${own?`${p.hidden?'':`<button data-act="compose" data-previous="${p.id}">${icon('plus',17)}Later attempt</button>`}
    <button class="end" aria-label="Manage post" data-act="manage">${icon('edit',16)}Manage</button>`:
    `<button class="end" data-act="report">${icon('flag',16)}Report</button>`}</div>
  </article>`;
}
function feed(){
  let posts=data.posts.filter(p=>canView(p,role));
  const journey=page==='journey';
  if(journey) posts=posts.filter(p=>p.author==='student');
  else if(role==='student') posts=posts.filter(p=>!p.hidden && threads(p,role).includes('class'));
  const visible=posts.filter(p=>filter==='All'||filter===p.category).sort((a,b)=>b.createdAt-a.createdAt);
  const title=journey?(role==='student'?'My journey':'Aanya’s journey'):role==='parent'?'Shared with me':'Class feed';
  return `<div class="layout"><section class="feed">
    <div class="section-head"><h2>${title}</h2>${journey&&role==='student'?'<button class="primary" data-act="compose">New post</button>':''}</div>
    ${journey?`<p>${role==='student'?'All your attempts, including private posts. Manage who sees each one.':'Only moments shared with you appear here.'}</p>`:''}
    <div class="filters" role="group" aria-label="Filter posts by category">${['All',...categories].map(c=>`<button data-filter="${c}" aria-pressed="${filter===c}">${c}</button>`).join('')}</div>
    ${visible.map(postCard).join('') || `<article class="card empty"><h3>${filter==='All'?'Nothing shared here yet':'No posts in '+filter+' yet'}</h3>
    <p>Everyone learns at their own pace.</p>${filter!=='All'?'<button class="link" data-filter="All">Show all posts</button>':''}</article>`}
  </section>${side()}</div>`;
}
const statusLabels={pending:'Awaiting review',reviewed:'Reviewed',appealed:'Appeal pending',resolved:'Appeal reviewed'};
function cases(){
  const moderator=role==='moderator';
  const items=data.reports.filter(r=>moderator || r.reporter===role ||
    (r.author===role && r.decision && (r.decision==='hide'||r.status==='resolved')));
  return `<section class="narrow"><h1>${moderator?'Review queue':'Safety & support'}</h1>
  <p>${moderator?'Review each report in context and give a reason. No action is automatic.':'Report a post or comment using its flag. You can appeal a decision that hides your work.'}</p>
  <p class="warning">Practice only. Nobody monitors this demo or receives alerts. For real concerns, contact a trusted adult.</p>
  ${items.map(r=>`<article class="card" data-case="${r.id}">
    <small>${statusLabels[r.status]} · ${r.commentId?'Comment':'Post'}</small>
    ${r.removed?'<small>Source removed · restricted case expires within seven days</small>':''}
    <h3>${r.reporter===role?'Your report':name(r.author)}</h3>
    <blockquote>${esc(r.snapshot)}</blockquote>
    ${moderator||r.reporter===role?`<p>Report from ${name(r.reporter)} — ${esc(r.reason)}</p>`:''}
    ${r.decision?`<p>${r.removed?'Decision recorded':r.decision==='hide'?'Hidden':'Kept visible'} · ${esc(r.explanation)}</p>`:''}
    ${r.appeal && (moderator||r.author===role)?`<p>Appeal — ${esc(r.appeal)}</p>`:''}
    ${moderator && ['pending','appealed'].includes(r.status)?'<button class="primary" data-act="review">Review case</button>':''}
    ${r.author===role&&r.decision==='hide'&&r.status==='reviewed'?'<button class="link" data-act="appeal">Appeal decision</button>':''}
  </article>`).join('') || '<div class="card empty">No reports or decisions for this role.</div>'}
  </section>`;
}

let duration=25, remaining=duration*60, deadline=0, task='';
function clockText(){return [Math.floor(remaining/60),remaining%60].map(n=>String(n).padStart(2,'0')).join(':')}
function resetClock(){deadline=0;remaining=duration*60}
function focusView(){
  return `<section class="narrow"><h1>Focus space</h1><p>Optional, private and temporary. Time on a task doesn’t measure learning.</p>
  <article class="card focus"><label>Your intention (optional)<input id="task" maxlength="100" value="${esc(task)}" placeholder="Practise a tricky question"></label>
  <div class="filters" aria-label="Session length" role="group">${[5,15,25,45].map(n=>`<button data-min="${n}" ${deadline?'disabled':''} aria-pressed="${duration===n}">${n} min</button>`).join('')}</div>
  <div class="counter" role="timer" aria-label="Time remaining" data-clock>${clockText()}</div>
  <div class="row"><button class="primary" data-act="clock">${icon(deadline?'pause':'play')}${deadline?'Pause':remaining===0?'Start again':remaining<duration*60?'Resume':'Start focus'}</button>
  <button data-act="reset-clock">Reset</button></div>
  <small>Switching roles or refreshing clears this session.</small></article></section>`;
}
setInterval(()=>{
  if(!deadline) return;
  remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000));
  document.querySelectorAll('[data-clock]').forEach(el=>el.textContent=clockText());
  if(remaining===0){
    deadline=0;
    if(page==='focus'&&!panel.open) render();
    say('Session finished. Take a break when you’re ready.');
  }
},250);
function view(){
  const access=lab&&accessPage();if(access)return access;
  if(page==='safety'&&role==='moderator')return '<section class="narrow"><h1>Review guidance</h1><article class="card"><h3>Consider the context</h3><p>Review the reported item, avoid identifying the reporter and give the author a clear reason. Reconsider appeals. This test queue has no real safeguarding service.</p><button class="primary" data-go="home">Review queue</button></article></section>';
  if(page==='safety'||role==='moderator') return cases();
  if(page==='focus') return focusView();
  if(page==='challenges') return `<section class="narrow"><div class="section-head"><h1>Challenges</h1>
    ${role==='teacher'?'<button class="primary" data-act="challenge">New challenge</button>':''}</div>
    ${data.challenges.map(challenge).join('')}</section>`;
  return (page==='home'?hero():'<h1 class="sr">Learning journey</h1>')+feed();
}
function render(){
  app.innerHTML=shell();
  document.title=menus[role][page]+' · '+people[role].role+' | Bloom local demo';
}
function navigate(next){
  if(!Object.hasOwn(menus[role],next))return;
  page=next;
  filter='All';
  render();
  $('#main').focus({preventScroll:true});
  window.scrollTo(0,0);
}
function field(title,key,max,placeholder=''){
  return `<label>${title}<textarea required maxlength="${max}" name="${key}" placeholder="${placeholder}"></textarea></label>`;
}
function categoryField(current){
  return `<label>Category<select name="category">${categories.map(c=>`<option ${current===c?'selected':''}>${c}</option>`).join('')}</select></label>`;
}
function sharing(value='private'){
  return `<label>Who can see this?<select name="share">${Object.entries(labels).map(([id,title])=>`<option value="${id}" ${value===id?'selected':''}>${title}</option>`).join('')}</select></label>
    <small>Class includes classmates and assigned teachers. Linked parent means Riya. Each has a separate thread. ${lab?'The server checks current links.':'All roles share this browser’s data.'}</small>`;
}

let opener;
function show(title,body,submit,onSubmit){
  if(!panel.open) opener=document.activeElement;
  panel.innerHTML=`<div class="section-head"><h2 id="panel-title">${title}</h2><button aria-label="Close" data-act="close">${icon('close',22)}</button></div>
    <form>${body}<p id="invalid" role="alert"></p>${submit?`<button class="primary" type="submit">${submit}</button>`:''}</form>`;
  if(!panel.open) panel.showModal();
  panel.scrollTop=0;
  (panel.querySelector('textarea,input,select')||panel.querySelector('button')).focus({preventScroll:true});
  panel.querySelector('form').onsubmit=e=>{
    e.preventDefault();
    if(!onSubmit||busy)return;
    try{onSubmit(Object.fromEntries(new FormData(e.target)))}
    catch(error){$('#invalid').textContent=error.message}
  };
}
function finish(message,next){
  save();
  panel.close();
  if(next) navigate(next);
  else {
    const position=opener?.closest('[data-post]')?.dataset.post;
    const action=opener?.dataset.act;
    render();
    const restored=position && document.querySelector('[data-post="'+position+'"] [data-act="'+action+'"]');
    (restored || $('#main')).focus({preventScroll:true});
  }
  say(storageError||message);
}
function compose(previous,challengeIndex){
  const c=data.challenges[challengeIndex];
  const options=data.posts.filter(p=>p.author===role&&!p.hidden);
  show('New post',`${c?`<p>${esc(c.body)}</p>`:''}
    ${field('What are you working on?','body',1000,'An attempt, a question or something that changed…')}
    ${categoryField(c?.category||byId(previous)?.category)}
    <label>Earlier attempt (optional)<select name="previousId"><option value="">Start a new journey</option>
      ${options.map(p=>`<option value="${p.id}" ${p.id===previous?'selected':''}>${esc(p.body.slice(0,66))}</option>`).join('')}</select></label>
    ${sharing()}<small>Text only. Photos and video are deferred.</small>`,'Save post',values=>{
    if(lab)return send({op:'create',...values},['private','parent'].includes(values.share)?'journey':'home');
    addPost(data,role,values,uid());
    finish('Saved locally · '+labels[values.share],['private','parent'].includes(values.share)?'journey':'home');
  });
}
function thread(p,t){
  if(!threads(p,role).includes(t)) return;
  const parent=t==='parent';
  const comments=p.comments[t].filter(c=>!c.hidden);
  show(parent?'Family thread':'Class thread',`<small>${parent?'Aanya and Riya only in this simulation.':'Class 9B and its teachers in this simulation.'}</small>
    <blockquote>${esc(p.body)}</blockquote>
    ${comments.map(c=>`<div class="comment"><b>${name(c.author)}</b> <small>${c.author==='teacher'?'Teacher feedback':c.author==='parent'?'Encouragement':''}</small>
      <p>${esc(c.body)}</p>${c.author!==role?`<button type="button" data-act="report" data-id="${p.id}" data-comment="${c.id}">${icon('flag',16)}Report comment</button>`:''}</div>`).join('')||'<small>No replies yet.</small>'}
    ${field(role==='parent'?'Leave encouragement':role==='teacher'?'Offer feedback':'Add a constructive reply','body',400)}`,'Send reply',({body})=>{
    if(lab)return send({op:'reply',post:p.id,thread:t,body},null,null,()=>{
      thread(byId(p.id),t);
      panel.querySelector('textarea').scrollIntoView({block:'nearest'});
    });
    addComment(p,role,t,body,uid());
    save();
    render();
    thread(p,t);
    panel.querySelector('textarea').scrollIntoView({block:'nearest'});
    panel.querySelector('#invalid').textContent=storageError||'Reply saved locally.';
  });
}

function settings(){
  if(lab)return show('Emulator account',`<p>Fictional accounts are open to everyone on this computer. Data persists through reload while the emulator runs. No real consent or identity verification takes place.</p>
  <button type="button" data-act="refresh">Refresh from emulator</button>
  ${role==='parent'&&data.consent?'<button type="button" class="danger" data-access="consent" data-enable="false">Withdraw test consent</button>':''}`);
  show('Local demo tools',`<p>Everyone here is fictional. The role switcher simulates different views. Anyone using this browser can inspect the same stored data. This provides no privacy or security.</p>
    <b>Preview a state</b><div class="tools">${['online','offline','loading','error','revoked'].map(s=>`<button type="button" data-state="${s}">${s}</button>`).join('')}</div>
    <button type="button" class="danger" data-act="reset">Reset Bloom examples</button>`);
}
function handle(e){
  const b=e.target.closest('button,[data-go]');
  if(!b)return;
  const d=b.dataset;
  if(lab&&d.act==='refresh'){panel.close();refresh(role);return}
  if(lab&&d.access){
    const cmd={op:d.access,child:d.child,enable:d.enable==='true'};
    if(cmd.enable)send(cmd,'home');
    else show('Revoke access?', '<p>Removed shares and replies will not return after reactivation. Restricted review notes can remain for up to seven days.</p>','Confirm removal',()=>send(cmd,'home'));
    return;
  }
  if(d.go){e.preventDefault();navigate(d.go);return}
  if(d.filter){filter=d.filter;render();$('[data-filter="'+filter+'"]').focus({preventScroll:true});return}
  if(d.state){panel.close();state=d.state;navigate(page);return}
  if(d.min){duration=Number(d.min);resetClock();render();$('[data-min="'+duration+'"]').focus();return}
  const p=byId(d.id||b.closest('[data-post]')?.dataset.post);
  const item=data.reports.find(r=>r.id===b.closest('[data-case]')?.dataset.case);
  switch(d.act){
    case 'settings': settings();break;
    case 'close': panel.close();break;
    case 'reset':
      show('Reset local examples?', '<p>This replaces posts, replies, reports and challenges in this Bloom demo only.</p>','Reset examples',()=>{
        data=initialData();task='';resetClock();state='online';finish('Examples restored','home');
      });break;
    case 'compose':compose(d.previous,d.challenge);break;
    case 'manage':
      show('Manage post',`<blockquote>${esc(p.body)}</blockquote>
        ${p.hidden?'<p>Hidden by a reviewer. Open Safety to see the decision.</p>':
        sharing(p.share)+'<small>Removing an audience also deletes its replies.</small>'}
        <button type="button" class="danger" data-act="delete" data-id="${p.id}">Delete post</button>`,
        p.hidden?'':'Save sharing',({share})=>{
          if(lab)return send({op:'share',post:p.id,share},'journey');
        setAudience(p,role,share);
          finish('Sharing updated · '+labels[share],'journey');
        });break;
    case 'delete':
      show('Delete this post?', '<p>Both threads are removed. Later attempts become standalone posts. Emulator review notes may remain restricted for up to seven days.</p>','Delete post',()=>{
        if(lab)return send({op:'delete',post:p.id},'journey');
        deletePost(data,role,p);finish('Post deleted','journey');
      });break;
    case 'thread':thread(p,d.thread);break;
    case 'challenge':
      show('New challenge',`<label>Title<input name="title" required maxlength="70"></label>
        ${categoryField()}${field('Invitation to class 9B','body',300)}<small>Participation is optional.</small>`,'Share challenge',v=>{
        if(lab)return send({op:'challenge',...v},'challenges');
        data.challenges.unshift({title:clean(v.title,70),body:clean(v.body,300),category:v.category});
        finish('Challenge added','challenges');
      });break;
    case 'report':
      show('Report '+(d.comment?'comment':'post'),`<p>The demo moderator sees this item and your reason. Reporting doesn’t hide content or alert parents.</p>
        ${field('What should the reviewer know?','reason',500)}`,'Send to review',v=>{
          if(lab)return send({op:'report',post:p.id,commentId:d.comment,...v},'safety');
        report(data,role,p,d.comment,v.reason,uid());
          finish('Report saved. Check Safety for updates.');
        });break;
    case 'review':
      show('Review '+(item.appeal?'appeal':'report'),`<blockquote>${esc(item.snapshot)}</blockquote><p>${esc(item.appeal||item.reason)}</p>
        <label>Decision<select name="decision" required><option value="">Choose a decision</option>
        <option value="keep">${item.removed?'Clear concern without restoring':'Keep or restore'}</option><option value="hide">${item.removed?'Uphold concern without restoring':'Hide'}</option></select></label>
        ${field('Explain without naming the reporter','reason',500)}`,'Record decision',v=>{
        if(lab)return send({op:'review',caseId:item.id,...v},'home');
        review(data,role,item,v.decision,v.reason);finish('Decision saved','home');
      });break;
    case 'appeal':
      show('Appeal decision',field('What should the reviewer reconsider?','reason',500),'Submit appeal',v=>{
        if(lab)return send({op:'appeal',caseId:item.id,...v},'safety');
        appeal(item,role,v.reason);finish('Appeal submitted','safety');
      });break;
    case 'clock':
      if(deadline) deadline=0;
      else {if(!remaining)resetClock();deadline=Date.now()+remaining*1000}
      render();$('[data-act="clock"]').focus();break;
    case 'reset-clock':
      resetClock();render();$('[data-act="reset-clock"]').focus();break;
  }
}

document.addEventListener('click',handle);
panel.addEventListener('close',()=>{
  if(panel.open)return;
  panel.replaceChildren();
  if(opener?.isConnected || $('#main')===document.activeElement) return;
  if(opener?.dataset.act){
    const action=opener.dataset.act;
    const id=opener.closest('[data-post]')?.dataset.post;
    const scope=id?'[data-post="'+id+'"] ':'';
    const selector=scope+'[data-act="'+action+'"]'+(opener.dataset.thread?'[data-thread="'+opener.dataset.thread+'"]':'');
    $(selector)?.focus({preventScroll:true});
  }
});
app.addEventListener('input',e=>{if(e.target.id==='task') task=e.target.value});
app.addEventListener('change',e=>{
  if(e.target.id!=='role')return;
  if(lab&&busy){e.target.value=role;return}
  role=e.target.value;
  task='';duration=25;resetClock();state='online';
  notice.textContent='';
  if(lab)return refresh(role);
  navigate('home');
});
if(lab){
  refresh('student',false,true);
  setInterval(()=>refresh(null,true),2500);
  window.addEventListener('offline',()=>{sequence++;unavailableLab(Error())});
}else for(const event of ['online','offline'])window.addEventListener(event,render);
render();
