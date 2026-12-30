// Real browser entry. No test login, stored role, database client or fallback.
export async function initialize(){
  const response=await fetch('/web-app',{cache:'no-store'});
  if(!response.ok)throw Error('Configuration unavailable');
  const {local,...config}=await response.json();
  if(local&&document.querySelector('#school')){
    const banner=document.createElement('p');
    banner.className='demo';
    banner.textContent='Local test · Real Google sign-in · Temporary school TEST · Use test accounts only';
    document.querySelector('header').before(banner);
    document.querySelector('#school').value='TEST';
    document.querySelector('#school').readOnly=true;
  }
  const app=firebase.initializeApp(config);
  const auth=app.auth();
  await auth.setPersistence(firebase.auth.Auth.Persistence.NONE);
  return {
    login:async()=>{
      const provider=new firebase.auth.GoogleAuthProvider();
      provider.setCustomParameters({prompt:'select_account'});
      const {user}=await auth.signInWithPopup(provider);
      return ()=>user.getIdToken();
    },
    logout:()=>auth.signOut()
  };
}
