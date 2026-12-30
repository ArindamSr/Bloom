import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
export async function checkSpaces({run,resize,cdp}){
 await run(`(async()=>{
  const {studio,profile}=await import('/studio.js'),{initial}=await import('/preferences.js');
  document.querySelector('#login').hidden=true;
  const {attach,refresh}=await import('/personal.js');
  attach({apply:p=>profile(p,true)});
  window.paint=(role,page)=>{
   const preferences={...initial,show:'Show',analysis:'Ask each time'};
   const posts=page==='My journey'?[{id:'test',mine:true,author:'Robin',category:'Arts',body:'First sketch',
     createdAt:1,share:'private',comments:{}}]:[];
   const blank=()=>'',state={displayName:'Robin',role,posts,challenges:[],reports:[],requests:[],independent:true,preferences};
   refresh(state);
   document.querySelector('#space').innerHTML=studio({state,page,filter:'All',esc:String,action:blank,report:blank,category:blank,audience:blank,shares:{},moderation:blank,familyPage:blank});
   return document.querySelector('.desk').dataset.scene;
  };return true;
 })()`);
 const scenes=new Set();
 for(const width of [375,1380,820,320]){
  await resize(width,900);
  for(const [role,pages] of Object.entries({student:['Home','My journey','Plans','Discover','Challenges','Focus','Family','Safety'],teacher:['Home','Challenges','Focus','Safety'],parent:['Home','Family','Safety']})){
   for(const page of pages){
    const scene=await run('paint('+JSON.stringify(role)+','+JSON.stringify(page)+')');
    scenes.add(scene);
    const info=await run(`[document.documentElement.scrollWidth-document.documentElement.clientWidth,getComputedStyle(document.body).backgroundImage,document.querySelector('.rail [aria-current]')?.dataset.page]`);
    assert.ok(info[1].includes('/space-'+scene+'.svg'),role+' '+page);
    assert.equal(info[2],page);
    assert.ok(await run('document.querySelector("#assistant").hidden && !document.querySelector("[data-tutor]")'),role+' '+page+' should have no hosted AI shortcuts');
    if(page==='My journey')assert.ok(await run('document.querySelector("#space").textContent.includes("First sketch")'));
    assert.ok(info[0]<2,role+' '+page+' '+width+' overflow '+info[0]);
    if(process.env.BLOOM_SKY&&[375,1380].includes(width)&&['garden','moon','feedback'].includes(scene)){
     await new Promise(r=>setTimeout(r,120));
     const {data}=await cdp('Page.captureScreenshot',{clip:{x:0,y:0,width,height:900,scale:width>400?.52:.75}});
     await writeFile(process.env.TEMP+'/'+scene+width+'.png',Buffer.from(data,'base64'));
    }
   }
  }
 }
 assert.equal(scenes.size,12);
 for(const scene of scenes)assert.ok(await run(`Promise.all(['space','badge'].map(async p=>{const i=new Image();i.src='/'+p+'-${scene}.svg';await i.decode();return i.naturalWidth>0})).then(v=>v.every(Boolean))`));
 assert.equal(await run("document.body.dataset.theme='Minimal';getComputedStyle(document.body).backgroundImage"),'none');
 assert.equal(await run("document.body.dataset.theme='Ocean';document.body.dataset.contrast='High';getComputedStyle(document.body).backgroundImage"),'none');
 console.log('12 scenes, 15 role/page combinations at four widths, 24 SVGs and low-decoration modes passed');
}
