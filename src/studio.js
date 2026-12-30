// The journal is derived only from the current viewer's authorized projection.
const icons={
  Discover:'M8 3h8m-6 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8',
  Home:'M3 11 12 3l9 8v10h-6v-7H9v7H3z',
  'My journey':'M3 4h5q4 0 4 4 0-4 4-4h5v15h-5q-4 0-4 2-1-2-4-2H3zM12 8v13',
  Challenges:'M5 21V3l13 3-4 4 4 5-13-3',
  Focus:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 6v6l4 2',
  Family:'M12 21C-7 9 6-1 12 7c6-8 19 2 0 14Z',
  Safety:'M12 2l8 3v7q0 6-8 10-8-4-8-10V5zM8 12l3 3 5-6',
  Plans:'M4 20l4-1L21 6l-3-3L5 16zM14 7l3 3',
  arrow:'M4 12h16m-6-6 6 6-6 6',plus:'M12 4v16M4 12h16',
  private:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3'
};
const icon=k=>`<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
const topics=['Studies','Sports','Arts','Projects','Other'];
const ideas={
  Studies:['Close your notes. Explain one idea in three sentences.','Draw the problem before you try to solve it.','Turn the mistake into a question and answer it tomorrow.'],
  Sports:['Slow down one movement. What changes when you pause halfway?','Try two ways of starting. Which feels more controlled?','Describe the part that felt different in your own words.'],
  Arts:['Make a second version with one fewer element.','Try a different rhythm, color or point of view.','Compare the two versions. Which detail would you keep?'],
  Projects:['Build the smallest piece someone can try.','Ask someone to try it without instructions. What surprised them?','Change just one thing and repeat the same test.'],
  Other:['Pick one small part to practise on its own.','Teach it to someone using an everyday example.','What would you do differently if you had five minutes?']
};
const asks={Hint:'A small hint',Question:'A question to think about',Encouragement:'Encouragement'};
const starters={Hint:['One clue to try is…','Look again at…'],Question:['What happens if…','How would you explain…'],Encouragement:['I noticed you…','It took courage to…']};
let lens='',idea=0,topic='Studies',minutes=25,focusPost='',returnNote='',practice='';
export function clearStudio(){
  prefs=null;
  desk=freshDesk();
  lens='';idea=0;topic='Studies';minutes=25;focusPost='';returnNote='';practice='';
}
export const seconds=()=>minutes*60;
export function wire(space,{getState,show,reset}){
  const draft=(previous,challenge,note='')=>{
    const form=space.querySelector('form[data-op=create]');
    if(!form)return;
    form.closest('details').open=true;
    const fields=form.elements;
    fields.body.value=note;
    fields.previousId.value=previous?.id||'';
    fields.share.value='private';
    fields.category.value=challenge?.category||previous?.category||topic;
    fields.challengeId.value=challenge?.id||'';
    if(challenge){
      form.querySelector('#context').textContent='Responding to '+challenge.title;
      fields.category.disabled=true;
    }
    if(previous)form.querySelector('#context').textContent='Following up on “'+previous.body.slice(0,100)+'”';
    fields.body.focus();
    form.closest('details').scrollIntoView({block:'start'});
  };
  wireDesk(space,{getState,show,reset,draft});
  wireRooms(space,{getState,show,reset});
  space.addEventListener('change',e=>{
    if(e.target.id==='ideaTopic'){
      topic=e.target.value;idea=0;
      space.querySelector('#idea').textContent=ideas[topic][idea];
    }
  });
  space.addEventListener('input',e=>{if(e.target.id==='reflection')returnNote=e.target.value});
  space.addEventListener('click',e=>{
    const el=e.target.closest('button');
    if(!el||!getState())return;
    const d=el.dataset,{id}=el,s=getState();
    if(d.story){
      const chain=[];
      let p=s.posts.find(item=>item.id===d.story);
      while(p?.mine&&!p.hidden&&!chain.includes(p)){
        chain.unshift(p);
        p=s.posts.find(item=>item.id===p.previousId);
      }
      if(!chain.length)return;
      const sheet=document.createElement('dialog');
      sheet.className='story';
      sheet.setAttribute('aria-labelledby','story-title');
      sheet.innerHTML='<div class="row"><span class="eyebrow">Bloom / My learning story</span><button data-close>Close</button></div><h1 id="story-title">How I got here</h1><p class="instructions">Choose what goes on this page. Private attempts are unchecked. No replies or private plans are included. Review your text before printing or saving a PDF.</p><div class="story-list"></div><div class="takeaway"><label>What I’ll take forward<textarea maxlength="400" placeholder="The most surprising thing I learned was…"></textarea></label><p></p></div><button class="primary" data-print>Print or save as PDF</button>';
      const list=sheet.querySelector('.story-list');
      for(const entry of chain){
        const step=document.createElement('article');
        step.innerHTML='<label><input type="checkbox"><span></span></label><p></p>';
        step.querySelector('span').textContent=[entry.category,entry.moment||'Attempt',new Date(entry.createdAt).toLocaleDateString()].join(' · ');
        step.querySelector('input').checked=entry.share!=='private';
        step.querySelector('p').textContent=entry.body;
        if(entry.share==='private')step.querySelector('label').append(' (private)');
        list.append(step);
      }
      const print=sheet.querySelector('[data-print]');
      const refresh=()=>{print.disabled=!list.querySelector('input:checked')};
      list.onchange=refresh;refresh();
      const close=()=>{sheet.close();sheet.remove();el.focus()};
      sheet.querySelector('[data-close]').onclick=close;
      sheet.oncancel=event=>{event.preventDefault();close()};
      print.onclick=()=>{
        if(!list.querySelector('input:checked'))return;
        sheet.querySelector('.takeaway p').textContent=sheet.querySelector('textarea').value;
        window.print();
      };
      space.append(sheet);sheet.showModal();
    }
    if(d.page)lens='';
    if(d.lens){desk.room.request='';lens=d.lens;show();space.querySelector('[data-lens][aria-pressed=true]')?.focus()}
    if(d.starter){
      const field=el.closest('.thread').querySelector('textarea[name=body]');
      field.value=(field.value+(field.value?' ':'')+d.starter.replace('…',' ')).slice(0,400);
      field.focus();
    }
    if(id==='another')space.querySelector('#idea').textContent=ideas[topic][idea=(idea+1)%ideas[topic].length];
    if(d.minutes){minutes=Number(d.minutes);reset();show('Focus');space.querySelector('[data-minutes][aria-pressed=true]').focus()}
    if(d.focus||id==='practice'){
      focusPost=d.focus||'';practice=d.focus?'':ideas[topic][idea];desk.goal='';show('Focus');
      desk.focusId=d.focus||'';
    }
    if(d.follow||d.challenge||id==='reflect'||d.new){
      const previous=s.posts.find(p=>p.id===(d.follow||(id==='reflect'?focusPost:''))&&p.mine);
      const challenge=s.challenges.find(c=>c.id&&c.id===d.challenge);
      lens='';show('Home');
      draft(previous,challenge,id==='reflect'?returnNote:'');
    }
  });
}
export function studio({state:s,page,filter,esc,action,report,category,audience,shares,moderation,familyPage}){
  const student=s.role==='student',parent=s.role==='parent',teacher=s.role==='teacher';
  const all=[...s.posts].sort((a,b)=>b.createdAt-a.createdAt);
  const mine=all.filter(p=>p.mine&&!p.hidden);
  const planned=mine.filter(p=>p.next);
  const needs=p=>p.ask&&!p.comments.class.some(c=>c.mine);
  const requests=all.filter(needs);
  const names={Home:teacher?'Feedback':parent?'Together':'Home',Plans:'Next steps',Safety:'Help & safety'};
  const pages=['Home',...(student?['My journey','Plans',...(prefs?['Discover']:[])]:[]),...(parent?[]:['Challenges','Focus']),...(teacher?[]:['Family']),'Safety'];
  const nav=`<nav class="rail ${student?'student-rail':''}" aria-label="Workspace">${student?'<small>My space</small>':''}${pages.map(n=>`<button data-page="${n}" ${page===n?'aria-current="page"':''}>${icon(n)}${teacher&&n==='Focus'?'Prep room':names[n]||n}${n==='Safety'&&s.reports.some(r=>r.canReview||r.canAppeal)?'<i aria-label="Review available">•</i>':''}</button>`).join('')}${!parent?'<button class="mini-session" data-page="Focus" hidden><span>Focus running</span><b id="sessionTime"></b></button>':''}</nav>`;
  const scene={Home:teacher?'feedback':parent?'together':'garden','My journey':'journal',Plans:'steps',Discover:'lab',
    Challenges:teacher?'workshop':'summit',Focus:teacher?'prep':'moon',Family:'hearts',Safety:'haven'}[page]||'garden';
  const wrap=body=>`<div class="desk" data-role="${s.role}" data-scene="${scene}">${nav}<div class="work">${body}</div></div>`;
  const go=(name,label)=>`<button data-page="${name}" class="link">${label} ${icon('arrow')}</button>`;
  const heading=(title,detail)=>`<div class="intro"><div class="eyebrow">Bloom / ${names[page]||page}</div><h1>${title}</h1><p>${detail}</p></div>`;
  const date=p=>new Date(p.createdAt).toLocaleDateString(undefined,{day:'numeric',month:'short'});
  const ancestry=p=>{
    const chain=[],seen=new Set([p.id]);
    while(p.previousId&&!seen.has(p.previousId)){
      const prev=all.find(a=>a.id===p.previousId&&!a.hidden);
      if(!prev)break;
      seen.add(prev.id);chain.unshift(prev);p=prev;
    }
    return chain;
  };
  const chip=(name,val,active,label)=>`<button data-${name}="${esc(val)}" aria-pressed="${active}">${esc(label)}</button>`;
  const chips=(arr,name,selected)=>`<div class="chips">${arr.map(v=>chip(name,v,v===selected,v)).join('')}</div>`;
  const focus=p=>`<button class="link" data-focus="${p.id}">${icon('Focus')} Focus on this</button>`;
  const follow=p=>`<button class="link" data-follow="${p.id}">${icon('plus')} Next attempt</button>`;
  const choices=(items,empty)=>`<option value="">${empty}</option>${Object.entries(items).map(([key,label])=>`<option value="${key}">${label}</option>`).join('')}`;
  function composer(){
    const earlier=mine.map(p=>`<option value="${p.id}">${esc(p.body.slice(0,60))}</option>`).join('');
    return `<details class="card compose" id="composer"><summary>${icon('plus')} New attempt <small>${icon('private')} Starts private</small></summary>
      ${action('create',{},`<div id="context"></div><label>What did you try?<textarea required maxlength="1000" name="body" placeholder="I tried a different way to…"></textarea></label>
      <div class="pair">${category}<label>What happened?<select name="moment">${choices({Practice:'Practised',Stuck:'Got stuck',Experiment:'Changed strategy',Breakthrough:'It clicked'},'Optional')}</select></label></div>
      <label>Earlier attempt<select name="previousId"><option value="">Start a new journey</option>${earlier}</select></label>
      <div class="pair">${audience('private')}<label>Feedback I’d like<select name="ask">${choices(asks,'No request')}</select></label></div>
      <small>The feed includes every student and teacher here. Each attempt has its own audience.</small>
      <label>Next step · only you<input name="next" maxlength="180" placeholder="One small experiment for later (optional)"></label>
      <input type="hidden" name="challengeId">`,'Save attempt')}
    </details>`;
  }
  function thread(p,t){
    const list=p.comments[t],family=t==='parent';
    const hints=family?['I noticed you…','What surprised you about…','Would it help if I…']:starters[p.ask]||['I noticed…','Have you tried…'];
    return `<details class="thread"><summary>${family?'Family encouragement':'Community feedback'} · ${list.length}</summary>
      ${list.map(c=>`<div class="comment"><b>${esc(c.author)}</b><p>${esc(c.body)}</p>
      ${p.mine&&!c.mine?action('helpful',{post:p.id,commentId:c.id,thread:t,enable:!c.helpful},'',c.helpful?'Marked helpful · undo':'This helped'):c.helpful?'<small>Marked helpful by the learner</small>':''}
      ${p.mine&&!c.mine?follow(p):''}${c.mine?'':report(p.id,c.id)}</div>`).join('')}
      <small>${family?'Only the two connected accounts see family replies.':'Visible to everyone in the feed.'} Tap a starter to edit it.</small>
      <div class="chips">${hints.map(h=>`<button data-starter="${h}">${h}</button>`).join('')}</div>
      ${action('reply',{post:p.id,thread:t},'<label>Reply<textarea name="body" maxlength="400" required></textarea></label>','Send reply')}</details>`;
  }
  function timeline(p){
    const prior=ancestry(p);
    if(!prior.length)return '';
    return `<details class="timeline" ${page==='My journey'?'open':''}><summary>See what changed · ${prior.length+1} attempts</summary>
      <ol>${[...prior,p].map((a,i)=>`<li><small>${i===0?'Then':a===p?'Now':'Along the way'} · ${date(a)} · ${esc(a.moment||a.category)}</small><p>${esc(a.body)}</p></li>`).join('')}</ol>
      ${parent?'<p>Ask together — “What did you change between these tries?”</p>':''}</details>`;
  }
  function card(p){
    const ch=s.challenges.find(c=>c.id&&c.id===p.challengeId);
    return `<article class="card entry" data-entry="${p.id}"><div class="who"><span class="avatar">${esc(Array.from(p.author)[0])}</span><div><b>${esc(p.author)}</b>
      <small>${date(p)} · ${p.hidden?'Hidden by reviewer':shares[p.share]}</small></div><span class="badge ${p.category}">${esc(p.category)}</span></div>
      ${ch?`<small>Challenge · ${esc(ch.title)}</small>`:''}
      ${p.moment?`<div class="eyebrow">${esc(p.moment)}</div>`:''}<p class="post-text">${esc(p.body)}</p>
      ${p.ask?`<div class="cue">Feedback wanted · ${asks[p.ask]}</div>`:''}
      ${timeline(p)}
      ${p.mine&&!p.hidden&&prefs?.analysis==='Ask each time'?`<button data-tutor="Reflect" data-attempt="${p.id}">Reflect with AI</button>`:''}
      ${journey&&p.mine&&!p.hidden?`<button class="link story-link" data-story="${p.id}">${icon('My journey')} Make a story page</button>`:''}
      ${p.mine&&p.next?`<div class="note"><small>Only you · Next step</small><p>${esc(p.next)}</p></div>`:''}
      ${['class','parent'].filter(t=>p.share===t||p.share==='both').map(t=>thread(p,t)).join('')}
      ${p.mine?`${p.hidden?'':`<div class="tools">${follow(p)}${focus(p)}</div>
      <details><summary>${p.next?'Edit':'Plan'} next step</summary>${action('plan',{post:p.id},`<label>Only you · leave empty to clear<input name="next" value="${esc(p.next)}" maxlength="180"></label>`,'Save next step')}</details>`}
      <details><summary>Manage attempt</summary>${p.hidden?'':action('share',{post:p.id},audience(p.share)+'<small>Removing an audience clears its replies. Restricted review notes can remain for seven days.</small>','Update sharing')}
      ${action('delete',{post:p.id},'<label>Type DELETE to remove this attempt and replies<input required pattern="DELETE"></label>','Delete attempt')}</details>`:report(p.id)}
    </article>`;
  }
  function challenges(){
    return `${teacher?`<details class="card"><summary>Create a challenge</summary>${action('challenge',{},'<label>Title<input name="title" maxlength="70" required></label>'+category+'<label>Optional activity<textarea name="body" maxlength="300" required></textarea></label>','Publish challenge')}</details>`:''}
    ${s.challenges.map(c=>{
      const attempts=all.filter(p=>p.challengeId===c.id);
      return `<article class="card task"><small>${esc(c.category)} · ${esc(c.by)}</small><h3>${esc(c.title)}</h3><p>${esc(c.body)}</p>
      ${student?`<button data-challenge="${c.id}" class="link">Try privately ${icon('arrow')}</button>`:''}
      ${attempts.length?`<details><summary>Visible attempts</summary>${attempts.map(p=>`<p><b>${esc(p.author)}</b> · ${esc(p.body)}</p>`).join('')}</details>`:''}</article>`;
    }).join('')||'<p class="muted">No challenges yet. New activities will appear here.</p>'}`;
  }
  const lab=`<article class="card lab"><div class="eyebrow">Strategy lab</div><h2>Try another way</h2>
    <label>Choose a field<select id="ideaTopic">${topics.map(t=>`<option ${topic===t?'selected':''}>${t}</option>`).join('')}</select></label>
    <p id="idea" aria-live="polite">${ideas[topic][idea]}</p>
    <button class="link" id="another">Another idea ↻</button>
    <button id="practice" class="primary">Start a session</button></article>`;
  const journey=page==='My journey',plans=page==='Plans';
  if(student){
    return wrap(studentDesk({s,page,filter,esc,action,composer,card,challenges,all,mine,planned,focus,follow,date,ancestry,chip,chips,go,lab,familyPage,moderation,shares,audience}));
  }
  if(prefs)return wrap(supportRoom({s,page,teacher,parent,all,requests,needs,ancestry,filter,card,chips,go,moderation,challenges,familyPage,chip,esc,mine,lab}));
  if(page==='Family')return wrap(heading('Your family','One connection. You choose what to share.')+familyPage());
  if(page==='Safety')return wrap(heading('Help & safety','Report a post or reply from its card. A reviewer sees the reported text and reason. Appeals need a different reviewer. No automatic alerts go to family.')+moderation());
  if(page==='Challenges')return wrap(heading('Challenges','Pick an optional experiment. Responses start private.')+'<div class="layout"><div>'+challenges()+'</div>'+lab+'</div>');
  if(page==='Focus'){
    const target=mine.find(p=>p.id===focusPost);
    return wrap(heading('Focus studio','Only in this tab. No tracking or effort scores.')+`<div class="layout"><article class="card timer">
      ${target?`<p>${esc(target.next||target.body)}</p>`:practice?`<p>${esc(practice)}</p>`:''}
      <div class="chips">${[5,15,25,45].map(n=>chip('minutes',n,n===minutes,n+' min')).join('')}</div>
      <h2 id="clock" role="timer"></h2><div class="row"><button class="primary" id="toggleTimer">Start</button><button id="resetTimer">Reset</button></div>
      ${student?`<label>What changed?<textarea id="reflection" maxlength="1000" placeholder="One thing I found out…">${esc(returnNote)}</textarea></label><button class="link" id="reflect">Turn into a private draft ${icon('arrow')}</button>`:''}</article>${lab}</div>`);
  }
  let posts=plans?planned:journey?all.filter(p=>p.mine):all;
  if(teacher&&lens==='Requests')posts=posts.filter(needs);
  if(teacher&&lens==='Replied')posts=posts.filter(p=>p.comments.class.some(c=>c.mine));
  if(parent&&lens==='Changes')posts=posts.filter(p=>ancestry(p).length);
  posts=posts.filter(p=>filter==='All'||p.category===filter);
  if(journey)posts=posts.filter(p=>!posts.some(n=>n.previousId===p.id&&!n.hidden));
  const banner=`<section class="banner"><div><div class="eyebrow">${teacher?'Feedback desk':parent?'Family journal':'Your field notes'}</div>
    <h1>${plans?'Next steps':journey?'My journey':teacher?'Where can you help?':parent?'Notice the change.':'Hi, '+esc(s.displayName.split(' ')[0])+'.'}</h1>
    <p>${plans?'Your private experiments, ready when you are.':journey?'Open a thread to look back at what changed.':student?'What did you try today?':teacher?'Find a request and leave one useful thought.':'Start a conversation about what they tried.'}</p>
    </div><img src="/garden.svg" alt=""></section>`;
  const sidebar=parent?familyPage():`${student&&planned.length?`<article class="card note"><div class="eyebrow">Up next · Private</div><p>${esc(planned[0].next)}</p>${focus(planned[0])}${go('Plans','All next steps')}</article>`:''}
    ${teacher?`<article class="card note"><h2>Looking for feedback</h2><p>${requests.length?'Start with a request you haven’t answered yet.':'You’re caught up on requests.'}</p>${requests.length?'<button class="link" data-lens="Requests">View requests →</button>':''}</article>`:lab}
    <h2>Challenges</h2>${challenges()}`;
  const empty=plans?'Use “Plan next step” on any attempt. Only you can see it.':parent?'Attempts shared with you will appear here.':student?'Start with one sentence about something you tried.':"Shared attempts will appear here.";
  return wrap(banner+`<div class="layout"><div>${student?composer():''}
    <h2>${journey?'Learning threads':plans?'Your plans':parent?'Shared with me':'Learning feed'}</h2>
    ${teacher||parent?chips(teacher?['Everyone','Requests','Replied']:['Everything','Changes'],'lens',lens||(teacher?'Everyone':'Everything')):''}
    ${chips(['All',...topics],'filter',filter)}
    ${posts.map(card).join('')||`<article class="card vacant"><h3>${filter!=='All'||lens?'Nothing matches yet':'Room to grow'}</h3><p>${empty}</p></article>`}</div><aside>${sidebar}</aside></div>`);
}
// Interactive student workspace
let prefs=null;
export function profile(p,reset){
 prefs=p;
 if(reset)minutes=Number(p.duration);
}
export function importSuggestion(tool,text){
 if(tool==='Make a game'){desk.game='';return 'Challenges'}
 const tasks=text.split(/\r?\n/).map(t=>t.trim()).filter(Boolean).slice(0,6)
   .map(t=>({id:crypto.randomUUID(),text:t.slice(0,180),category:'Studies'}));
 desk.tasks.unshift(...tasks);
 return 'Plans';
}
const tutorButton=tool=>prefs?.show==='Show'?`<button class="tutor" data-tutor="${tool}">✦ ${tool} · AI</button>`:'';
function home(ctx,posts){
 const {s,esc,filter,go,card,composer,chips,challenges,lab,planned}=ctx;
 const now=new Date(),hour=now.getHours(),widgets=prefs.widgets.split('|');
 const reminder=prefs.reminder===(hour<12?'Morning':hour<17?'Afternoon':'Evening');
 const rest=prefs.rest.includes(now.toLocaleDateString('en-US',{weekday:'short'}));
 const goal=prefs.customize==='Yes'&&prefs.goals.split('|')[0];
 const target=goal||'What are you curious about today?';
 const suggestions=['Start with a question you can answer in one sentence.','Try explaining one idea without looking at your notes.','Pick a small detail to change from last time.'];
 const index=prefs.suggestions==='Daily'?now.getDate():visit;
 const hint=rest?'Rest day · Come back when you feel ready.':reminder?`A little space for your ${prefs.duration}-minute session.`:prefs.suggestions==='On request'?'':suggestions[index%suggestions.length];
 const ready=tasksFor(s).filter(t=>desk.lanes[t.id]!==2).sort((a,b)=>(desk.lanes[b.id]||0)-(desk.lanes[a.id]||0));
 const first=ready[0];
 const blocks={
   Activities:`<div class="splithead"><h2>Play &amp; practise</h2>${go('Challenges','All challenges')}</div>${tiles()}
     <button class="discover-banner" data-page="Discover">${icon('Discover')}<span><strong>Discover</strong> Launch a flight, build a recall deck or remix two subjects.</span>${icon('arrow')}</button>`,
   'Daily prompt':dailyCard(),
   'My plans':`<div class="card note"><small>My plans · Private</small><h2>${first?'Also on my board':'Plan a small win'}</h2>
    ${ready.slice(1,4).map(t=>`<p>${esc(t.text.slice(0,90))}</p>`).join('')||'<p>Break a goal into small steps, then choose one for today.</p>'}
    ${go('Plans','Open my board')}</div>`,
   'Learning feed':`<h2>Learning feed</h2>${composer()}${chips(['All',...topics],'filter',filter)}
     ${searchBox('Search attempts or authors')}
     ${posts.map(card).join('')||'<div class="starter"><h3>No attempts here yet</h3><button class="link" data-new="yes">Write privately →</button></div>'}`,
   Challenges:s.challenges.length?challenges():`<div class="card"><h2>Challenges</h2><p>No community challenges yet. Try a memory game with your own notes.</p>${go('Challenges','Playground')}</div>`,
   'Strategy lab':lab
 };
 return `<div class="welcome-grid"><section class="launch"><div><div class="eyebrow">${now.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'})}</div>
 <h1>Hey, ${esc(s.displayName.split(' ')[0])}!</h1><p>${esc(target)}</p>${hint?`<p>${hint}</p>`:''}
 <div class="row">${localButton('surprise','Surprise me ↗','sun')}<button data-new="yes">${icon('plus')} New attempt</button>${tutorButton('Tutor')}</div></div>${art('mascot')}</section>
 ${todayCard(first,ctx.mine,go)}</div>
 ${quickRoutes()}
 ${widgets.includes('Learning feed')?'':composer()}
 <div class="home-panels">${widgets.map(w=>`<section class="${['Activities','Learning feed'].includes(w)?'wide':''}">${blocks[w]}</section>`).join('')}</div>`;
}
const visit=Math.floor(Math.random()*3);

function freshRoom(){
 return {quiet:false,rest:3,custom:20,prep:['','',''],conversation:0,prompt:0,request:''};
}
function startTask(t){
 return `<button class="start-task" ${t.source?'data-focus':'data-taskfocus'}="${t.id}">${icon('Focus')} Focus on this</button>`;
}
function todayCard(t,mine,go){
 const p=mine[0];
 const step=t&&(desk['steps'+t.id]||[]).find(x=>!x.done);
 return `<aside class="today-card"><div class="eyebrow">${t?'Up next':p?'Last journal entry':'Start here'} · Private</div>
 <h2>${escText((step?.text||t?.text||p?.body||'What would you like to try?').slice(0,100))}</h2>
 ${step?`<p>From ${escText(t.text.slice(0,65))}</p>`:''}
 <div class="row">${t?startTask(t):p?`<button data-follow="${p.id}">Add a follow-up →</button>`:go('Plans','Plan a small step')}</div></aside>`;
}
function quickRoutes(){
 return `<div class="route-strip">${[
 ['Focus','Get in the zone',minutes+' min session'],
 ['My journey','Look back','Compare attempts'],
 ['Discover','Try something new','Three hands-on tools']
 ].map(([page,name,sub])=>`<button data-page="${page}">${icon(page)}<span>${name}<small>${sub}</small></span>${icon('arrow')}</button>`).join('')}</div>`;
}
function scenery(){
 const ocean=desk.theme==='Ocean',forest=desk.theme==='Forest';
 const ridge=ocean?'M0 171Q50 141 100 171T200 171T300 171T400 171T500 171T600 171V240H0Z':'M0 191L60 130L95 153L180 92L290 174L400 117L480 162L545 119L600 169V240H0Z';
 return `<svg class="horizon" viewBox="0 0 600 240" preserveAspectRatio="none" aria-hidden="true">
 <g id="sunrise"><circle cx="60" cy="157" r="55" fill="#ffce8022"/><circle cx="60" cy="157" r="30" fill="#ffdf96"/></g>
 <path d="${ridge}" fill="currentColor" opacity=".8"/>
 <path fill="var(--deep)" d="M0 164Q140 227 320 182T600 169V240H0Z"/>
 ${forest?Array.from({length:18},(_,i)=>`<path fill="var(--deep)" d="M${i*36-28} 202l32 -${48+i%4*11} 32 ${48+i%4*11}z"/>`).join(''):''}
 ${ocean?'<path fill="none" stroke="#70d2db" stroke-width="3" d="M22 195q30-12 60 0t60 0m320 18q27-12 54 0t54 0"/>':''}</svg>`;
}
function focusStudio({mine,chip,lab},teacher){
 const r=desk.room,t=mine.find(p=>p.id===focusPost);
 const heading=t?.next||t?.body||practice||(teacher?'Make space to prepare.':'One thing at a time.');
 const steps=desk['steps'+desk.focusId]||[];
 const prompts=teacher?['Opening question','Main activity','Exit question']:['What clicked?','What got in the way?','Next time, I’ll…'];
 return `<section class="retreat immersive ${desk.theme} ${r.quiet?'quiet':''}">
 <div class="sky"><div class="zen-bar"><span>${teacher?'Prep room':'Focus'} · This tab only</span>
 <button data-quiet aria-pressed="${r.quiet}">${r.quiet?'Show tools':'Quiet view'}</button></div>
 <h1>${escText(r.quiet&&desk.goal?desk.goal:heading)}</h1>
 <div class="room-switch scenes">${['Dusk','Ocean','Forest'].map(t=>chip('theme',t,t===desk.theme,t)).join('')}</div>
 <div class="vista">${scenery()}<div class="orbit"><svg viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="102" fill="#0b153652" stroke="#ffffff45" stroke-width="3"/><circle cx="110" cy="110" r="102" fill="none" stroke="#ffdf8b" stroke-width="6" stroke-linecap="round" pathLength="100" stroke-dasharray="100" id="orbit-progress" transform="rotate(-90 110 110)"/></svg><h2 id="clock" role="timer"></h2></div></div>
 <div id="phase" role="status"></div>
 <div class="row run-controls"><button id="toggleTimer" class="sun">Start</button><button id="resetTimer">Reset</button></div>
 <div class="room-switch lengths">${[5,15,25,45].map(n=>chip('minutes',n,n===minutes,n+' min')).join('')}</div>
 <div class="break-row"><button id="takeBreak">Take a break</button><select aria-label="Break length" id="restLength">${[1,3,5,10].map(n=>`<option value="${n}" ${r.rest===n?'selected':''}>${n} min</option>`).join('')}</select></div>
 <details class="custom-length"><summary>Custom duration</summary><label>Minutes · 1 to 90<input id="customLength" type="number" min="1" max="90" step="1" required value="${r.custom}"></label><button data-length>Set and reset timer</button></details></div>
 <div class="pad"><h2>${teacher?'Lesson outline':'Field notes'}</h2>
 <small>Private in this tab. Switching lengths resets the timer. Breaks pause it.</small>
 <label>${teacher?'Lesson topic':'One intention'}<input id="goal" maxlength="150" placeholder="${teacher?'What will you explore?':'What needs your attention?'}" value="${escText(desk.goal)}"></label>
 ${teacher?prompts.map((v,i)=>`<label>${v}<textarea data-prep="${i}" maxlength="85">${escText(r.prep[i])}</textarea></label>`).join('')+'<button data-outline>Review as a challenge →</button>':
 `${steps.length?`<div class="steps focus-steps"><b>My checklist</b>${steps.map((v,i)=>`<label><input type="checkbox" data-check="${desk.focusId}" value="${i}" ${v.done?'checked':''}>${escText(v.text)}</label>`).join('')}</div>`:''}<form data-local="park"><label>Clear your mind<input name="title" maxlength="120" required placeholder="Park a distracting thought"></label><button>+ Set aside</button></form>
 ${desk.parking.map((v,i)=>`<div class="parked"><p>${escText(v)}</p><div class="row"><button data-promote="${i}">Move to Next steps</button><button data-park="${i}" aria-label="Clear ${escText(v)}">×</button></div></div>`).join('')}
 <label>Reflection<textarea maxlength="1000" id="reflection" placeholder="What changed?">${escText(returnNote)}</textarea></label>
 <div class="row">${prompts.map(q=>`<button data-reflect-prompt="${q}">${q}</button>`).join('')}</div><button id="reflect" class="solid">Turn into a private draft →</button>`}
 <small>No activity tracking. Leaving the page keeps the timer running in this tab.</small></div></section>
 ${teacher?'':`<details class="bonus"><summary>Stuck? Try a different strategy</summary>${lab}</details>`}`;
}
// Support rooms
const challengeSeeds=[
 ['Studies','Find the missing step','Explain a tricky idea in three steps. Leave one out and ask someone to spot it. What made that step important?'],
 ['Sports','Change one variable','Try a familiar movement twice. Slow down the second time. Describe one difference without comparing scores.'],
 ['Arts','One colour, two moods','Create two small sketches in the same colour. Change only the lines to show a different mood.'],
 ['Projects','Prototype for a friend','Build a paper model of an everyday fix. What feedback would you ask for before the next version?']
];
const talks=[
 ['Listen','Which part would you like me to hear about first?','Tell me more about that moment.','What kind of support would feel useful?'],
 ['Celebrate','What are you glad you tried?','What feels different this time?','How would you like to celebrate that?'],
 ['Unstick','Where did things get tricky?','Would you like ideas or just someone to listen?','What is one small thing we could try together?']
];
function conversation(){
 const r=desk.room;
 return `<aside class="talk-deck"><div class="eyebrow">Conversation cards · Offline</div>
 <h2>Take a moment together</h2><div class="row">${talks.map(([name],i)=>`<button data-talk="${i}" aria-pressed="${i===r.conversation}">${name}</button>`).join('')}</div>
 <blockquote aria-live="polite">${talks[r.conversation][r.prompt+1]}</blockquote><button data-draw>Next question · ${r.prompt+1}/3 ↻</button>
 <small>For talking together. Nothing is sent.</small></aside>`;
}
function seedButtons(){
 return `<div class="seed-kit"><div class="eyebrow">Challenge starters</div><h2>Borrow a starting point</h2>
 <p>Choose one to edit before publishing to the community.</p>${challengeSeeds.map(([cat,title],i)=>`<button data-seed="${i}"><small>${cat}</small>${title} ↗</button>`).join('')}</div>`;
}
function supportRoom(ctx){
 const {teacher,s,page,requests,needs,all,ancestry,filter,card,chips,go,moderation,challenges,familyPage}=ctx;
 if(page==='Focus')return focusStudio(ctx,true);
 if(page==='Safety')return `<section class="privacy">${titleBar('Private review','Help &amp; safety','Use Report on an attempt or comment. A reviewer sees the reported text and reason. Appeals require another reviewer. No automatic alerts to family.')}${moderation()}</section>`;
 if(page==='Family')return `<div class="family-room">${titleBar('Family connection','Your shared space','Only attempts shared with family appear here. Disconnecting removes family replies.')}<div class="family-cols">${familyPage()}${conversation()}</div></div>`;
 if(page==='Challenges')return `<div class="workbench">${titleBar('Teacher workshop','Challenge studio','Invite learners to experiment. Only visible responses appear here.')}${tutorButton('Challenge ideas')}<div class="layout"><div>${challenges()}</div>${seedButtons()}</div></div>`;
 const pending=p=>!p.hidden&&(teacher?needs(p):!p.comments.parent.some(c=>c.mine));
 const waiting=all.filter(pending);
 const groups=teacher?['Everyone','Requests','Replied']:['Everything','Changes','Unanswered'];
 const chosen=lens||groups[0];
 const visible=all.filter(p=>filter==='All'||filter===p.category).filter(p=>{
   if(chosen==='Requests'||chosen==='Unanswered')return pending(p)&&(!desk.room.request||p.ask===desk.room.request);
   if(chosen==='Replied')return p.comments.class.some(c=>c.mine);
   if(chosen==='Changes')return ancestry(p).length;
   return true;
 });
 const feed=`<div class="support-feed"><h2>${teacher?'Community feedback':'Shared with me'}</h2>${chips(groups,'lens',chosen)}${chips(['All',...topics],'filter',filter)}
 ${searchBox(teacher?'Find an author or attempt':'Find a shared moment')}
 ${visible.map(card).join('')||`<article class="card vacant"><h3>${all.length?'Nothing matches this view':teacher?'Ready for the first attempt':'Waiting for a shared moment'}</h3><p>${all.length?'Change the field or view to see more.':teacher?'Students choose what to share with the community.':'Only work deliberately shared with family appears here.'}</p></article>`}</div>`;
 if(teacher)return `<div class="mentor-room"><section class="chalk"><div><div class="eyebrow">Teacher · Feedback desk</div><h1>Where can you help?</h1>
 <p>${waiting.length?waiting.length+' open feedback request'+(waiting.length===1?'':'s')+' you haven’t answered.':'No open requests for you right now.'}</p>
 <div class="row">${go('Focus','Prepare a lesson')}${tutorButton('Feedback draft')}</div></div>
 <div class="request-board">${Object.entries(asks).map(([key,label])=>`<button data-request="${key}" aria-pressed="${desk.room.request===key}"><b>${waiting.filter(p=>p.ask===key).length}</b>${label}</button>`).join('')}</div></section>
 <div class="layout">${feed}<aside>${seedButtons()}${challenges()}</aside></div></div>`;
 return `<div class="parent-room"><section class="hearth"><div><div class="eyebrow">Family · Shared moments</div>
 <h1>${s.linked?'A moment to notice.':'A space for two.'}</h1><p>${s.linked?'Listen first. Try asking what changed between attempts.':'Review a family request to get started. Sharing is always the learner’s choice.'}</p>
 <div class="row">${go('Family','Family connection')}${tutorButton('Encouragement')}</div></div>
 <svg viewBox="0 0 240 170" aria-hidden="true"><circle cx="121" cy="82" r="76" fill="#ffcd83"/><g transform="rotate(-9 120 80)"><rect x="30" y="40" width="177" height="111" rx="12" fill="#fff8dd"/><path fill="#df735a" d="M30 45l88 65 89-65v97q0 10-10 10H40q-10 0-10-10Z"/><path fill="#ac3c38" d="M119 92Q64 58 95 44q13-5 24 10 22-24 33-4Q161 66 119 92"/></g></svg></section>
 <div class="layout">${feed}<aside>${conversation()}${familyPage()}</aside></div></div>`;
}
// Room actions
function searchBox(text){
 return `<label class="local-search">${text}<input type="search" data-find-entry maxlength="80" placeholder="Type to filter this view" autocomplete="off"><small role="status"></small></label>`;
}
function wireRooms(space,{getState,show,reset}){
 const find=q=>space.querySelector(q);
 space.addEventListener('input',e=>{
   const n=e.target.dataset.prep;
   if(e.target.hasAttribute('data-find-entry')){
     const term=e.target.value.trim().toLowerCase();
     let count=0;
     for(const el of space.querySelectorAll('[data-entry]')){
       const text=Array.from(el.querySelectorAll('.who b,.post-text')).map(t=>t.textContent).join(' ');
       el.hidden=!text.toLowerCase().includes(term);
       if(!el.hidden)count++;
     }
     e.target.nextElementSibling.textContent=term?count+' matching attempts':'';
   }
   if(n!==undefined)desk.room.prep[Number(n)]=e.target.value;
 });
 space.addEventListener('change',e=>{
   if(e.target.id==='restLength')desk.room.rest=Number(e.target.value);
 });
 space.addEventListener('click',e=>{
   const b=e.target.closest('button');
   if(!b||!getState())return;
   const d=b.dataset,r=desk.room;
   if(d.page||d.lens)r.request='';
   if('quiet' in d){
     r.quiet=!r.quiet;show();find('[data-quiet]').focus();
   }
   if('length' in d){
     const el=find('#customLength');
     if(!el.reportValidity())return;
     minutes=r.custom=Number(el.value);reset();show();find('#toggleTimer').focus();
   }
   if(d.promote!==undefined){
     const [text]=desk.parking.splice(Number(d.promote),1);
     if(text)desk.tasks.unshift({id:crypto.randomUUID(),text,category:topic});
     show('Plans');
   }
   if(d.reflectPrompt){
     const el=find('#reflection');
     returnNote=el.value=(el.value+(el.value?'\n':'')+d.reflectPrompt+' ').slice(0,1000);
     el.focus();
   }
   if(d.theme&&getState().role==='teacher'){
     desk.theme=d.theme;show();find('[data-theme][aria-pressed=true]').focus();
   }
   if(d.talk!==undefined||'draw' in d){
     if('draw' in d)r.prompt=(r.prompt+1)%3;
     else{r.conversation=Number(d.talk);r.prompt=0}
     find('.talk-deck').outerHTML=conversation();
     find('draw' in d?'[data-draw]':'[data-talk][aria-pressed=true]').focus();
   }
   if(d.request){
     lens='Requests';r.request=d.request;show('Home');
     find('[data-request="'+d.request+'"]').focus();
   }
   if(d.seed!==undefined||'outline' in d){
     const form=find('[data-op=challenge]');
     if(form&&(form.elements.title.value||form.elements.body.value)&&!confirm('Replace your unpublished challenge draft?'))return;
     if('outline' in d)show('Challenges');
     const f=find('[data-op=challenge]');
     if(!f)return;
     const [category,title,body]='outline' in d?['Studies',desk.goal.slice(0,70),r.prep.filter(Boolean).join('\n')]:challengeSeeds[Number(d.seed)];
     f.closest('details').open=true;
     f.elements.category.value=category;f.elements.title.value=title;f.elements.body.value=body;
     f.elements.title.focus();f.scrollIntoView({block:'nearest'});
   }
 });
}

function wireDesk(space,{getState,show,reset,draft}){
 wireDiscover(space,getState,show,draft);
 const find=selector=>space.querySelector(selector);
 const redraw=()=>show();
 const compose=(category,context,content='')=>{
   topic=category;show('Home');draft(null,null,content);
   find('#context').textContent=context;
 };
 const move=(id,lane)=>{
   if(!tasksFor(getState()).some(t=>t.id===id))return;
   desk.lanes[id]=Number(lane);redraw();
   find('[data-move="'+id+'"]')?.focus();
 };
 space.addEventListener('submit',e=>{
   const form=e.target,key=form.dataset.local;
   if(!key||!getState())return;
   if(key==='deck'){
     const custom=form.elements.notes.value.trim().split(/\r?\n/).map(line=>line.split('=').map(t=>t.trim()));
     if(custom.length<2||custom.length>8||custom.some(pair=>pair.length!==2||pair.some(t=>!t||t.length>48))||
       new Set(custom.flat().map(t=>t.toLowerCase())).size!==custom.length*2){
       form.querySelector('[role=status]').textContent='Use 2–8 unique pairs. Each side needs 1–48 characters, separated by one =.';
       return;
     }
     desk.deck=custom;desk.custom=true;gameRound('memory');show('Challenges');return;
   }
   const value=form.elements.title.value.trim();
   if(!value){form.elements.title.focus();return}
   if(key==='task')desk.tasks.unshift({id:crypto.randomUUID(),text:value,category:form.elements.category.value});
   if(key==='step')(desk['steps'+form.dataset.id]??=[]).push({text:value,done:false});
   if(key==='park')desk.parking.push(value);
   redraw();
   if(key==='step')find('[data-task="'+form.dataset.id+'"] details').open=true;
   find(key==='step'?'[data-task="'+form.dataset.id+'"] [data-local=step] input':'[data-local="'+key+'"] input')?.focus();
 });
 space.addEventListener('change',e=>{
   const {dataset:d,id,value,checked}=e.target;
   if(d.move)move(d.move,value);
   if(d.check)desk['steps'+d.check][Number(value)].done=checked;
   if(id==='postSelect'||id==='compare'){
     if(id==='postSelect')desk.chosen=value;else desk.compare=value;
     redraw();find('#'+id)?.focus();
   }
 });
 space.addEventListener('input',e=>{if(e.target.id==='goal')desk.goal=e.target.value});
 space.addEventListener('dragstart',e=>{
   const task=e.target.closest('[data-task]');
   if(task)e.dataTransfer.setData('application/x-bloom',task.dataset.task);
 });
 space.addEventListener('dragover',e=>{if(e.target.closest('[data-lane]'))e.preventDefault()});
 space.addEventListener('drop',e=>{
   const lane=e.target.closest('[data-lane]');
   if(lane){e.preventDefault();move(e.dataTransfer.getData('application/x-bloom'),lane.dataset.lane)}
 });
 space.addEventListener('keydown',e=>{
   if(!e.target.hasAttribute('data-pixel'))return;
   const inc={ArrowLeft:-1,ArrowRight:1,ArrowDown:12,ArrowUp:-12}[e.key];
   if(!inc)return;
   e.preventDefault();
   const next=find('[data-pixel="'+(Number(e.target.dataset.pixel)+inc)+'"]');
   if(next){e.target.tabIndex=-1;next.tabIndex=0;next.focus()}
 });
 space.addEventListener('pointerdown',e=>{
   if(!e.target.hasAttribute('data-pixel'))return;
   const board=e.target.parentNode;board.setPointerCapture(e.pointerId);rememberArt();paint(space,e.target);
 });
 space.addEventListener('pointermove',e=>{
   if(!e.target.hasPointerCapture(e.pointerId)||!e.target.matches('.pixel-board'))return;
   const cell=document.elementFromPoint(e.clientX,e.clientY);
   if(cell?.hasAttribute('data-pixel'))paint(space,cell);
 });
 space.addEventListener('click',e=>{
   const el=e.target.closest('button');
   const s=getState();
   if(!el||s?.role!=='student')return;
   const d=el.dataset,k=d.do;
   if(d.page==='Challenges'&&find('.game')){desk.game='';redraw()}
   if(d.stop){desk.chosen=d.stop;desk.compare='';redraw();find('.notebook')?.scrollIntoView({block:'nearest'})}
   if(d.look){desk.look=d.look;redraw();find('[data-look][aria-pressed=true]')?.focus()}
   if(d.entryprompt!==undefined)compose('Studies',['A skill I’m practising','A question I can’t shake','Something I finally figured out'][Number(d.entryprompt)]);
   if(d.remove){desk.tasks=desk.tasks.filter(t=>t.id!==d.remove);delete desk['steps'+d.remove];delete desk.lanes[d.remove];redraw()}
   if(d.park!==undefined){desk.parking.splice(Number(d.park),1);redraw()}
   if(d.taskfocus||d.tasknote){
     const task=desk.tasks.find(t=>t.id===(d.taskfocus||d.tasknote));
     if(!task)return;
     if(d.tasknote)compose(task.category,task.text);
     else{focusPost='';desk.focusId=task.id;practice=task.text;topic=task.category;desk.goal='';show('Focus')}
   }
   if(d.theme){desk.theme=d.theme;redraw();find('[data-theme][aria-pressed=true]')?.focus()}
   if(k==='shuffle'){desk.prompt++;find('.daily').outerHTML=dailyCard();find('[data-do=shuffle]').focus()}
   if(k==='prompt')compose(prompts()[0],prompts()[2]);
   if(k==='question'){
     desk.question=(desk.question+1)%questions.length;
     const input=find('.postcard textarea');input.value=questions[desk.question];input.focus();
   }
   if(d.play||k==='surprise'){
     desk.custom=false;
     gameRound(d.play||missions[Math.floor(Math.random()*missions.length)][0]);show('Challenges');return;
   }
   if(k==='gameNote'){
     const m=missions.find(m=>m[0]===desk.game);
     compose(desk.game==='pixels'?'Arts':'Studies',m[1]+' · What strategy worked? What would you try next?');
     return;
   }
   if(k==='exit'){desk.game='';show('Challenges');return}
   if(k==='download'){download();return}
   if(d.pixel!==undefined){if(e.detail===0){rememberArt();paint(space,el)}return}
   if(find('.game')&&(k||d.flip!==undefined||d.pick!==undefined||d.opkey||d.color!==undefined)){
     const key=['do','flip','pick','opkey','color'].find(v=>d[v]!==undefined);
     gameInput(d);
     find('.game').outerHTML=activity();
     const next=find('[data-'+key+'="'+d[key]+'"]:not(:disabled)')||find('.play button:not(:disabled)');
     next?.focus({preventScroll:true});
   }
 });
}


const puzzles=[[2,3,4,10,'Multiply the two smallest numbers first.'],[3,5,7,32,'Make 35, then subtract.'],[2,6,8,28,'Make 14 first.'],[4,5,9,25,'Start by finding the difference of 9 and 4.'],[7,3,6,60,'Which pair adds up to ten?'],[4,8,3,15,'Try addition twice.']];
const words=[['ORBIT','The path of a planet around a star'],['RHYTHM','A repeating pattern of beats'],['PRISM','A solid that can split white light into colors'],['GRAVITY','The pull that keeps us on Earth'],['MOSAIC','A picture made of smaller tiles'],['HABITAT','The natural home of an organism'],['VECTOR','A quantity with magnitude and direction'],['METAPHOR','Calling one thing another for effect']];
const pairs=[
 [['Mass','Amount of matter'],['Force','Push or pull'],['Velocity','Speed with direction'],['Friction','Resists sliding'],['Energy','Capacity to do work'],['Inertia','Resists a change in motion']],
 [['Noun','Names a thing'],['Verb','Action or state'],['Adjective','Describes a noun'],['Pronoun','Replaces a noun'],['Conjunction','Joins clauses'],['Adverb','Can modify a verb']],
 [['Sum','Addition result'],['Product','Multiplication result'],['Quotient','Division result'],['Radius','Center to edge'],['Diameter','Twice the radius'],['Perimeter','Distance around']]
];
function shuffle(list){
 const copy=list.slice();
 for(let i=copy.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[copy[i],copy[j]]=[copy[j],copy[i]]}
 return copy;
}
function gameRound(id,next=false){
 desk.game=id;desk.note='';desk.hint=false;desk.solved=false;desk.picked=[];desk.steps=[];desk.operator='';
 if(next)desk.round++;
 if(id==='numbers')desk.order=shuffle(puzzles[desk.round%puzzles.length].slice(0,3));
 if(id==='words'){
   const word=words[desk.round%words.length][0];desk.order=shuffle([...word]);
   if(desk.order.join('')===word)desk.order.push(desk.order.shift());
 }
 if(id==='memory'){desk.cards=shuffle((desk.custom?desk.deck:pairs[desk.round%pairs.length]).flat().map((label,i)=>({label,pair:Math.floor(i/2)})));desk.flipped=[];desk.paired=[]}
}
const expression=()=>desk.picked.map((v,i)=>(desk.steps[i-1]||'')+desk.order[v]).join(' ');
function activity(){
 const {game,round,order,picked,steps,operator,paired,flipped}=desk;
 const [id,name,tag,desc]=missions.find(m=>m[0]===game);
 let play='';
 if(game==='numbers'||game==='words'){
   const math=game==='numbers',full=picked.length===order.length;
   const word=words[round%words.length],puzzle=puzzles[round%puzzles.length];
   play=`<div class="riddle">${math?'Make '+puzzle[3]+' · left to right':word[1]}</div>
    <div class="equation" aria-live="polite">${math?(expression()+' '+operator).trim()||'Pick a number':picked.map(i=>order[i]).join('')+' _'.repeat(order.length-picked.length)}</div>
    <div class="keypad">${order.map((v,i)=>`<button data-pick="${i}" ${picked.includes(i)||math&&picked.length&&!operator?'disabled':''}>${v}</button>`).join('')}</div>
    ${math?`<div class="keypad ops">${['+','−','×'].map(op=>`<button data-opkey="${op}" ${!picked.length||full?'disabled':''} aria-pressed="${operator===op}">${op}</button>`).join('')}</div>`:''}
    <div class="row">${localButton('undo','Undo')}${localButton('hint','Hint') }${localButton('again','Reset')}</div>
    ${desk.hint?`<p>${math?puzzle[4]:'Starts with '+word[0][0]+' and ends with '+word[0].at(-1)}</p>`:''}`;
 }else if(game==='memory'){
   play=`<p>Find a term and its meaning. Select another tile after a miss.</p><div class="memory-grid">${desk.cards.map(({label},i)=>{
    const matched=paired.includes(i),visible=matched||flipped.includes(i);
    return `<button data-flip="${i}" class="${matched?'matched':visible?'shown':''}" ${matched?'disabled':''} aria-label="Tile ${i+1} · ${visible?escText(label):'Face down'}">${visible?escText(label):i+1}</button>`;
   }).join('')}</div><small>${paired.length/2} of ${desk.cards.length/2} pairs · ${desk.custom?'My own deck':['Physics','Grammar','Math'][round%3]}</small>`;
 }else{
   play=`<p>${['Draw a tiny creature with a secret superpower.','Create your own sports team crest.','Make a scene using only three colors.'][round%3]}</p>
    <div class="pixel-board" role="group" aria-label="Pixel canvas. Arrow keys move, Space paints.">${desk.pixels.map((n,i)=>`<button data-pixel="${i}" class="paint${n}" tabindex="${i===0?0:-1}" aria-label="Pixel ${i+1}, ${colorName(n)}"></button>`).join('')}</div>
    <div class="palette">${ink.map((c,i)=>`<button data-color="${i}" class="paint${i}" aria-label="${colorName(i)}" aria-pressed="${desk.color===i}">${i===0?'×':''}</button>`).join('')}</div>
    <div class="row"><button data-do="mirror" aria-pressed="${desk.mirror}">Mirror ${desk.mirror?'on':'off'}</button>${localButton('undo','Undo')}${localButton('clear','Clear')}${localButton('download','Save PNG')}</div><small>Artwork stays in this tab. Your journal accepts text only.</small>`;
 }
 return `<section class="game ${id}"><div class="splithead">${localButton('exit','← All games')}<b>${tag}</b></div><h2>${name}</h2><div class="play">${play}</div>
 <div class="response" role="status">${desk.note}</div><div class="row">${localButton('round',game==='pixels'?'New prompt':'Next round','solid')}${localButton('gameNote','Reflect privately →')}</div></section>`;
}
function colorName(n){return ['Eraser','Navy','Purple','Orange','Yellow','Green','Blue','Pink'][n]}
function arcadeDesk({challenges}){
 const builder=`<details class="deck-builder"><summary>Build a matching game from your notes</summary>
   <form data-local="deck"><label>One pair per line · 2–8 pairs<textarea name="notes" rows="5" maxlength="800" required placeholder="Orbit = A path around a star&#10;Moon = A natural satellite">${desk.deck?escText(desk.deck.map(p=>p.join(' = ')).join('\n')):''}</textarea></label>
   <small>Use one = between a term and its meaning. Your deck stays in this tab.</small>
   <div role="status"></div><button class="solid">Shuffle my cards &amp; play</button></form></details>`;
 return `<div class="arcade">${desk.game?activity():`<div class="arcade-top"><div>${titleBar('Playground / 04 activities','Pick your game.','Try a round, switch strategies, play again.') }${localButton('surprise','Choose for me ↗','sun')}</div>${art('pixels')}</div>${tiles()}`}
 ${!desk.game||desk.game==='memory'?builder:''} <div class="teacher-wall"><h2>Community challenges</h2>${challenges()}</div></div>`;
}
function gameInput(d){
 const {game,picked,order,steps}=desk;
 if(d.flip!==undefined){
   const i=Number(d.flip);
   if(desk.flipped.length===2)desk.flipped=[];
   if(desk.flipped.includes(i)||desk.paired.includes(i))return;
   desk.flipped.push(i);desk.note='';
   if(desk.flipped.length===2){
     if(desk.cards[desk.flipped[0]].pair===desk.cards[i].pair){
       desk.paired.push(...desk.flipped);desk.flipped=[];
       desk.note=desk.paired.length===desk.cards.length?'All pairs found! Try the next topic.':'A match!';
     }else desk.note='Two different ideas. Try another pair.';
   }
 }
 if(d.opkey)desk.operator=d.opkey;
 if(d.pick!==undefined){
   picked.push(Number(d.pick));
   if(desk.operator){steps.push(desk.operator);desk.operator=''}
   if(picked.length===order.length){
     if(game==='numbers'){
       const value=picked.slice(1).reduce((acc,i,j)=>steps[j]==='+'?acc+order[i]:steps[j]==='×'?acc*order[i]:acc-order[i],order[picked[0]]);
       desk.note=value===puzzles[desk.round%puzzles.length][3]?`You made ${value}! Can you do it another way?`:`You made ${value}. Undo a move and try again.`;
     }else desk.note=picked.map(i=>order[i]).join('')===words[desk.round%words.length][0]?'You found the word!':'Try a different letter order.';
   }
 }
 if(d.do==='undo'){
   desk.note='';
   if(game==='pixels')desk.pixels=desk.history.pop()||desk.pixels;
   else if(desk.operator)desk.operator='';
   else {picked.pop();desk.operator=steps.pop()||''}
 }
 if(d.do==='hint')desk.hint=!desk.hint;
 if(d.do==='again'||d.do==='round')gameRound(game,d.do==='round');
 if(d.do==='mirror')desk.mirror=!desk.mirror;
 if(d.do==='clear'){rememberArt();desk.pixels.fill(0)}
 if(d.color!==undefined)desk.color=Number(d.color);
}
function rememberArt(){desk.history.push([...desk.pixels]);if(desk.history.length>40)desk.history.shift()}
function paint(space,cell){
 const i=Number(cell.dataset.pixel);
 for(const n of (desk.mirror?[i,i+11-2*(i%12)]:[i])){
   desk.pixels[n]=desk.color;
   const el=space.querySelector('[data-pixel="'+n+'"]');
   el.className='paint'+desk.color;el.setAttribute('aria-label',`Pixel ${n+1}, ${colorName(desk.color)}`);
 }
}
function download(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=600;
 const ctx=canvas.getContext('2d');
 desk.pixels.forEach((n,i)=>{ctx.fillStyle=ink[n];ctx.fillRect(i%12*50,Math.floor(i/12)*50,50,50)});
 const a=document.createElement('a');a.download='bloom-pixel-art.png';a.href=canvas.toDataURL();a.click();
}


function journeyDesk({mine,all,esc,filter,chips,ancestry,date,focus,card,follow,shares}){
 const entries=mine.filter(p=>filter==='All'||p.category===filter);
 const selected=entries.find(p=>p.id===desk.chosen)||entries[0];
 const path=selected?[...ancestry(selected),selected]:[];
 const earlier=mine.find(p=>p.id===desk.compare&&p!==selected)||path.at(-2)||mine.find(p=>p!==selected);
 const milestone=(p,tag)=>`<div class="sheet"><small>${tag} · ${date(p)}</small><h3>${esc(p.moment||p.category)}</h3><p>${esc(p.body)}</p><small>${shares[p.share]}</small></div>`;
 const map=`<div class="atlas"><div class="eyebrow">Personal atlas · Only you</div><h1>My journey</h1>
 <p>${selected?'Pick a stop to explore an attempt.':'Your first attempt will plant a marker here.'}</p>
 <svg viewBox="0 0 850 160" preserveAspectRatio="none" aria-hidden="true"><circle cx="699" cy="56" r="49" fill="#ffce78"/><path fill="#c4b7e7" d="M0 146L165 23l125 92 95-70 110 68 130-96 160 103 65-20v60H0z"/><path fill="#8975bd" d="M0 117Q200 59 401 120T850 80v80H0Z"/><path fill="#503e85" d="M0 110Q130 183 360 120T850 117v43H0Z"/><path d="M-10 130Q180 150 387 113T850 140" fill="none" stroke="#ffeacd" stroke-width="3" stroke-dasharray="7 8"/></svg>
 <div class="markers">${entries.slice(0,6).reverse().map((p,i)=>`<button class="pin pin${i}" data-stop="${p.id}" aria-label="Explore ${esc(p.body.slice(0,45))}" aria-pressed="${p===selected}">${i+1}</button>`).join('')}</div></div>`;
 return map+chips(['All',...topics],'filter',filter)+(selected?`<div class="journey-columns"><div class="logbook"><h2>Field notes</h2>${entries.map(p=>`<button data-stop="${p.id}" aria-pressed="${p===selected}"><small>${date(p)} · ${esc(p.category)}</small><span>${esc(p.body.slice(0,85))}</span></button>`).join('')}</div>
 <div class="notebook"><div class="splithead"><h2>See what changed</h2><button class="link" data-story="${selected.id}">${icon('My journey')} Make a story page</button></div>
 ${earlier?`<label>Compare with<select id="compare">${mine.filter(p=>p!==selected).map(p=>`<option value="${p.id}" ${p===earlier?'selected':''}>${esc(p.body.slice(0,75))}</option>`).join('')}</select></label>`:''}
 <div class="compare">${earlier?milestone(earlier,'Compare'):''}${milestone(selected,'Selected')}</div>
 ${selected.next?`<div class="bookmark">Next · ${esc(selected.next)}${focus(selected)}</div>`:''}
 <div class="row">${follow(selected)}${path.length>1?`<small>${path.length} linked attempts in this thread</small>`:''}</div>
 <details><summary>Feedback, sharing &amp; full thread</summary>${card(selected)}</details></div></div>`:
 `<div class="empty-journal"><h2>Pick a starting point</h2>${['A skill I’m practising','A question I can’t shake','Something I finally figured out'].map((v,i)=>`<button data-entryprompt="${i}">${v} ${icon('arrow')}</button>`).join('')}</div>`);
}
function tasksFor(s){
 return [...s.posts.filter(p=>p.mine&&p.next&&!p.hidden).map(p=>({id:p.id,text:p.next,category:p.category,source:p})),...desk.tasks];
}
function boardDesk({s,esc,focus,action,follow}){
 const tasks=tasksFor(s);
 const lanes=['Ideas','Today','Done'];
 return `<div class="workbench">${titleBar('Personal planner','Next steps','Pick something small enough to start. Move it when you’re ready.')}
 <form data-local="task" class="taskbar"><label>New task<input maxlength="160" name="title" placeholder="e.g. Practise two free throws" required></label>
 <label>Field<select name="category">${topics.map(t=>`<option>${t}</option>`).join('')}</select></label><button class="solid">+ Add task</button></form>
 <small>Quick tasks, checklists and column positions last in this tab. Plans from your journal stay with their attempts.</small>
 <div class="board">${lanes.map((name,i)=>{
   const pile=tasks.filter(t=>(desk.lanes[t.id]||0)===i);
   return `<section data-lane="${i}"><h2>${name} <small>${pile.length}</small></h2>
   ${pile.map(t=>`<article draggable="true" data-task="${t.id}"><small>${esc(t.category)} · ${t.source?'Journal':'This tab'}</small><h3>${esc(t.text)}</h3>
    <div class="steps">${(desk['steps'+t.id]||[]).map((v,n)=>`<label><input type="checkbox" data-check="${t.id}" value="${n}" ${v.done?'checked':''}>${esc(v.text)}</label>`).join('')}</div>
    <details><summary>Break it down</summary><form data-local="step" data-id="${t.id}"><label>One small step<input name="title" required maxlength="80"></label><button>Add step</button></form></details>
    ${t.source?focus(t.source):`<button data-taskfocus="${t.id}" class="link">${icon('Focus')} Focus on this</button>`}
    <label>Move to<select data-move="${t.id}">${lanes.map((l,n)=>`<option value="${n}" ${n===i?'selected':''}>${l}</option>`).join('')}</select></label>
    ${i===2?(t.source?follow(t.source):`<button data-tasknote="${t.id}">Reflect in journal</button>`):''}
    ${t.source?`<details><summary>Edit plan</summary>${action('plan',{post:t.id},`<label>Private · clear to remove<input maxlength="180" name="next" value="${esc(t.text)}"></label>`,'Save plan')}</details>`:`<button data-remove="${t.id}">Remove</button>`}
    </article>`).join('')||`<div class="drop-note">${['Add a task above or save a next step in your journal.','Move one idea here to focus on today.','Drop a finished task here.'][i]}</div>`}</section>`;
 }).join('')}</div></div>`;
}
function focusDesk({mine,esc,chip,lab}){
 const target=mine.find(p=>p.id===focusPost);
 return `<section class="retreat ${desk.theme}"><div class="sky"><div class="eyebrow">Focus room · private</div><h1>${esc(target?.next||target?.body||practice||'One thing at a time.')}</h1>
 <div class="room-switch">${['Dusk','Ocean','Forest'].map(t=>chip('theme',t,t===desk.theme,t)).join('')}</div>
 <div class="orbit"><svg viewBox="0 0 220 220" aria-hidden="true"><circle cx="110" cy="110" r="102" fill="none" stroke="#ffffff36" stroke-width="4"/><circle cx="110" cy="110" r="102" fill="none" stroke="#ffdf8b" stroke-width="6" stroke-linecap="round" pathLength="100" stroke-dasharray="100" id="orbit-progress" transform="rotate(-90 110 110)"/></svg><h2 id="clock" role="timer"></h2></div>
 <div class="room-switch">${[5,15,25,45].map(n=>chip('minutes',n,n===minutes,n+' min')).join('')}</div>
 <div class="row"><button id="toggleTimer" class="sun">Start</button><button id="resetTimer">Reset</button></div></div>
 <div class="pad"><label>One intention<input id="goal" maxlength="150" placeholder="What needs your attention?" value="${esc(desk.goal)}"></label>
 <form data-local="park"><label>For later<input name="title" maxlength="120" required placeholder="Park a distracting thought"></label><button>+ Set aside</button></form>
 ${desk.parking.map((v,i)=>`<button data-park="${i}" aria-label="Clear ${esc(v)}">${esc(v)} ×</button>`).join('')}
 <label>What changed?<textarea maxlength="1000" id="reflection" placeholder="One thing I discovered…">${esc(returnNote)}</textarea></label>
 <button id="reflect" class="solid">Turn into a private draft →</button><small>Only in this tab until you save a draft. No activity tracking.</small></div></section>
 <details class="bonus"><summary>Stuck? Try a different strategy</summary>${lab}</details>`;
}


function freshDesk(){
 return {room:freshRoom(),discovery:newDiscovery(),game:'',tasks:[],lanes:{},prompt:0,chosen:'',theme:'Dusk',goal:'',parking:[],compare:'',focusId:'',
    a:0,b:0,answer:'',note:'',hint:false,solved:false,order:[],cards:[],flipped:[],paired:[],pixels:Array(144).fill(0),
    color:1,mirror:false,history:[],operator:'',picked:[],steps:[],round:0,deck:0,turn:0,look:'private',preview:'',question:0};
}
let desk=freshDesk();

// Discover stores experiments only in this tab. It never contacts a provider.
function newDiscovery(){
 return {room:'Flight lab',speed:18,angle:35,target:38,guess:'',shots:[],observation:'',
  notes:'',deck:[],queue:[],response:'',revealed:false,feedback:'',hint:false,
  reels:[0,0,0],locked:[false,false,false],project:'',message:''};
}
const discoverRooms=['Flight lab','Recall deck','Idea mixer'];
function discover(mine){
 const d=desk.discovery;
 return `<section class="discover">
 <div class="eyebrow">Discover · Private in this tab</div>
 <h1>What if…?</h1>
 <div class="instruments">${discoverRooms.map((label,i)=>`<button data-room="${i}" aria-pressed="${d.room===label}"><span>0${i+1}</span>${label}</button>`).join('')}</div>
 <div class="instrument" data-instrument="${discoverRooms.indexOf(d.room)}">
 ${d.room==='Flight lab'?flightRoom(d):d.room==='Recall deck'?recallRoom(d,mine):mixerRoom(d)}
 <p id="discover-status" role="status">${escText(d.message)}</p></div>
 <div class="discover-foot"><small>Refresh or sign out to clear these experiments. Only a journal attempt you save stays in this workspace.</small><button data-exp="clear">Reset this tool</button></div></section>`;
}
export function trajectory(speed,angle){
 const rad=angle*Math.PI/180,vy=speed*Math.sin(rad),time=2*vy/9.81;
 return {speed,angle,time,range:speed*Math.cos(rad)*time,peak:vy*vy/19.62};
}
const flightPath=s=>`M34 360 q${s.range*5} ${-20*s.peak} ${s.range*10} 0`;
function flightRoom(d){
 const last=d.shots.at(-1),previous=d.shots.at(-2);
 const delta=previous?last.range-previous.range:0;
 const change=previous?`${Math.abs(delta).toFixed(1)} m ${Math.abs(delta)<.05?'difference':delta>0?'farther':'shorter'} than your previous launch.`:'';
 const slider=(key,label,min,max,unit)=>`<label>${label} <output id="read-${key}">${d[key]}${unit}</output>
 <input type="range" min="${min}" max="${max}" data-exfield="${key}" value="${d[key]}"></label>`;
 return `<div class="flight-head"><div><h2>Flight lab</h2><p>Land within 2 m of the flag. Predict the landing before launch.</p></div><button data-exp="target">Move flag ↻</button></div>
 <p class="target-readout">Target · ${d.target} metres</p>
 <div class="flight-grid"><div>
 <svg viewBox="0 0 760 416" class="flight-field" role="img" aria-label="Target ${d.target} metres. ${last?'Latest landing '+last.range.toFixed(1)+' metres.':''}">
 <rect width="760" height="416" fill="#172147"/>
 <g stroke="#364575" fill="none">${Array.from({length:8},(_,i)=>`<path d="M${34+100*i} 15V360"/>`).join('')}${[60,160,260].map(y=>`<path d="M0 ${y}H760"/>`).join('')}</g>
 <circle cx="672" cy="70" r="36" fill="#ffdaa4"/><path d="M0 340L118 268L164 306L294 240L439 334L572 265L760 340V360H0Z" fill="#324376"/>
 <rect y="360" width="760" height="56" fill="#101936"/>
 <g fill="#d4e8ff" font-size="24" text-anchor="middle">${Array.from({length:8},(_,i)=>`<text x="${34+100*i}" y="397">${i*10}</text>`).join('')}</g>
 <g transform="translate(${34+10*d.target} 360)"><rect x="-20" y="-10" width="40" height="12" rx="5" fill="#82f1c3"/><path stroke="white" stroke-width="4" d="M0 0V-88"/><path d="M0-88h48l-11 15 11 16H0" fill="#ff8661"/>
 <text text-anchor="middle" y="-100" fill="#a4ffdd" font-size="29" font-weight="700">${d.target} m</text></g>
 ${previous?`<path d="${flightPath(previous)}" fill="none" stroke="#dddafa" stroke-dasharray="9 9" stroke-width="4"/>`:''}
 ${last?`<path id="flight-arc" d="${flightPath(last)}" fill="none" stroke="#ffcc69" stroke-width="5"/><circle id="probe" fill="#fff6dc" r="10" cx="${34+10*last.range}" cy="360"/>`:''}
 <path id="barrel" stroke="#af9cff" stroke-width="19" stroke-linecap="round" d="M34 360h${d.speed*2}" transform="rotate(-${d.angle} 34 360)"/><circle cx="34" cy="360" r="17" fill="#ece9ff"/></svg>
 <small>Distance in metres · Solid line shows latest flight, dashed shows previous. Level ground, no air drag, gravity 9.81 m/s².</small>
 </div><div class="controls">${slider('angle','Angle',10,80,'°')}${slider('speed','Launch speed',10,26,' m/s')}
 <label>My prediction in metres<input type="number" min="0" max="100" step="any" required data-exfield="guess" value="${escText(d.guess)}" placeholder="0–100"></label>
 <button class="hot" data-exp="launch">Launch ↗</button></div></div>
 ${last?`<div class="lab-result" tabindex="-1"><div class="eyebrow">Last target · ${last.target} m · ${Math.abs(last.range-last.target)<=2?'On target':last.range>last.target?'Beyond the flag':'Short of the flag'}</div>
 <h3>${last.range.toFixed(1)} m · ${last.time.toFixed(2)} seconds airborne</h3>
 <p>${change} Your prediction was ${Math.abs(last.range-last.guess).toFixed(1)} m away.</p>
 <p>${previous&&previous.speed===last.speed&&previous.angle+last.angle===90&&previous.angle!==last.angle?'Complementary angles give the same range at equal speed. Compare their heights.':'Try keeping speed fixed and swapping 30° for 60°. What changes?'}</p>
 <table><caption>Last six launches · newest first</caption><thead><tr><th>Angle</th><th>Speed</th><th>Peak</th><th>Range</th></tr></thead><tbody>${d.shots.slice().reverse().map(s=>`<tr><td>${s.angle}°</td><td>${s.speed} m/s</td><td>${s.peak.toFixed(1)} m</td><td>${s.range.toFixed(1)} m</td></tr>`).join('')}</tbody></table>
 <label>What surprised you?<textarea maxlength="480" data-exfield="observation">${escText(d.observation)}</textarea></label><button data-exp="flight-note">Draft a private experiment note</button></div>`:''}`;
}
// Recall workspace
export function makeCloze(text,start,end){
 const answer=text.slice(start,end).trim();
 if(!answer||answer.length>100||answer===text.trim())return null;
 const offset=start+text.slice(start,end).indexOf(answer);
 return {cue:text.slice(0,offset)+' ［…］ '+text.slice(offset+answer.length),answer};
}
export function checkRecall(input,answer){
 const normalize=t=>t.normalize('NFC').trim().replace(/\s+/gu,' ').toLowerCase();
 return normalize(input)===normalize(answer);
}
function recallRoom(d,mine){
 const card=d.queue[0];
 if(card)return `<div class="cue-card"><small>Recall deck · ${d.queue.length} left in this round</small>
 <h2>${escText(card.cue)}</h2>
 <label>Fill in the gap<input maxlength="100" data-exfield="response" autocomplete="off" value="${escText(d.response)}" ${d.revealed?'readonly':''}></label>
 ${d.revealed?`<div class="answer-box"><b>${checkRecall(d.response,card.answer)?'Text match':'Compare your wording'}</b><p>${escText(card.answer)}</p></div>
 <div class="row"><button data-exp="repeat">Try again later</button><button class="hot" data-exp="known">I understand it</button></div>`:
 `<div class="row"><button data-exp="hint">${d.hint?'Hide hint':'Give me a hint'}</button><button class="hot" data-exp="reveal">Reveal answer</button></div>
 ${d.hint?`<p>Starts with “${escText(Array.from(card.answer)[0])}” · ${card.answer.split(/\s+/).length} word(s)</p>`:''}`}
 </div><button data-exp="stop">Back to deck</button>`;
 return `<h2>Recall deck</h2><p>Type a fact or copy one of your attempts. Highlight a word or phrase to hide, then make a card. For keyboard selection use Shift with the arrow keys.</p>
 <div class="deck-edit"><div>
 ${mine.length?`<label>Copy my own text<select id="recall-source"><option value="">Choose an attempt</option>${mine.map(p=>`<option value="${escText(p.id)}">${escText(p.body.slice(0,60))}</option>`).join('')}</select></label>`:''}
 <label>Source note<textarea data-exfield="notes" rows="5" maxlength="1000" placeholder="A triangle has three sides.">${escText(d.notes)}</textarea></label>
 <div class="row"><button data-exp="sample">Try an example</button><button class="hot" data-exp="mask">Hide selection +</button></div>
 <small>Copies stay in this tab even if the original changes. Reset this tool to discard them.</small></div>
 <div><h3>My cards · ${d.deck.length}/30</h3>
 ${d.deck.length?`<button class="hot" data-exp="review">Start recall →</button>${d.deck.map((c,i)=>`<div class="little-card"><span>${escText(c.cue)}</span><button data-exp="discard" data-index="${i}" aria-label="Remove card ${i+1}">×</button></div>`).join('')}`:'<p>Your first card will appear here. Choose “Try again later” during a round to put a card back in the queue.</p>'}</div></div>`;
}
const mixes=[
 [['Geometry','symmetry'],['Physics','momentum'],['Ecology','interdependence'],['Music','rhythm'],['Economics','trade-offs'],['Language','metaphor']],
 [['Cricket','a match'],['Nature','a garden'],['Cooking','a kitchen'],['Design','a school bag'],['Space','a lunar colony'],['Dance','a dance routine']],
 [['Comic','Draw a three-panel comic'],['Debate','Write a dialogue between two rivals'],['Game','Invent a game with only three rules'],['Map','Sketch a map with five labels'],['Sound','Describe a soundscape'],['Pitch','Pitch an invention in 30 words']]
];
function mission(d){
 const [a,b,c]=d.reels.map((v,i)=>mixes[i][v][1]);
 return c+' showing how '+a+' might work in '+b+'.';
}
function mixerRoom(d){
 return `<h2>Idea mixer</h2><p>Keep the pieces you like. Spin the others to design a project across subjects.</p>
 <div class="reels">${d.reels.map((v,i)=>`<div><small>${['Concept','Setting','Format'][i]}</small>
 <svg viewBox="0 0 120 94" aria-hidden="true">${[
 '<circle cx="43" cy="50" r="31" fill="#d06537"/><path d="M54 6l47 72H7Z" fill="#ffc256" stroke="#422a44" stroke-width="3"/><circle cx="55" cy="55" r="12" fill="#422a44"/>',
 '<circle cx="60" cy="45" r="38" fill="#346864"/><ellipse cx="60" cy="45" rx="18" ry="38" stroke="#acffe2" fill="none" stroke-width="3"/><path stroke="#acffe2" stroke-width="3" d="M22 45h76M28 25h64M28 65h64"/>',
 '<rect x="22" y="10" width="75" height="73" rx="12" fill="#6750ad" transform="rotate(-8 60 45)"/><path fill="#ffdf83" d="M60 12l8 23 24 8-24 8-8 24-9-24-24-8 24-8z"/>'
 ][i]}</svg>
 <strong>${mixes[i][v][0]}</strong><button data-exp="lock" data-index="${i}" aria-pressed="${d.locked[i]}" aria-label="Lock ${mixes[i][v][0]}">${d.locked[i]?'Locked':'Lock'}</button></div>`).join('')}</div>
 <button class="hot" data-exp="spin" ${d.locked.every(Boolean)||d.project.trim()?'disabled':''}>Mix unlocked pieces ↻</button>
 <div class="brief"><small>Your project</small><h3>${mission(d)}</h3><p>Where does the comparison break down? Name one limitation.</p>
 <label>Prototype or reflection<textarea maxlength="550" data-exfield="project" placeholder="My idea is…">${escText(d.project)}</textarea></label>
 <small>Clear the response to spin again. Drafting opens the journal for review.</small>
 <div class="row"><button data-exp="pin">Add to Next steps</button><button data-exp="mix-note">Draft privately →</button></div></div>`;
}
// Discover interaction
function wireDiscover(space,getState,show,draft){
 const field=k=>space.querySelector('[data-exfield="'+k+'"]');
 const say=text=>{
   desk.discovery.message=text;
   space.querySelector('#discover-status').textContent=text;
 };
 const redraw=(selector='')=>{
   show();
   if(selector)space.querySelector(selector)?.focus();
 };
 space.addEventListener('input',e=>{
   const k=e.target.dataset.exfield;
   if(!k||!e.target.closest('.discover'))return;
   const d=desk.discovery;
   if(k==='speed'||k==='angle'){
     d[k]=Number(e.target.value);
     space.querySelector('#read-'+k).textContent=d[k]+(k==='speed'?' m/s':'°');
     const barrel=space.querySelector('#barrel');
     barrel.setAttribute('transform','rotate(-'+d.angle+' 34 360)');
     barrel.setAttribute('d','M34 360h'+d.speed*2);
   }else if(['guess','observation','project','notes','response'].includes(k))d[k]=e.target.value;
   if(k==='project')space.querySelector('[data-exp=spin]').disabled=!!d.project.trim()||d.locked.every(Boolean);
 });
 space.addEventListener('change',e=>{
   if(e.target.id!=='recall-source')return;
   const post=getState()?.posts.find(p=>p.id===e.target.value&&p.mine&&!p.hidden);
   if(post){desk.discovery.notes=post.body;field('notes').value=post.body;field('notes').focus()}
 });
 space.addEventListener('keydown',e=>{
   if(e.key==='Enter'&&e.target.dataset.exfield==='response'&&!desk.discovery.revealed){
     e.preventDefault();space.querySelector('[data-exp=reveal]').click();
   }
 });
 space.addEventListener('click',e=>{
   const b=e.target.closest('.discover button');
   if(!b||getState()?.role!=='student')return;
   const d=desk.discovery,{room,exp,index}=b.dataset,i=Number(index);
   d.message='';
   if(room!==undefined){
     d.room=discoverRooms[Number(room)];
     return redraw('[data-room="'+room+'"]');
   }
   const note=(category,body)=>{
     topic=category;show('Home');draft(null,null,body);
   };
   const focus=action=>'[data-exp="'+action+'"]';
   switch(exp){
     case 'clear':{
       if(!confirm('Clear this tool’s work in this tab? Saved journal entries and tasks will stay.'))return;
       const fresh=newDiscovery();
       const keys={'Flight lab':['shots','speed','angle','guess','target','observation'],'Recall deck':['deck','notes','queue','response','revealed','hint'],'Idea mixer':['project','locked','reels']};
       for(const k of keys[d.room])d[k]=fresh[k];
       d.message='Tool reset.';return redraw('[data-room][aria-pressed=true]');
     }
     case 'target':
       d.target=18+(d.target-18+13)%42;d.guess='';
       d.message='New target at '+d.target+' metres. Earlier flights kept for comparison.';
       return redraw('[data-exfield=guess]');
     case 'launch':{
       if(!field('guess').reportValidity())return;
       const shot={...trajectory(d.speed,d.angle),guess:Number(d.guess),target:d.target};
       d.shots=[...d.shots.slice(-5),shot];d.guess='';
       d.message='Landed at '+shot.range.toFixed(1)+' metres.';
       redraw(focus('launch'));
       space.querySelector('.flight-field').scrollIntoView({block:'nearest'});
       if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&prefs.motion!=='Reduced'){
         const dot=space.querySelector('#probe');
         const duration=1000;
         const frames=Array.from({length:61},(_,j)=>{
           const t=j/60;
           return {transform:'translate('+(10*shot.range*(t-1))+'px,'+(-40*shot.peak*t*(1-t))+'px)'};
         });
         dot.animate(frames,{duration,easing:'linear'});
       }
       return;
     }
     case 'flight-note':{
       const lines=d.shots.map(s=>`${s.angle}° at ${s.speed} m/s · target ${s.target} m · predicted ${s.guess} m · landed ${s.range.toFixed(1)} m`);
       return note('Studies',('Flight lab · simulated launches\n'+lines.join('\n')+'\n'+d.observation).slice(0,1000));
     }
     case 'sample':{
       const el=field('notes');
       if(d.notes.trim()&&!confirm('Replace the source note with an example? Existing cards will stay.'))return;
       d.notes=el.value='Sound travels faster in water than in air.';
       el.focus();el.setSelectionRange(24,29);return;
     }
     case 'mask':{
       const el=field('notes'),card=makeCloze(el.value,el.selectionStart,el.selectionEnd);
       if(!card)return say('Highlight 1–100 characters. Leave a clue outside the selection.');
       if(d.deck.length>=30)return say('Deck full. Remove a card before adding another.');
       if(d.deck.some(c=>c.cue===card.cue&&c.answer===card.answer))return say('This card is already in your deck.');
       d.deck.push(card);d.message='Card added.';return redraw(focus('review'));
     }
     case 'discard':d.deck.splice(i,1);return redraw(focus('mask'));
     case 'review':d.queue=d.deck.slice();break;
     case 'stop':d.queue=[];break;
     case 'hint':d.hint=!d.hint;return redraw('[data-exfield=response]');
     case 'reveal':d.revealed=true;return redraw(focus('repeat'));
     case 'repeat':case 'known':{
       const card=d.queue.shift();
       if(exp==='repeat')d.queue.push(card);
       if(!d.queue.length)d.message='Round complete. Revisit the deck whenever you like.';
       else if(exp==='repeat')d.message='Card returned to the end of the queue.';
       break;
     }
     case 'lock':d.locked[i]=!d.locked[i];return redraw('[data-exp=lock][data-index="'+i+'"]');
     case 'spin':
       d.reels=d.reels.map((v,j)=>d.locked[j]?v:(v+1+Math.floor(Math.random()*(mixes[j].length-1)))%mixes[j].length);
       d.message=mission(d);return redraw(focus('spin'));
     case 'pin':
       if(!desk.tasks.some(t=>t.text===mission(d)))desk.tasks.unshift({id:crypto.randomUUID(),text:mission(d),category:'Projects'});
       return show('Plans');
     case 'mix-note':return note('Projects',mission(d)+'\n'+d.project);
     default:return;
   }
   d.response='';d.hint=d.revealed=false;
   redraw(d.queue.length?'[data-exfield=response]':focus('review'));
 });
}
const ink=['#fffdf6','#253754','#8461d0','#ee6145','#ffbd39','#4fa57a','#5fc7db','#f496bc'];
const missions=[
 ['numbers','Target mix','Math','Combine three numbers. Can you hit the target?'],
 ['memory','Match lab','Science','Connect six ideas to their meanings.'],
 ['pixels','Pixel press','Art','Make a tiny character, icon or pattern.'],
 ['words','Letter rush','Language','Unscramble a word from one clue.']
];
const daily=[
 ['Studies','Explain it in reverse','Start with the answer. Write three steps back to the question. Where did your reasoning change?'],
 ['Sports','The slow-motion test','Think through a familiar movement in slow motion. Which tiny detail would you change next time?'],
 ['Arts','One shape, three lives','Draw three very different objects that start with the same shape. Which surprised you?'],
 ['Projects','A smaller invention','Pick a daily annoyance. Sketch a fix using just two materials and describe the first thing you would test.'],
 ['Other','Argue the other side','Take a belief you hold. What is the strongest reason someone might disagree?']
];
const questions=['What did you notice that I might have missed?','Could I teach you one part of this?','What would you try if you were in my shoes?','Would you listen while I explain where I got stuck?'];
const escText=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const localButton=(key,label,cls='')=>`<button type="button" data-do="${key}" class="${cls}">${label}</button>`;
const titleBar=(top,h,sub='')=>`<div class="headline"><div class="eyebrow">${top}</div><h1>${h}</h1>${sub?`<p>${sub}</p>`:''}</div>`;
const art=(kind)=>{
 const face='<g fill="#23203f"><ellipse cx="77" cy="55" rx="3" ry="6"/><ellipse cx="97" cy="55" rx="3" ry="6"/></g><path d="M79 68q8 9 16 0" fill="none" stroke="#23203f" stroke-width="3" stroke-linecap="round"/>';
 const designs={
 numbers:`<g transform="rotate(-13 85 60)"><rect x="42" y="14" width="91" height="97" rx="22" fill="#38357a"/><rect x="42" y="7" width="91" height="97" rx="22" fill="#f7f0ff"/><rect x="53" y="16" width="69" height="26" rx="10" fill="#9ee5bc"/><path stroke="#212341" stroke-width="4" d="M95 29h14m-7-7v14M68 29h12"/><g fill="#8873cf">${[0,1,2,3,4,5].map(i=>`<rect x="${54+i%3*24}" y="${50+Math.floor(i/3)*24}" width="18" height="18" rx="6"/>`).join('')}</g><rect x="102" y="74" width="18" height="18" rx="6" fill="#f37d47"/></g>`,
 memory:`<rect x="30" y="21" width="74" height="88" rx="14" transform="rotate(-16 60 60)" fill="#195d54"/><g transform="rotate(10 92 60)"><rect x="59" y="13" width="78" height="94" rx="13" fill="#fff7df"/><path d="M98 25l9 23 22 6-20 13-2 24-19-16-23 6 10-25-9-19 24 4z" fill="#eb774c"/><g transform="translate(8 -1)">${face}</g></g>`,
 pixels:`<path fill="#ee6357" d="M52 9h13v13h41V9h13v26h14v13h13v40h-15v-13h-12v14H55V75H42V88H28V48h13V35h11z"/><path d="M55 89H41v13h27V89m38 0v13h27V89" fill="#57254d"/><path fill="#3c2146" d="M60 45h13v14H60zm40 0h13v14h-13zM80 67h15v7H80z"/>`,
 words:`<g transform="rotate(13 82 60)"><rect x="38" y="15" width="90" height="92" rx="16" fill="#743e64"/><rect x="38" y="9" width="90" height="90" rx="16" fill="#fff2c6"/><text x="82" y="77" text-anchor="middle" font-family="Georgia" font-weight="bold" font-size="72" fill="#8a3861">B</text></g>`,
 mascot:`<path d="M64 78Q1 74 32 34M104 73Q145 98 156 58M73 86l-8 25H51m48-24 12 21h14" fill="none" stroke="#362a50" stroke-width="6" stroke-linecap="round"/><g fill="#ffbd47" stroke="#362a50" stroke-width="2"><path d="M87 7Q108-4 113 23Q150 11 129 47Q158 64 128 78Q134 103 103 92Q87 120 69 92Q32 102 44 74Q17 58 44 44Q27 15 63 22Q66-3 87 7Z"/></g>${face}<path d="M30 29l-3-14m9 16 10-12m-22 17-12-6" fill="none" stroke="#fff6cd" stroke-width="4" stroke-linecap="round"/>`
 };
 return `<svg viewBox="0 0 174 120" aria-hidden="true" class="desk-art"><g fill="#fff" opacity=".8"><path d="M15 60l4 10 10 3-10 4-4 10-4-10-10-4 10-3zM147 6l3 8 9 3-9 4-3 8-4-8-8-4 8-3z"/><circle cx="152" cy="99" r="4"/></g>${designs[kind]}</svg>`;
};
const tiles=()=>`<div class="mission-grid">${missions.map(([id,name,tag,info])=>`<button data-play="${id}" class="mission ${id}">${art(id)}<span><small>${tag}</small><strong>${name}</strong><span class="mission-info">${info}</span></span>${icon('arrow')}</button>`).join('')}</div>`;
const prompts=()=>{
 const preferred=prefs?.customize==='Yes'?daily.findIndex(([cat])=>prefs.interests.split('|').includes(cat)):-1;
 return daily[((preferred<0?Math.floor(Date.now()/86400000):preferred)+desk.prompt)%daily.length];
};
const dailyCard=()=>{const [cat,name,description]=prompts();return `<div class="daily"><div class="eyebrow">Today’s prompt · ${cat}</div><h2>${name}</h2><p>${description}</p><div class="row">${localButton('prompt','Try it privately','solid')}${localButton('shuffle','Shuffle ↻')}</div></div>`};
function studentDesk(ctx){
 if(ctx.page==='Discover'&&prefs)return discover(ctx.mine);
 const {s,page,filter,esc,composer,card,challenges,all,mine,planned,go,lab,familyPage,moderation,shares,chips}=ctx;
 if(page==='My journey')return journeyDesk(ctx);
 if(page==='Plans')return tutorButton('Build a plan')+boardDesk(ctx);
 if(page==='Challenges')return tutorButton('Make a game')+arcadeDesk(ctx);
 if(page==='Focus')return prefs?focusStudio(ctx,false):focusDesk(ctx);
 if(page==='Family'){
   const shared=mine.filter(p=>['both','parent'].includes(p.share));
   return `<div class="family-room">${titleBar('Family • one connection','A note from my day','Share one moment and ask for the kind of support you want.')}
   <div class="family-cols"><div class="postcard"><div class="stamp">${icon('Family')}</div><h2>Dear family,</h2>
   <label>Choose a family-shared attempt<select id="postSelect">${shared.map(p=>`<option value="${p.id}" ${p.id===desk.chosen?'selected':''}>${esc(p.body.slice(0,55))}</option>`).join('')||'<option value="">No shared attempts yet</option>'}</select></label>
   <blockquote>${esc(shared.find(p=>p.id===desk.chosen)?.body||shared[0]?.body||'Only attempts you explicitly share with family can receive a note.')}</blockquote>
   ${shared.length?ctx.action('reply',{post:shared.find(p=>p.id===desk.chosen)?.id||shared[0].id,thread:'parent'},`<label>Ask for support<textarea maxlength="400" name="body" required>${questions[desk.question]}</textarea></label>${localButton('question','Another conversation starter ↻')}<small>Goes to the family thread only.</small>`,'Send family note'):go('Home','Choose what to share')}
   </div>${familyPage()}</div><h2>Shared conversations</h2>${shared.map(card).join('')}</div>`;
 }
 if(page==='Safety'){
   const visible=mine.filter(p=>desk.look==='class'?['class','both'].includes(p.share):desk.look==='parent'?['parent','both'].includes(p.share):p.share==='private');
   return `<div class="privacy">${titleBar('Privacy check','Who sees what?','Preview your attempts by audience. Private plans are never included.')}
   <div class="privacy-panel"><div class="chips">${['private','class','parent'].map((v,i)=>ctx.chip('look',v,v===desk.look,['Just me','Learning feed','Family'][i])).join('')}</div>
   ${visible.map(p=>`<div class="peek"><span>${esc(p.body)}</span>${ctx.action('share',{post:p.id},ctx.audience(p.share)+'<small>Removing an audience clears its replies.</small>','Update sharing')}</div>`).join('')||'<p>No attempts in this audience.</p>'}</div>
   <h2>Reports &amp; decisions</h2><p>Report from a post or reply. A reviewer sees the reported text and your reason. Appeals need a different reviewer. No automatic alert goes to family.</p>${moderation()}</div>`;
 }
 const posts=all.filter(p=>filter==='All'||filter===p.category);
 if(prefs)return home(ctx,posts);
 return `<section class="launch"><div><div class="eyebrow">${new Date().toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'})}</div><h1>Hey, ${esc(s.displayName.split(' ')[0])}!</h1><p>What are you curious about today?</p><div class="row">${localButton('surprise','Surprise me ↗','sun')}<button data-new="yes">${icon('plus')} New attempt</button></div></div>${art('mascot')}</section>
 <div class="splithead"><h2>Play &amp; practise</h2>${go('Challenges','All challenges')}</div>${tiles()}
 <div class="home-body"><div><h2>Learning feed</h2>${composer()}${chips(['All',...topics],'filter',filter)}
 ${posts.map(card).join('')||`<div class="starter"><h3>${all.length?'No attempts in this field':'Start with something real'}</h3><p>What’s one thing you can do now that you couldn’t do a month ago?</p><button class="link" data-new="yes">Write privately →</button></div>`}</div>
 <aside>${dailyCard()}${planned.length?`<div class="card note"><small>Up next · Private</small><p>${esc(planned[0].next)}</p>${ctx.focus(planned[0])}${go('Plans','My board')}</div>`:''}${s.challenges.length?challenges():''}</aside></div>`;
}

