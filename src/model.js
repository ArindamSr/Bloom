// One invented class and one linked guardian. These are presentation filters only.
export const people = {
  student: {name:'Aanya Sharma', role:'Student'},
  teacher: {name:'Ms. Meera Rao', role:'Teacher'},
  parent: {name:'Riya Sharma', role:'Parent'},
  moderator: {name:'Dev Shah', role:'Moderator'},
  maya: {name:'Maya Roy', role:'Classmate'},
  kabir: {name:'Kabir Mehta', role:'Classmate'}
};
export const categories = ['Studies','Sports','Arts','Projects','Other'];
export const audiences = {private:[], class:['class'], parent:['parent'], both:['class','parent']};
export const labels = {private:'Private',class:'Class & teachers',parent:'Linked parent',both:'Class & parent'};
export const roles = ['student','teacher','parent','moderator'];

export function initialData(now=Date.now()) {
  const ago = minutes => now - minutes*60000;
  function post(id, author, category, body, time, share='class', previousId=null) {
    return {id, author, category, body, createdAt:ago(time), share, previousId,
      comments:{class:[],parent:[]}, hidden:false};
  }
  const posts = [
    post('p1','student','Studies','I got stuck turning a word problem into an equation. I’ve drawn the distances on a number line. Does it matter where I start?',3120,'both'),
    post('p2','kabir','Sports','I keep getting caught at the net after a drop shot. Today I practised moving back to the centre after each shot. Any footwork tips?',54),
    post('p3','student','Studies','I tried drawing the train routes before writing the equations this time. I finally spotted where I was adding the distances instead of subtracting them!',18,'both','p1'),
    post('p4','student','Arts','I’m testing a warmer palette for my poster. I want to try one more version before sharing.',84,'private'),
    post('p5','maya','Arts','Our play felt rushed, so we rehearsed the scene in silence first. It made us notice when the other person was ready to speak.',119),
    post('p6','student','Projects','I’ve made a list of plants that grow in shade for our class garden. Next step is to ask the gardener which ones need less water.',1400,'parent')
  ];
  posts[0].comments.class.push({id:'c1',author:'teacher',body:'Try marking the same starting point for both trains. Which way does each one travel?'});
  posts[2].comments.class.push({id:'c2',author:'maya',body:'Could we try this in our study group tomorrow?'});
  posts[2].comments.parent.push({id:'c3',author:'parent',body:'I’m glad you found a way to picture it. Will you show me your drawing?'});
  posts[1].comments.class.push({id:'c4',author:'student',body:'Try practising the recovery step in slow motion.'});
  return {posts, reports:[{id:'r1',postId:'p2',author:'kabir',reporter:'teacher',snapshot:posts[1].body,
    reason:'Could you check whether requests for sports tips fit here?',status:'pending'}],
    challenges:[{title:'Try a different way',body:'Pick something you found tricky. Try a new approach and share what changed.',category:'Studies'},
      {title:'Behind the scenes',body:'Describe a warm-up or drill that helped you practise a skill.',category:'Sports'}]};
}

export function canView(post,role) {
  if (!post) return false;
  if (role==='student' && post.author==='student') return true;
  if (post.hidden) return false;
  if (role==='parent') return post.author==='student' && audiences[post.share].includes('parent');
  return ['student','teacher'].includes(role) && audiences[post.share].includes('class');
}
export function threads(post,role) {
  if (!canView(post,role) || post.hidden) return [];
  return audiences[post.share].filter(t => role==='student' && post.author==='student' ||
    (t==='class' ? role==='student'||role==='teacher' : role==='parent'));
}
export function audienceLabel(post,role) {
  if (post.hidden) return 'Hidden by reviewer';
  if (role==='student' && post.author==='student') return labels[post.share];
  return role==='parent'?'Shared with you':labels.class;
}
export function predecessor(posts, post, role) {
  const earlier = posts.find(p=>p.id===post.previousId);
  return earlier && earlier.author===post.author && canView(earlier,role) ? earlier : null;
}
export function requireValid(condition, message='This action is unavailable. Reopen the item and try again.') {
  if (!condition) throw Error(message);
}
export function clean(value,max) {
  const text = String(value??'').trim();
  requireValid(text && text.length<=max, 'Enter between 1 and '+max+' characters. Spaces alone don’t count.');
  return text;
}

export function addPost(data,role,{body,category,previousId,share='private'},id,now=Date.now()) {
  requireValid(role==='student' && categories.includes(category) && Object.hasOwn(audiences,share));
  requireValid(!previousId || data.posts.some(p=>p.id===previousId && p.author===role && !p.hidden));
  data.posts.push({id, author:role,body:clean(body,1000),category,share,previousId,createdAt:now,
    comments:{class:[],parent:[]},hidden:false});
}
export function setAudience(post,role,share) {
  requireValid(role==='student' && post.author===role && Object.hasOwn(audiences,share) && !post.hidden);
  for (const t of audiences[post.share]) {
    if (!audiences[share].includes(t)) post.comments[t]=[];
  }
  post.share=share;
}
export function addComment(post,role,thread,body,id) {
  requireValid(threads(post,role).includes(thread));
  post.comments[thread].push({id,author:role,body:clean(body,400)});
}
export function report(data,role,post,commentId,reason,id) {
  requireValid(canView(post,role) && !post.hidden);
  const target=commentId ? threads(post,role).flatMap(t=>post.comments[t]).find(c=>c.id===commentId) : post;
  requireValid(target && !target.hidden && target.author!==role);
  requireValid(!data.reports.some(r=>r.reporter===role && r.postId===post.id &&
    (r.commentId||'')===(commentId||'') && ['pending','appealed'].includes(r.status)),
    'Your report is already waiting for review.');
  data.reports.push({id,postId:post.id,commentId,author:target.author,reporter:role,snapshot:target.body,
    reason:clean(reason,500),status:'pending'});
}
export function review(data,role,item,decision,explanation) {
  requireValid(role==='moderator' && ['pending','appealed'].includes(item.status) &&
    ['hide','keep'].includes(decision));
  const post=data.posts.find(p=>p.id===item.postId);
  const target=item.commentId ? Object.values(post.comments).flat().find(c=>c.id===item.commentId) : post;
  item.explanation=clean(explanation,500);
  item.status=item.status==='appealed'?'resolved':'reviewed';
  item.decision=decision;
  if(target) target.hidden=decision==='hide';
}
export function appeal(item,role,reason) {
  requireValid(item.author===role && item.status==='reviewed' && item.decision==='hide');
  item.appeal=clean(reason,500);
  item.status='appealed';
}
export function deletePost(data,role,post) {
  requireValid(role==='student' && post.author===role);
  data.posts=data.posts.filter(p=>p.id!==post.id);
  for(const p of data.posts) if(p.previousId===post.id) p.previousId=null;
  data.reports=data.reports.filter(r=>r.postId!==post.id);
}
