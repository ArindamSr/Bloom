const d=document.querySelector('#trial'), form=d.querySelector('form'), list=d.querySelector('ol');
document.querySelector('#try').onclick=()=>d.showModal();
d.querySelector('#close').onclick=()=>d.close();
form.onsubmit=e=>{
 e.preventDefault();
 const a=form.elements.attempt,b=form.elements.change;
 if(!a.value.trim()||!b.value.trim())return;
 const row=document.createElement('li'),title=document.createElement('strong'),note=document.createElement('p');
 title.textContent=a.value.trim();
 note.textContent='Next time I’ll '+b.value.trim();
 row.append(title,note);list.append(row);
 a.value='';b.value='';a.placeholder='What changed on your next try?';a.focus();
};
d.querySelector('#clear').onclick=()=>{list.replaceChildren();form.reset();form.elements.attempt.focus()};
