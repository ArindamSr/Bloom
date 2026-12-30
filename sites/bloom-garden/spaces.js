// Build-time illustrations. No user content or networking.
const palettes={
 garden:['#849dff','#fff2d7','#fb732b','<path fill="#ff6428" d="M-51-12 56-39 5 39-6 7Z"/><path fill="#8e361e" d="M-6 7 56-39-17 9-21 27Z"/>'],
 journal:['#b097eb','#faf0ff','#8959c7','<path fill="#633e90" d="M-51-31Q-28-39 0-25Q25-40 51-31V35Q18 26 0 43Q-24 28-51 35Z"/><path fill="#fff6d9" d="M-46-40Q-22-44-2-31V34Q-24 21-46 26ZM3-31Q21-45 46-40V26Q22 21 3 34Z"/><path fill="#ff7951" d="M18-38H30V2L24-4 18 2Z"/>'],
 steps:['#80c9a6','#f7f5da','#277b60','<path fill="#246553" d="M-51 14H-19V-10H13V-34H48V36H-51Z"/><path fill="none" stroke="#fb842e" stroke-width="8" d="M-46-5 2-48M-20-48H3V-24"/>'],
 lab:['#62cfc8','#e5f9f4','#107e85','<path fill="#fef6d9" stroke="#14585d" stroke-width="5" d="M-15-40H15V-10L43 28Q50 42 33 42H-33Q-50 42-43 28L-15-10Z"/><path fill="#20b7aa" d="M-18 6Q0-3 16 7L35 33H-35Z"/><g fill="#fc762c"><circle cy="-27" r="7"/><circle cx="22" cy="-52" r="8"/></g>'],
 summit:['#f8b15d','#fff4d9','#b74a20','<path fill="#2a6764" d="M-58 40 0-18 55 40Z"/><path fill="white" d="M-25 7 0-18 23 7 8 2-2 10-12 2Z"/><path stroke="#163c49" stroke-width="5" d="M0-17V-57"/><path fill="#fa4e25" d="M2-57 48-45 2-31Z"/>'],
 moon:['#808edd','#eef0ff','#44589e','<circle fill="#333673" r="48"/><path fill="#ffda70" d="M9-37A37 37 0 1 0 36 9Q-16 15 9-37Z"/><path fill="#fff" d="M21-33 24-21 35-18 24-15 21-3 18-15 7-18 18-21Z"/>'],
 hearts:['#f2a4a7','#fff0e7','#b84c54','<path fill="#ff7147" d="M0 42C-96-17-22-67 0-22C22-67 96-17 0 42"/><path fill="#ffe9b8" d="M0 22C-48-8-11-33 0-10C11-33 48-8 0 22"/>'],
 haven:['#79bbcc','#edfaf6','#25736f','<path fill="#226555" d="M0-48Q19-34 43-33Q45 26 0 50Q-45 26-43-33Q-19-34 0-48"/><path fill="none" stroke="#fff3c8" stroke-width="10" stroke-linecap="round" d="M-19-2-4 14 21-15"/>'],
 feedback:['#90baed','#fff0dd','#286896','<path fill="#245675" d="M-48-35H48V24H-2L-32 46V24H-48Z"/><path stroke="#fff" stroke-width="6" d="M-31-16H31M-31 3H12"/><path fill="#ff982d" d="M15 30 53-8 63 2 25 40 10 44Z"/>'],
 workshop:['#e5a857','#fff6dc','#af5221','<path fill="#f57429" d="M-46 20 21-47 45-23-22 44-51 50Z"/><path fill="#ffe4ba" d="M-46 20-22 44-51 50Z"/><path fill="#1d3e3a" d="M-50 37-39 48-51 50Z"/><path stroke="#fff" stroke-width="7" d="M10-36 34-12"/>'],
 prep:['#a49be1','#f5f1ff','#604e93','<rect x="-38" y="-34" width="76" height="80" rx="8" fill="#55469a"/><path stroke="#f8e4b0" stroke-width="7" d="M-24-13H24M-24 3H19M-24 20H8"/><rect x="-18" y="-44" width="36" height="16" rx="4" fill="#ff9e31"/>'],
 together:['#f4bd78','#fff4da','#a85926','<circle r="34" fill="#ffbd26"/><path fill="none" stroke="#ff842a" stroke-width="7" stroke-linecap="round" d="M0-44V-53M0 44V53M44 0H53M-44 0H-53M31 31L38 38M-31-31-38-38M-31 31-38 38M31-31 38-38"/><path fill="none" stroke="#353657" stroke-width="5" d="M-14 5Q0 24 14 5M-11-11V-3M11-11V-3"/>']
};
export function illustrate(files){
 const star='<path fill="#ffca37" d="M0-25Q3-3 19 0Q3 3 0 25Q-3 3-19 0Q-3-3 0-25"/>';
 for(const [name,[sky,paper,ink,shape]] of Object.entries(palettes)){
 const pattern=name==='steps'||name==='prep'?'<path d="M0 0H32V32" fill="none" stroke="'+ink+'" opacity=".12"/>':
 name==='journal'||name==='feedback'?'<path stroke="'+ink+'" opacity=".14" d="M0 31H32"/>':'<circle cx="5" cy="5" r="1.6" fill="'+ink+'" opacity=".16"/>';
 files['space-'+name+'.svg']=`<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="820" viewBox="0 0 1440 820" preserveAspectRatio="none">
 <defs><pattern id="p" width="32" height="32" patternUnits="userSpaceOnUse">${pattern}</pattern>
 <pattern id="motif" width="360" height="410" patternUnits="userSpaceOnUse">
 <g transform="translate(64 66) rotate(-14) scale(.45)">${shape}</g>
 <g transform="translate(242 266) rotate(14) scale(.32)">${shape}</g>
 <g transform="translate(314 128) scale(.68)">${star}</g>
 </pattern>
 <filter id="grain"><feTurbulence baseFrequency=".65" numOctaves="2" stitchTiles="stitch"/></filter></defs>
 <path fill="${sky}" d="M0 0H1440V820H0Z"/>
 <path fill="${paper}" d="M320 0H1320C1490 176 1248 320 1392 506C1504 650 1210 706 1320 820H320C114 820 86 627 159 438S526 0 320 0"/>
 <path fill="url(#p)" d="M0 0H1440V820H0Z"/>
 <path fill="url(#motif)" opacity=".22" d="M0 0H1440V820H0Z"/>
 <path d="M-20 495C52 353 264 510 200 553S62 401 36 620S203 755 231 615" fill="none" stroke="#fff6dc" stroke-width="4" stroke-dasharray="12 13" stroke-linecap="round"/>
 <g transform="translate(152 721) rotate(-23)"><circle r="37" fill="#f4bee2"/><path fill="none" stroke="#ff7627" stroke-width="9" d="M-35-10C-112 0-45 17 0 13S104 0 35-10"/></g><g transform="translate(1394 94) rotate(15) scale(.66)">${shape}</g>
 <g transform="translate(49 571)">${star}</g><g transform="translate(234 748) scale(.7)">${star}</g><g transform="translate(1405 198)">${star}</g>
 <path filter="url(#grain)" opacity=".17" d="M0 0H1440V820H0Z"/></svg>`;
 files['badge-'+name+'.svg']=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 100"><path fill="${sky}" d="M0 30Q40-9 120 13T240 25V100H0Z"/><path fill="none" stroke="#fff6d8" stroke-width="3" stroke-dasharray="7 6" d="M-5 66Q50 20 100 63T250 48"/><g transform="translate(125 49) scale(.77)">${shape}</g><g transform="translate(42 70) scale(.55)">${star}</g><g transform="translate(196 37) scale(.7)">${star}</g></svg>`;
 files['personal.css']+='\n.personal:has(.desk[data-scene="'+name+'"]){--scene:url(/space-'+name+'.svg);--stamp:url(/badge-'+name+'.svg);--sky:'+sky+';--page-tint:'+paper+'}';
 }
}
