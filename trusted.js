// Server module, never served to the browser. No Admin credentials or connections here.
// The caller supplies one school's current snapshot and the UID from verified authentication.
const isKey=s=>typeof s==='string' && /^[A-Za-z0-9_-]{1,128}$/.test(s) && !(s in Object.prototype);
function check(ok){if(!ok)throw Error('Action denied or invalid')}
const bucket=(school,...keys)=>keys.reduce((obj,k)=>obj[k]??={},school);
const active=(s,id,role)=>s.members?.[id]?.active===true && s.members[id].role===role;

function removeCopies(s,student,id,old,keepClass,keepParents){
  if(old.classId && old.classId!==keepClass){
    delete s.classFeed?.[old.classId]?.[student]?.[id];
    delete s.classThreads?.[old.classId]?.[student]?.[id];
  }
  for(const parent of old.parents||[]){
    if(keepParents.includes(parent)) continue;
    delete s.parentFeed?.[parent]?.[student]?.[id];
    delete s.parentThreads?.[parent]?.[student]?.[id];
  }
}

// Use only inside a transaction scoped to /schools/<verified school>. The whole-school
// transaction is a dev reference for correctness under retries, not a scaling strategy.
export function applySchoolCommand(current,actor,cmd,now){
  check(current && isKey(actor) && isKey(cmd.id) && isKey(cmd.requestId));
  const s=structuredClone(current);
  const {id,op,requestId}=cmd;
  const isAdmin=active(s,actor,'admin');
  const isStudent=active(s,actor,'student') && s.consent?.[actor]?.active===true;
  check(op==='unlinkGuardian'?isAdmin:isStudent);
  const log=bucket(s,'processed',actor);
  if(log[requestId]){
    check(log[requestId].id===id && log[requestId].op===op);
    return current;
  }
  log[requestId]={id,op,at:now};
  if(op==='unlinkGuardian'){
    const student=id, parent=cmd.parent;
    check(isKey(parent) && s.guardians?.[student]?.[parent]===true);
    delete s.guardians[student][parent];
    delete s.parentFeed?.[parent]?.[student];
    delete s.parentThreads?.[parent]?.[student];
    for(const post of Object.values(s.privatePosts?.[student]||{})){
      if(!post.parents?.includes(parent)) continue;
      post.parents=post.parents.filter(uid=>uid!==parent);
      post.revision++;
    }
    return s;
  }
  const posts=bucket(s,'privatePosts',actor), old=posts[id];
  check((old?.revision??0)===cmd.revision);
  if(op==='delete'){
    check(old);
    removeCopies(s,actor,id,old,null,[]);
    delete posts[id];
    for(const other of Object.values(posts)){
      if(other.previous===id){delete other.previous;other.revision++}
    }
    return s;
  }
  check(op==='save' && !old?.hidden);
  check(['class','parent','both','private'].includes(cmd.share));
  let classId=null, parents=[];
  if(['class','both'].includes(cmd.share)){
    classId=cmd.classId;
    check(isKey(classId) && s.classes?.[classId]?.[actor]===true);
  }
  if(['parent','both'].includes(cmd.share)){
    check(Array.isArray(cmd.parents) && cmd.parents.length>0);
    parents=[...new Set(cmd.parents)];
    for(const uid of parents){
      check(isKey(uid) && s.guardians?.[actor]?.[uid]===true && active(s,uid,'parent'));
    }
  }
  // Existing content is immutable. An update changes explicit audiences only.
  let source=old;
  if(!old){
    check(typeof cmd.body==='string' && cmd.body.trim().length && cmd.body.length<=1000);
    check(['Studies','Sports','Arts','Projects','Other'].includes(cmd.category));
    source={createdAt:now,category:cmd.category,body:cmd.body.trim()};
    if(cmd.previous){
      check(isKey(cmd.previous) && posts[cmd.previous] && !posts[cmd.previous].hidden);
      source.previous=cmd.previous;
    }
  } else removeCopies(s,actor,id,old,classId,parents);
  posts[id]={...source,classId,parents,revision:cmd.revision+1};
  const {createdAt,body,category}=source;
  // No audience list, referral ID, private fields or replies in the feed projections.
  const visible={createdAt,body,category};
  if(classId) bucket(s,'classFeed',classId,actor)[id]=visible;
  for(const uid of parents) bucket(s,'parentFeed',uid,actor)[id]=visible;
  return s;
}

// Unwired server entry point. Inject Admin Auth and Database from a trusted host only.
export async function executeSchoolCommand({auth,db},token,school,command){
  check(isKey(school));
  const {uid}=await auth.verifyIdToken(token,true);
  const ref=db.ref('schools/'+school);
  const now=Date.now();
  if(!(await ref.get()).exists()) throw Error('Unavailable');
  const result=await ref.transaction(current=>current===null?undefined:applySchoolCommand(current,uid,command,now));
  if(!result.committed) throw Error('Conflict. Refresh before retrying.');
  return {requestId:command.requestId};
}
