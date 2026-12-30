import {initialize} from './identity.js';
const $=s=>document.querySelector(s);
const space=$('#space');
const independent=document.body.classList.contains('independent');
const release=document.body.classList.contains('release');
// A foreground request owns the indicator until it settles or a newer one supersedes it.
const waitBox=$('#bloom-wait');
let endWait=()=>{};
function loading(label){
  if(!waitBox)return ()=>{};
  const visible=!waitBox.hidden;
  endWait();
  const show=()=>{
    waitBox.hidden=false;
    waitBox.querySelector('span').textContent=label;
  };
  const timer=visible?null:setTimeout(show,260);
  if(visible)show();
  const finish=()=>{
    clearTimeout(timer);
    if(endWait!==finish)return;
    if(!waitBox.hidden)waitBox.hidden=true;
    waitBox.querySelector('span').textContent='';
  };
  endWait=finish;
  return finish;
}
const activity={join:'Setting up your space…',register:'Setting up your space…',create:'Saving your attempt…',
  share:'Updating who can see this…',reply:'Sending your reply…',challenge:'Saving your challenge…',
  plan:'Saving your next step…',personalize:'Saving your preferences…',delete:'Removing your attempt…',
  report:'Sending your report…',review:'Saving your review…',appeal:'Sending your appeal…',
  erase:'Removing your profile…',contact:'Sending your invitation…',disconnect:'Disconnecting…'};
const ready=loading('Preparing sign-in…');
let journal,personal;
try{
  journal=document.body.classList.contains('studio')?await import('./studio.js'):null;
  personal=document.body.classList.contains('personal')?await import('./personal.js'):null;
}catch(error){
  ready();
  $('#message').textContent='Could not load Bloom. Check your connection and reload.';
  throw error;
}
let page='Home',filter='All',deadline=0,remaining=1500;
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const status=s=>$('#message').textContent=s;
let identity,token,school,state,busy=false,epoch=0;
const categories=['Studies','Sports','Arts','Projects','Other'];
const shares={private:'Private',class:'Class and teachers',parent:'Linked parent',both:'Class and family'};
if(independent)Object.assign(shares,{class:'Everyone in the learning feed',parent:'Family only',both:'Learning feed and family'});
const button=(text)=>`<button class="primary">${text}</button>`;
const category=`<label>Category<select name="category">${categories.map(c=>`<option>${c}</option>`).join('')}</select></label>`;
const audience=value=>`<label>Who can see this?<select name="share">${Object.entries(shares).filter(([id])=>!independent||state.linked||['private','class'].includes(id)).map(([id,label])=>
  `<option value="${id}" ${id===value?'selected':''}>${label}</option>`).join('')}</select></label>`;
const reason='<label>Reason<textarea name="reason" maxlength="500" required></textarea></label>';
function action(op,params,content,label){
  return `<form data-op="${op}" data-params="${esc(JSON.stringify(params))}">${content}${button(label)}</form>`;
}
function report(post,commentId){
  const block=state.blockedUsers?`<details><summary>Block author</summary>${action('block',{post,commentId},'<small>Report first if needed. Blocking hides each other’s posts and replies and disconnects shared family threads. Unblocking does not restore a family link.</small>','Confirm block')}</details>`:'';
  return `<details><summary>Report ${commentId?'reply':'post'}</summary>${action('report',{post,commentId},reason,'Request review')}</details>`+block;
}
function privacyTools(){
  if(!state.blockedUsers)return '';
  return `<section class="card"><h2>Account controls</h2>
    ${(state.permissions||[]).map(p=>action('revokePermission',{entry:p.entry},'<h3>'+esc(p.alias)+'</h3><p>Withdrawal pauses access, disconnects family and removes community sharing and replies. Private work remains.</p><label>Type REVOKE to confirm<input pattern="REVOKE" required></label>','Withdraw permission')).join('')}
    <details><summary>Blocked accounts · ${state.blockedUsers.length}</summary>${state.blockedUsers.map(p=>action('unblock',{entry:p.key},'<b>'+esc(p.alias)+'</b>','Unblock')).join('')||'<p>No blocked accounts.</p>'}</details>
    <button id="downloadWork">Download my own work</button>
    <details><summary>Delete Bloom profile</summary>${action('erase',{},'<p>This removes your Bloom profile, journal, feedback and family links. Restricted cases may remain for seven days. A disabled account marker remains pending cleanup. Google and Firebase Auth accounts are separate. Sign in again first if your session is older than five minutes.</p><label>Type DELETE<input name="confirmation" required pattern="DELETE" autocomplete="off"></label>','Permanently remove my Bloom profile')}</details></section>`;
}
function thread(p,t){
  const title=t==='class'?(independent?'Community feedback':'Class feedback'):'Family encouragement';
  return `<details class="thread"><summary>${title} (${p.comments[t].length})</summary>
    ${p.comments[t].map(c=>`<article class="comment"><b>${esc(c.author)}</b><p>${esc(c.body)}</p>${c.mine?'':report(p.id,c.id)}</article>`).join('')}
    ${action('reply',{post:p.id,thread:t},'<label>Reply<textarea name="body" maxlength="400" required></textarea></label>','Send reply')}</details>`;
}
function post(p){
  const prev=state.posts.find(x=>x.id===p.previousId);
  return `<article class="card"><div class="section-head"><h3>${esc(p.author)}</h3><span class="chip">${esc(p.category)}</span></div>
    <small>${p.hidden?'Hidden by reviewer':shares[p.share]}</small><p class="post-text">${esc(p.body)}</p>
    ${prev?`<details><summary>Earlier attempt</summary><p>${esc(prev.body)}</p></details>`:''}
    ${['class','parent'].filter(t=>p.share===t||p.share==='both').map(t=>thread(p,t)).join('')}
    ${p.mine?`<details><summary>Manage attempt</summary>
      ${p.hidden?'':action('share',{post:p.id},audience(p.share)+'<small>Removing access deletes that audience’s replies. Restricted review notes may remain for up to seven days.</small>','Update sharing')}
      ${action('delete',{post:p.id},'<label>Type DELETE to remove this attempt and replies<input required pattern="DELETE"></label>','Delete attempt')}</details>`:report(p.id)}
  </article>`;
}
function challenges(){
  return `<aside><h2>Challenges</h2>
    ${state.role==='teacher'?`<article class="card">${action('challenge',{},'<label>Title<input name="title" maxlength="70" required></label>'+category+'<label>Optional activity<textarea name="body" maxlength="300" required></textarea></label>','Publish challenge')}</article>`:''}
    ${state.challenges.map(c=>`<article class="card challenge"><small>Optional · ${esc(c.category)}</small><h3>${esc(c.title)}</h3><p>${esc(c.body)}</p></article>`).join('')||'<p>No challenges yet.</p>'}
  </aside>`;
}
function moderation(){
  return state.reports.map(r=>`<article class="card">
    <h3>${esc(r.status)}</h3><p>${esc(r.snapshot)}</p>
    ${[r.reason,r.explanation,r.appeal].filter(Boolean).map(v=>`<blockquote>${esc(v)}</blockquote>`).join('')}
    ${r.removed?'<small>Removed source. Review will not restore the original.</small>':''}
    ${r.canReview?action('review',{caseId:r.id},'<label>Decision<select name="decision" required><option value="">Choose</option><option value="hide">Uphold concern</option><option value="keep">Clear concern</option></select></label>'+reason,'Record decision'):''}
    ${r.canAppeal?action('appeal',{caseId:r.id},reason,'Appeal decision'):''}
    ${state.role==='moderator'&&r.status==='appealed'&&!r.canReview?'<p>Another reviewer must decide this appeal.</p>':''}
  </article>`).join('')||'<p>No cases for this account.</p>';
}
const roles={student:'Student',teacher:'Teacher',parent:'Parent or guardian',moderator:'Moderator'};
function registration(r){
  if(r.independent&&personal){
    const choices=[
      ['student','Student','Keep a journal, discover activities and choose what to share.'],
      ['teacher','Teacher','Offer feedback on shared work and create optional challenges.'],
      ['parent','Parent','Connect by mutual request and encourage a learner.']
    ];
    return `<section class="enroll"><div class="join-art"><img id="profile-art" width="460" height="460" src="/garden.svg#journal" alt=""><p>Choose one profile for this account. Your display name appears when you share or reply.</p></div>
    <div><h1>Find your place.</h1>
    ${action('join',{notice:r.notice},`<label>Display name<input name="alias" required maxlength="48" pattern=".*\\S.*" placeholder="Name or nickname" autocomplete="nickname"></label>
    <fieldset><legend>I’m joining as</legend>${choices.filter(([id])=>!release||id===r.approvedProfile).map(([id,label,detail])=>`<label class="role-pick"><input type="radio" required name="profile" value="${id}"><span>${label}<small>${detail}</small></span></label>`).join('')}</fieldset>
    <small>${release?'Only the approved profile is available.':'Profiles are self-described. Teacher status is unverified.'} Private attempts stay out of the feed.</small>
    <label class="agreement"><input required name="accept" type="checkbox"><span>${release?'I accept the <a href="/notice" target="_blank" rel="noopener">current terms and privacy notice</a>.':'I’m an adult testing with fictional content.'} I’ll leave personal information out of posts and keep feedback constructive.</span></label>`,'Join Bloom')}
    </div></section>`;
  }
  if(r.independent)return `<article class="card narrow"><div class="eyebrow">Welcome to Bloom</div><h1>Make it yours</h1>
    ${action('join',{notice:r.notice},`<label>Display name<input name="alias" required maxlength="48" autocomplete="nickname"></label>
    <label>I’m joining as<select name="profile" required><option value="">Select a profile</option>
    <option value="student">Student · journal and share progress</option>
    <option value="teacher">Teacher · give feedback and create challenges</option>
    <option value="parent">Parent · encourage a family member</option></select></label>
    <small>Profiles are self-described. Teachers have no access to private work. Your name is visible when you share or reply.</small>
    <label class="agreement"><input name="accept" required type="checkbox"><span>I’m an adult testing with fictional learning content. I’ll keep feedback constructive and leave personal details out of posts.</span></label>`,'Join Bloom')}
    </article>`;
  const intro={
    student:'My attempts start private. I choose what to share and will keep personal details out of posts.',
    teacher:'I will give constructive feedback in my assigned class and protect student information.',
    parent:'I am authorized to act for this child. I understand that family access and consent are separate steps.',
    moderator:'I will keep reports confidential and leave appeals of my decisions to another reviewer.'
  };
  const params={entry:r.entry,notice:r.notice};
  return `<article class="narrow card"><div class="eyebrow">${esc(school)} · ${roles[r.assignment]}</div>
    <h1>${r.pending?'Waiting for school approval':'Register as '+roles[r.assignment].toLowerCase()}</h1>
    <p>Invitation expires ${esc(new Date(r.expires).toLocaleString())}. If the role is wrong, sign out and contact your school.</p>
    ${r.pending?'<p>Your request is with the school office. You can sign out and return later.</p>'+action('withdraw',params,'','Withdraw request'):
      action('register',params,'<label>Display name<input name="alias" maxlength="48" required autocomplete="nickname"></label><small>Use the name your school recognizes. People you interact with may see it.</small><p>School notice '+esc(r.notice)+' · Read the notice supplied by your school before registering.</p><label class="agreement"><input name="accept" type="checkbox" required><span>I have read the notice. '+intro[r.assignment]+'</span></label>','Request approval')}
    </article>`;
}
function invitations(){
  const children=state.roster.filter(a=>!a.guardianName).map(a=>`<option value="${esc(a.id)}">${esc(a.alias)} · ${esc(a.id)}</option>`).join('');
  return `<details class="card"><summary>Invite a school member</summary>
    <p>Check the school record and account independently. Give the person this school ID through a verified channel. Invitations last 24 hours. No email is sent.</p>
    ${Object.entries(roles).map(([assignment,title])=>`<details><summary>${title}</summary>${action('invite',{assignment},
      '<label>Invited Google address<input type="email" name="email" maxlength="254" autocomplete="off" required></label><label>School roster label<input name="label" required maxlength="48"></label>'+
      (assignment==='parent'?'<label>Verified child<select name="child" required><option value="">Choose an unlinked student</option>'+children+'</select></label>':
      assignment==='moderator'?'':'<label>Assigned class ID<input name="classId" required maxlength="128" pattern="[A-Za-z0-9_\\-]+"></label>'),'Create invitation')}</details>`).join('')}
  </details>${state.invitations.map(a=>`<article class="card"><h3>${esc(a.label)} · ${roles[a.role]}</h3><p>Awaiting registration until ${esc(new Date(a.expires).toLocaleString())}</p>${action('cancel',{entry:a.entry},'','Cancel invitation')}</article>`).join('')}`;
}
function roster(){
  return `<div class="narrow"><h1>Roster approvals</h1>
    <p>School ID · ${esc(school)}. Approve only independently verified assignments.</p>${invitations()}
    ${state.admissions.map(a=>`<article class="card"><h3>${esc(a.alias)}</h3><p>${esc(a.role)} · ${esc(a.classId||a.childName)}</p>
    <p>${esc(a.label)}</p>${action('admit',{entry:a.key},'','Approve assignment')}${action('cancel',{entry:a.key},'','Decline request')}</article>`).join('')||'<p>No pending assignments.</p>'}
    ${state.roster.map(a=>`<article class="card"><h3>${esc(a.alias)}</h3>
      <p>Guardian · ${esc(a.guardianName||'Awaiting approval')} · Consent ${a.consent?'granted':'pending'}</p>
      <small>Revocation removes existing shares and replies. Guardian changes require new consent.</small>
      ${a.guardianName?action('link',{child:a.id,enable:!a.linked},'',a.linked?'Revoke guardian':'Confirm guardian link'):''}
      ${action('enroll',{child:a.id,enable:!a.assigned},'',a.assigned?'Remove from class':'Enroll in class')}</article>`).join('')}
    <details><summary>Suspend school access</summary>${state.accounts.map(a=>`<article class="card"><h3>${esc(a.alias)} · ${esc(a.role)}</h3>
      ${action('suspend',{account:a.id},'<label>Type SUSPEND to revoke access. Student or guardian suspension clears linked shares.<input required pattern="SUSPEND"></label>','Suspend')}</article>`).join('')}</details></div>`;
}
function consent(){
  return `<article class="card"><h2>Family access</h2><p>${esc(state.childName)} · Notice ${esc(state.noticeVersion)}</p>
    <p>Allow classroom participation, optional family sharing and restricted review of reports. Withdrawal pauses access and clears shares and replies. Private attempts remain. Removed case notes may remain for seven days.</p>
    ${action('consent',{enable:!state.consent,notice:state.noticeVersion},'',state.consent?'Withdraw consent':'Grant consent')}</article>`;
}
function familyPage(){
  if(state.linked)return `<article class="card narrow"><h2>Connected with ${esc(state.contact||state.childName)}</h2><p>Only attempts explicitly shared with family appear here. Disconnecting removes family replies and sharing.</p>
    ${action('disconnect',{},'','Disconnect family')}</article>`;
  if(state.role==='student')return `<article class="card narrow"><h2>Connect with family</h2>
    <p>Your family member signs in with the matching Google address and accepts your request in Family. Your posts stay private until you choose to share them.</p>
    ${state.requested?action('disconnect',{},'<p>Request sent in Bloom. Requests expire after 24 hours. Cancel to send another.</p>','Cancel request'):
      action('contact',{},'<label>Family member’s Google email<input name="email" type="email" maxlength="254" required></label><small>No email will be sent. Both accounts must approve the link.</small>','Request connection')}</article>`;
  return `<article class="card narrow"><h2>Family requests</h2>${state.requests?.map(r=>`<h3>${esc(r.alias)}</h3><p>Accept only if you recognize this person.</p>
    ${action('respond',{entry:r.entry,enable:true},'','Accept connection')}${action('respond',{entry:r.entry,enable:false},'','Decline')}`).join('')||'<p>No requests yet. Ask your family member to enter your Google email in Family.</p>'}</article>`;
}
let savedWork=null,breakLength=0;
function resetSession(){
  savedWork=null;breakLength=0;deadline=0;remaining=journal?.seconds()||1500;
}
function updateClock(){
  if(deadline){
    remaining=Math.max(0,Math.ceil((deadline-Date.now())/1000));
    if(!remaining)deadline=0;
  }
  const clock=$('#clock');
  const mini=$('#sessionTime');
  if(mini){
    mini.parentElement.hidden=page==='Focus'||(!deadline&&savedWork===null&&remaining===(journal?.seconds()||1500));
    mini.previousElementSibling.textContent=savedWork!==null?'Break':deadline?'Focusing':remaining?'Paused':'Finished';
    mini.textContent=[Math.floor(remaining/60),remaining%60].map(n=>String(n).padStart(2,'0')).join(':');
  }
  if(clock){
    clock.textContent=[Math.floor(remaining/60),remaining%60].map(x=>String(x).padStart(2,'0')).join(':');
    const ring=$('#orbit-progress');
    const total=breakLength||journal?.seconds()||1500;
    const progress=1-remaining/total;
    if(ring)ring.setAttribute('stroke-dashoffset',String(100*progress));
    $('#toggleTimer').textContent=deadline?'Pause':remaining===total?'Start':remaining?'Resume':'Start again';
    if($('#phase')){
      const resting=savedWork!==null;
      const phase=resting?(remaining?'Break · look away from the screen':'Break complete · return when ready'):
        !remaining?'Session complete · what changed?':!deadline&&remaining<total?'Paused · pick up when ready':
        progress<.1?'Settle in · choose one thing':progress<.85?'Stay with your intention':'Wrap up · capture a thought';
      if($('#phase').textContent!==phase)$('#phase').textContent=phase;
      $('#takeBreak').textContent=resting?'Back to focus':'Take a break';
      $('#restLength').disabled=resting;
      $('#resetTimer').textContent=resting?'Reset break':'Reset';
      $('#sunrise').setAttribute('transform','translate('+Math.round(480*progress)+' '+Math.round(-110*Math.sin(Math.PI*progress))+')');
    }
  }
}
if(independent)setInterval(updateClock,500);
function dashboard(){
  const student=state.role==='student',parent=state.role==='parent';
  const pages=['Home',...(student?['My journey']:[]),...(parent?[]:['Challenges','Focus']),...(state.role==='teacher'?[]:['Family']),'Safety'];
  const tabs=`<nav class="bloom-tabs" aria-label="Workspace">${pages.map(p=>`<button data-page="${p}" ${p===page?'aria-current="page"':''}>${p}</button>`).join('')}</nav>`;
  if(page==='Challenges')return tabs+'<div class="narrow">'+challenges()+'</div>';
  if(page==='Family')return tabs+familyPage();
  if(page==='Focus')return tabs+`<article class="card narrow"><h1>Make time to focus</h1><p>This private timer stays in this tab. It doesn’t measure effort or affect your profile.</p>
    <h2 id="clock" role="timer">25:00</h2><div class="row"><button class="primary" id="toggleTimer">Start</button><button id="resetTimer">Reset</button></div></article>`;
  if(page==='Safety')return tabs+`<div class="narrow"><h1>Reports and decisions</h1><p>Report a post or reply from its menu. A reviewer can see the reported text and reason. No automatic alerts go to family. A second reviewer is needed for appeals.</p>${moderation()}</div>`;
  const mine=page==='My journey';
  const earlier=state.posts.filter(p=>p.mine&&!p.hidden).map(p=>`<option value="${esc(p.id)}">${esc(p.body.slice(0,65))}</option>`).join('');
  const composer=student?`<details class="card"><summary>New attempt</summary>${action('create',{},'<label>What did you try?<textarea name="body" required maxlength="1000"></textarea></label>'+category+
      '<label>Earlier attempt<select name="previousId"><option value="">Start a new journey</option>'+earlier+'</select></label>'+audience('private')+'<small>Feed posts are visible to all students and teachers here. Family replies stay separate.</small>','Save attempt')}</details>`:'';
  const posts=state.posts.filter(p=>(!mine||p.mine)&&(filter==='All'||p.category===filter)).sort((a,b)=>b.createdAt-a.createdAt);
  return tabs+`<section class="hero"><img src="/study.svg" alt=""><div class="eyebrow">${esc(state.role)} · Bloom</div>
    <h1>${mine?'My journey':parent?'Shared with me':'Learning feed'}</h1><p>${student?'What did you learn today?':parent?'Encourage the next step.':'Offer feedback where it helps.'}</p></section>
    <div class="layout"><div>${composer}<div class="bloom-tabs">${['All',...categories].map(c=>`<button data-filter="${c}" aria-pressed="${filter===c}">${c}</button>`).join('')}</div>
    ${posts.map(post).join('')||'<article class="card"><h2>No attempts yet</h2><p>'+(student?'Save an attempt privately or share it when you’re ready.':parent?'Shared attempts will appear here.':'Share an optional challenge to get started.')+'</p></article>'}</div>
    ${parent?familyPage():challenges()}</div>`;
}
function content(){
  if(state.withdrawn)return '<h1>Request withdrawn</h1><p>Sign out. A new invitation is required to apply again.</p>';
  if(state.registration)return registration(state.registration);
  if(state.role==='moderator')return '<div class="narrow"><h1>Reports and decisions</h1>'+moderation()+'</div>';
  if(journal)return journal.studio({state,page,filter,esc,action,report,category,audience,shares,moderation,familyPage})+(page==='Safety'?privacyTools():'');
  if(independent)return dashboard();
  const role=state.role;
  if(role==='admin')return roster();
  if(state.blocked)return '<h1>Waiting for consent</h1><p>Ask your school to confirm the guardian link and current notice.</p>';
  if(role==='parent'&&!state.linked)return '<h1>Guardian verification pending</h1>';
  if(role==='parent'&&!state.consent)return consent();
  const student=role==='student';
  const earlier=state.posts.filter(p=>p.mine&&!p.hidden).map(p=>`<option value="${esc(p.id)}">${esc(p.body.slice(0,65))}</option>`).join('');
  return `<section class="hero"><img src="/study.svg" alt=""><div class="eyebrow">${esc(role)} · ${esc(school)}</div>
    <h1>${student?'My learning':role==='teacher'?'Class feed':'Shared with me'}</h1>
    <p>${student?'Share a step along the way.':role==='teacher'?'Offer feedback where it helps.':'Encourage the work behind each attempt.'}</p></section>
    <div class="layout"><div>
    ${student?`<details class="card"><summary>New attempt</summary>${action('create',{},'<label>What did you try?<textarea name="body" required maxlength="1000"></textarea></label>'+category+
      '<label>Earlier attempt<select name="previousId"><option value="">Start a new journey</option>'+earlier+'</select></label>'+audience('private')+'<small>Class and family replies stay separate.</small>','Save attempt')}</details>`:''}
    <h2>${student?'My journey and class':'Recent attempts'}</h2>
    ${[...state.posts].sort((a,b)=>b.createdAt-a.createdAt).map(post).join('')||'<p>No attempts to show yet.</p>'}
    <h2>Reports and decisions</h2>${moderation()}</div>${role==='parent'?consent():challenges()}</div>`;
}
async function sync(command,background=false){
  if(!token||busy)return;
  const seq=epoch;
  busy=true;
  const finish=background?null:loading(command?(activity[command.op]||'Saving changes…'):'Opening your space…');
  if(!background)space.setAttribute('aria-busy','true');
  try{
    const jwt=await token();
    if(seq!==epoch)return;
    const path=command?(state.registration?'registration':'command'):'view';
    const res=await fetch((independent?'/v1/bloom/':'/v1/schools/'+school+'/')+path,{method:'POST',
      cache:'no-store',signal:AbortSignal.timeout(8000),headers:{Authorization:'Bearer '+jwt,'Content-Type':'application/json'},
      body:JSON.stringify(command||{})});
    if(seq!==epoch)return;
    if(res.status===409){personal?.clear();status('Conflict. Refresh and review changes before retrying.');space.innerHTML='<button id="retry">Refresh</button>';state=null;return}
    if(res.status===422){status('Check the required fields and text length.');return}
    if(res.status===429){status('Please wait a minute before trying another change.');return}
    if(!res.ok)throw Object.assign(Error(),{code:res.status});
    const result=(await res.json()).data;
    if(seq!==epoch)return;
    if(result.erased){
      await $('#logout').onclick();
      status('Bloom profile removed. Your Google account is unchanged.');
      return;
    }
    // Ignore unrelated room revisions so a private change elsewhere doesn't clear a draft.
    if(background&&state&&JSON.stringify({...result,version:0})===JSON.stringify({...state,version:0})){
      state.version=result.version;
      return;
    }
    if(journal&&command?.op==='create'){page='Home';filter='All'}
    const draft=journal&&background&&$('#composer')?.open?$('#composer'):null;
    const edits=personal&&background&&state?.role===result.role?
      Array.from(space.querySelectorAll('.thread[open] form[data-op=reply],details[open] form[data-op=challenge]'))
        .filter(form=>form.elements.body.value||form.elements.title?.value):[];
    state=result;
    personal?.refresh(state,command?.op);
    $('#profile').textContent=state.role?state.displayName+' · '+state.role:'Registration';
    space.innerHTML=content();
    // Only restore text if the same authorized thread still exists. Always render fresh comments.
    for(const edit of edits){
      const fresh=Array.from(space.querySelectorAll('form[data-op="'+edit.dataset.op+'"]'))
        .find(form=>form.dataset.params===edit.dataset.params);
      if(!fresh)continue;
      fresh.closest('details').open=true;
      for(const name of ['body','title','category']){
        if(fresh.elements.namedItem(name))fresh.elements.namedItem(name).value=edit.elements.namedItem(name).value;
      }
    }
    if(draft&&$('#composer')&&state.role==='student'&&
       (!draft.querySelector('[name=previousId]').value||state.posts.some(p=>p.mine&&!p.hidden&&p.id===draft.querySelector('[name=previousId]').value))&&
       state.linked===!!draft.querySelector('[value=parent]')){
      const openDraft=$('#composer');
      const previous=draft.querySelector('[name=previousId]');
      const selected=previous.value;
      previous.innerHTML=openDraft.querySelector('[name=previousId]').innerHTML;
      previous.value=selected;
      openDraft.replaceWith(draft);
    }
    updateClock();
    status(command?'Saved.':background?'Access or content changed.':'');
    if(!background)$('#main').focus();
  }catch(e){
    if(seq!==epoch)return;
    state=null;$('#profile').textContent='';personal?.clear();
    space.innerHTML='<button id="retry">Retry</button>';
    status(e.code===403?(release?'Access unavailable. Check your Google account, approval and guardian permission.':'Access denied. Check the account and try again.'):e.code===401?'Session invalid. Sign out and sign in again.':'Disconnected. Refresh before resubmitting. Nothing is queued.');
    if(release){
      const support=document.createElement('a');
      support.href='/notice';support.textContent='Read terms, privacy and support';space.append(support);
    }
  }finally{finish?.();if(seq===epoch){busy=false;space.removeAttribute('aria-busy')}}
}
space.addEventListener('change',e=>{
  if(e.target.name==='profile'&&$('#profile-art')&&['student','teacher','parent'].includes(e.target.value))
    $('#profile-art').src='/garden.svg#'+e.target.value;
});
$('#login form').onsubmit=async e=>{
  e.preventDefault();school=$('#school')?.value;
  if(!independent&&!/^[A-Za-z0-9_-]{1,128}$/.test(school))return;
  $('#start').disabled=true;
  const finish=loading('Waiting for Google…');
  try{
    token=await identity.login();
    $('#login').hidden=true;$('#logout').hidden=false;
    if(personal){history.replaceState(null,'',location.pathname);window.scrollTo(0,0)}
    await sync();
  }catch{status('Could not sign in. Check the approved account and try again.')}
  finally{finish();$('#start').disabled=false}
};
$('#logout').onclick=async()=>{
  const finish=loading('Signing out…');
  busy=false;space.removeAttribute('aria-busy');
  epoch++;token=null;state=null;space.replaceChildren();$('#profile').textContent='';
  page='Home';filter='All';deadline=0;remaining=1500;savedWork=null;breakLength=0;
  journal?.clearStudio();personal?.clear();
  $('#logout').hidden=true;$('#login').hidden=false;($('#school')||$('#start')).focus();
  try{await identity.logout();status('Signed out.');setTimeout(()=>{if($('#message').textContent==='Signed out.')status('')},3000)}catch{status('Close this tab to clear the session.')}
  finally{finish()}
};
space.onclick=e=>{
  if(e.target.id==='retry')return sync();
  if(!independent||!state)return;
  const {dataset,id}=e.target.closest('button')||e.target;
  if(id==='downloadWork'){
    const work={displayName:state.displayName,preferences:state.preferences,
      attempts:state.posts.filter(p=>p.mine).map(({comments,...post})=>post),
      replies:state.posts.flatMap(p=>Object.values(p.comments).flat().filter(c=>c.mine).map(c=>c.body)),
      challenges:state.challenges.filter(c=>c.mine)};
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(work,null,2)],{type:'application/json'}));
    a.download='my-bloom-work.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  }
  if(dataset.page||dataset.filter){
    page=dataset.page||page;filter=dataset.filter||'All';
    space.innerHTML=content();status('');updateClock();
    if(dataset.page)$('#main').focus();
    else $('[data-filter][aria-pressed=true]')?.focus();
  }
  if(id==='toggleTimer'){deadline=deadline?0:Date.now()+(remaining||journal?.seconds()||1500)*1000;updateClock()}
  if(id==='resetTimer'){deadline=0;remaining=breakLength||journal?.seconds()||1500;updateClock()}
  if(id==='takeBreak'){
    updateClock();deadline=0;
    if(savedWork===null){
      savedWork=remaining;breakLength=Number($('#restLength').value)*60;remaining=breakLength;
      deadline=Date.now()+remaining*1000;
    }else{remaining=savedWork;savedWork=null;breakLength=0}
    updateClock();
  }
};
journal?.wire(space,{getState:()=>state,reset:resetSession,show:name=>{
  if(name){page=name;filter='All'}
  space.innerHTML=content();status('');updateClock();
  if(name)$('#main').focus();
}});
space.onsubmit=e=>{
  e.preventDefault();
  if(e.target.hasAttribute('data-local'))return;
  if(!state||busy){status('Please retry after the current request finishes.');return}
  const f=e.target,values=Object.fromEntries(new FormData(f));
  if(state.registration){
    if(values.accept)values.accept=true;
    return sync({op:f.dataset.op,...JSON.parse(f.dataset.params),...values});
  }
  if(!values.previousId)delete values.previousId;
  if(journal&&f.dataset.op==='create'){
    values.category=f.elements.category.value;
    for(const key of ['moment','ask','next','challengeId'])if(!values[key]?.trim())delete values[key];
  }
  sync({op:f.dataset.op,...JSON.parse(f.dataset.params),...values,requestId:crypto.randomUUID(),version:state.version});
};
window.addEventListener('offline',()=>{
  if(!token)return;
  endWait();busy=false;space.removeAttribute('aria-busy');
  personal?.clear();  epoch++;state=null;$('#profile').textContent='';space.innerHTML='<button id="retry">Retry</button>';status('Offline. Reconnect to refresh.');
});
setInterval(()=>{if(state&&!state.withdrawn&&!busy&&(!release||!document.hidden))sync(null,true)},release?30000:4000);
if(release)document.addEventListener('visibilitychange',()=>{if(state&&!document.hidden&&!busy)sync(null,true)});
personal?.attach({
  async save(op,params){
    const seq=epoch;
    while(busy&&seq===epoch)await new Promise(resolve=>setTimeout(resolve,60));
    if(seq===epoch&&state?.role)await sync({op,...params,requestId:crypto.randomUUID(),version:state.version});
  },
  apply(p){
    const idle=!deadline&&savedWork===null&&remaining===journal.seconds();
    journal.profile(p,idle);
    if(idle)remaining=journal.seconds();
  },
  async send(key,payload,signal){
    const seq=epoch,jwt=await token();
    if(epoch!==seq||!state?.role||signal.aborted)throw Error();
    const res=await fetch('/v1/bloom/ai',{method:'POST',cache:'no-store',redirect:'error',signal,
      headers:{Authorization:'Bearer '+jwt,'Content-Type':'application/json','X-Bloom-Key':key},body:JSON.stringify(payload)});
    const data=await res.json();
    if(!res.ok)throw Error(data.error);
    return data.data;
  },
  importText(tool,text){
    if(state?.role!=='student')return;
    page=journal.importSuggestion(tool,text);
    space.innerHTML=content();updateClock();
    if(page==='Challenges'){
      $('.deck-builder').open=true;
      const notes=$('.deck-builder [name=notes]');
      notes.value=text.slice(0,800);notes.focus();
    }else $('#main').focus();
    status('Private in this tab. Review the suggested lines before using them.');
  }
});
try{identity=await initialize();$('#start').disabled=false}
catch{status('Sign-in is unavailable. Check the server configuration.')}
finally{ready()}
