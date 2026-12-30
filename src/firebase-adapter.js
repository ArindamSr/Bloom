// Integration origin only. The simulation never imports Firebase.
(async function(){
  const $=id=>document.getElementById(id);
  const status=message=>$('status').textContent=message;
  const key=value=>/^[a-zA-Z0-9_-]{1,128}$/.test(value);
  let config;
  try{
    config=await (await fetch('/client-config')).json();
    if(!config){status('Setup pending. Populate firebase.local.json after web registration. Sign-in is disabled.');return}
    if(!window.firebase?.auth || !window.firebase.database)throw Error();
  }catch{status('Check the local configuration and installed SDK files.');return}
  let auth,db,user,school,member,feed,connected;
  let generation=0;
  function clearFeed(){
    feed?.off();feed=null;
    $('posts').replaceChildren();
  }
  async function end(message){
    ++generation;
    member?.off();connected?.off();clearFeed();
    user=null;
    $('reader').hidden=true;
    $('school').disabled=false;
    $('classId').value=$('studentId').value='';
    $('logout').hidden=true;
    try{await auth?.signOut();status(message);$('login').disabled=false}
    catch{status('Could not sign out. Close this tab.')}
  }
  function fields(){
    clearFeed();
    const choice=$('collection').value;
    $('classLabel').hidden=choice!=='classFeed';
    $('childLabel').hidden=choice==='privatePosts';
  }
  $('logout').onclick=()=>end('Signed out.');
  $('collection').onchange=fields;
  $('classId').oninput=$('studentId').oninput=clearFeed;
  $('load').onclick=()=>{
    clearFeed();
    if(!user || $('reader').hidden)return;
    const type=$('collection').value;
    const parts={privatePosts:[user.uid],classFeed:[$('classId').value,$('studentId').value],
      parentFeed:[user.uid,$('studentId').value]}[type];
    if(!parts?.every(key)){status('Enter valid IDs from the test roster.');return}
    const q=db.ref(['schools',school,type,...parts].join('/')).orderByChild('createdAt').limitToLast(20);
    feed=q;
    status('Reading posts…');
    q.on('value',snap=>{
      if(feed!==q)return;
      $('posts').replaceChildren();
      snap.forEach(child=>{
        const p=document.createElement('p');
        p.textContent=String(child.val()?.body??'');
        $('posts').prepend(p);
      });
      status(snap.exists()?'Showing authorized posts.':'No posts here yet.');
    },()=>{if(feed===q){clearFeed();status('Read denied or access changed.')}});
  };
  $('login').disabled=false;
  status('Ready for an authorized test sign-in.');
  $('login').onclick=async()=>{
    school=$('school').value.trim();
    if(!key(school)){status('Enter a valid school ID.');return}
    const epoch=++generation;
    $('login').disabled=$('school').disabled=true;
    status('Waiting for Google sign-in…');
    try{
      if(!auth){
        const app=firebase.initializeApp(config);
        auth=app.auth();
        await auth.setPersistence(firebase.auth.Auth.Persistence.NONE);
        db=app.database();
      }
      const result=await auth.signInWithPopup(new firebase.auth.GoogleAuthProvider());
      if(epoch!==generation)return;
      user=result.user;
      $('logout').hidden=false;
      status('Checking membership…');
      member=db.ref('schools/'+school+'/members/'+user.uid);
      member.on('value',snap=>{
        if(epoch!==generation)return;
        const m=snap.val();
        const options=new Map([
          ['student',[['privatePosts','My posts'],['classFeed','Class posts']]],
          ['teacher',[['classFeed','Class posts']]],
          ['parent',[['parentFeed','Shared with me']]]
        ]).get(m?.role);
        if(!options||m.active!==true){end('No supported active membership.');return}
        $('collection').replaceChildren(...options.map(([value,title])=>new Option(title,value)));
        fields();
        $('reader').hidden=false;
        status('Active '+m.role+' membership.');
      },()=>{if(epoch===generation)end('School access denied or withdrawn.')});
      let online=false;
      connected=db.ref('.info/connected');
      connected.on('value',s=>{
        if(epoch!==generation)return;
        if(s.val())online=true;
        else if(online)end('Connection lost. Sign in again to recheck access.');
      });
    }catch{await end('Sign-in failed or was cancelled. Check the authorized localhost origin.')}
  };
})();
