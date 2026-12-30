const paths = {
 home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
 journey:'M12 7Q7 3 2 5v14q5-2 10 2 5-4 10-2V5q-5-2-10 2v14',
 focus:'M9 2h6m-3 0v3m7 2 2-2M12 9v5l3 1M21 14a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
 challenges:'M6 3h12v5q0 7-6 7T6 8ZM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v6m-5 0h10',
 safety:'M12 2 3 6v6q0 6 9 10 9-4 9-10V6ZM8 12l3 3 5-6',
 plus:'M12 4v16M4 12h16', arrow:'M4 12h16m-7-7 7 7-7 7',close:'m5 5 14 14M5 19 19 5',
 class:'M15 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21v-2q0-4 8-4t8 4v2M18 5q5 4 0 7m3 3 2 3',
 parent:'M12 21 3 12C-3 4 7 0 12 7 17 0 27 4 21 12Z',
 lock:'M5 10h14v11H5zM8 10V6a4 4 0 0 1 8 0v4m-4 5v2',
 down:'m6 9 6 6 6-6', reply:'M21 11.5a9 9 0 0 1-13 8L3 21l1.4-5A9 9 0 1 1 21 11.5Z',
 flag:'M5 22V4q4-3 8-1t7 0v10q-3 2-7 0t-8 1',
 link:'M9 15l6-6m-4-3 2-2a5 5 0 0 1 7 7l-3 3M7 10l-3 3a5 5 0 0 0 7 7l2-2',
 edit:'m4 15 12-12q2-2 5 1l-1 3L8 19l-6 2ZM14 5l5 5',
 screen:'M2 4h20v13H2zM8 21h8m-4-4v4',
 spark:'M10 3q0 9 9 9-9 0-9 9 0-9-9-9 9 0 9-9m9-2v6m-3-3h6',
 play:'M6 4v16l13-8z',pause:'M8 4v16m8-16v16',
 sports:'M2 12a10 10 0 1 1 20 0 10 10 0 1 1-20 0m0 0h20M12 2v20M5 5q9 7 0 14M19 5q-9 7 0 14',
 arts:'M3 21q1-1 1-4a4 4 0 1 1 7 3q-3 2-8 1zm5-8L19 2q3-1 3 2L12 17',
 projects:'m12 2 10 5v10l-10 5-10-5V7Zm0 20V12L2 7m10 5 10-5',
};
export function icon(name,size=19) {
 return `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
}

export function portrait(id) {
 const [bg,skin,hair,shirt] = ({
   student:['#ffd7b7','#ed9c66','#34273b','#9781de'],
   kabir:['#bfdfd1','#ab613b','#292234','#f8b346'],
   maya:['#f7c9db','#d8854d','#302337','#408a79'],
   parent:['#bfdfe7','#da874a','#33253c','#c34c43'],
   teacher:['#dad2ff','#b36947','#342738','#62aa9a'],
   moderator:['#d8e5fd','#df9c63','#28283e','#de7251']
 })[id];
 const short = id==='kabir'||id==='moderator';
 return `<svg class="portrait" aria-hidden="true" viewBox="0 0 48 48">
 <rect width="48" height="48" fill="${bg}"/>
 <g fill="${hair}"><rect x="10" y="9" width="28" height="${short?17:33}" rx="12"/>
 ${id==='student'?'<circle cx="29" cy="10" r="9"/>':''}</g>
 <path fill="${shirt}" d="M4 50q3-15 20-15t20 15"/>
 <rect x="20" y="29" width="8" height="11" rx="4" fill="${skin}"/>
 <rect x="13" y="12" width="22" height="23" rx="10" fill="${skin}"/>
 <path fill="${hair}" d="M11 23Q8 7 25 7q12 1 12 16-7-4-9-9-8 7-17 9"/>
 <g stroke="${hair}" stroke-linecap="round" stroke-width="1.4" fill="none"><path d="M19 24v1m10-1v1m-7 4q2 2 4 0"/>
 ${['teacher','kabir'].includes(id)?'<circle cx="19" cy="24" r="4"/><circle cx="29" cy="24" r="4"/><path d="M23 24h2"/>':''}</g></svg>`;
}
