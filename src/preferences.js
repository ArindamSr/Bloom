// Shared validation. Only bounded choices go into the private member record.
export const providers={
  openai:['OpenAI','https://api.openai.com/v1'],
  gemini:['Google Gemini','https://generativelanguage.googleapis.com/v1beta'],
  claude:['Anthropic Claude','https://api.anthropic.com/v1'],
  groq:['Groq','https://api.groq.com/openai/v1'],
  openrouter:['OpenRouter','https://openrouter.ai/api/v1'],
  mistral:['Mistral','https://api.mistral.ai/v1'],
  deepseek:['DeepSeek','https://api.deepseek.com'],
  together:['Together AI','https://api.together.xyz/v1'],
  xai:['xAI','https://api.x.ai/v1'],
  cerebras:['Cerebras','https://api.cerebras.ai/v1']
};
export const fields={
  stage:['Prefer not to say','Secondary','Higher secondary','College','Independent','Professional'],
  age:['Prefer not to say','18–24','25–34','35+'],
  curriculum:['Independent','CBSE','ICSE','State board','IB','Cambridge','University','Other'],
  language:['English','Hindi','Hinglish','Bengali','Tamil','Telugu','Marathi','Spanish','French','German'],
  interests:['Studies','Sports','Arts','Projects','Other','Science','Math','Music','Coding','Books','Cricket','Design','Nature','Business'],
  goals:['Understand concepts','Prepare for exams','Build consistency','Explore careers','Create something','Get confident','Practise a skill','Give feedback','Encourage curiosity','Plan lessons','Listen better','Support independence'],
  obstacles:['Getting started','Remembering','Finding time','Losing focus','Asking for help','Exam pressure','Balancing activities','Explaining ideas','Finding the right words','Avoiding pressure'],
  format:['Mix it up','Visual','Real examples','Puzzle','Short notes','Step by step','Story'],
  windows:['Early morning','Before class','Afternoon','Evening','Late evening','Weekend'],
  commitments:['Classes','Sport','Clubs','Family time','Work','Commute','Practice'],
  rest:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
  exam:['No deadline','This week','This month','Later'],
  load:['Light','Balanced','Stretch'],
  reminder:['None','Morning','Afternoon','Evening'],
  duration:['5','15','25','45'],
  persona:['Mentor','Best friend','Coach','Scientist','Game master','Calm guide','Custom'],
  avatar:['Bloom','Comet','Leaf','Wave','Star','Owl'],
  companion:['Sprout','Pebble','Nova','Sage','Mango','Pip'],
  emojis:['Sometimes','Never','Often'],
  voice:['Casual','Balanced','Formal'],
  difficulty:['Gentle','Balanced','Challenging'],
  depth:['Concise','Balanced','Detailed'],
  playful:['Serious','Balanced','Playful'],
  guidance:['Independent','Balanced','Guided'],
  suggestions:['On request','Daily','Every visit'],
  theme:['Botanical','Cosmic','Arcade','Scrapbook','Ocean','Minimal','Midnight'],
  size:['Standard','Large','Larger'],
  nav:['Side','Top'],
  widgets:['Activities','Daily prompt','My plans','Learning feed','Challenges','Strategy lab'],
  motion:['System','Reduced'],contrast:['Standard','High'],
  show:['Show','Hide'],customize:['Yes','No'],remember:['Yes','No'],goalMemory:['Yes','No'],history:['No','This tab'],analysis:['No','Ask each time']
};
export const multi=['interests','goals','obstacles','windows','commitments','rest','widgets'];
export const initial={...Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,multi.includes(k)?'':v[0]])),
  widgets:'Activities|Daily prompt|My plans|Learning feed|Challenges',duration:'25',load:'Balanced',
  voice:'Balanced',difficulty:'Balanced',depth:'Balanced',playful:'Balanced',guidance:'Guided'};
export function preferences(value){
  if(!value||Object.getPrototypeOf(value)!==Object.prototype)return null;
  const clean={};
  for(const [k,v] of Object.entries(value)){
    if(!Object.hasOwn(fields,k)||typeof v!=='string'||v.length>350)return null;
    const choices=multi.includes(k)?v?v.split('|'):[]:[v];
    if(new Set(choices).size!==choices.length||choices.some(t=>!fields[k].includes(t)))return null;
    clean[k]=v;
  }
  if(!clean.widgets)return null;
  return {...initial,...clean};
}
