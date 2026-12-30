// Provide the illustrated views on the existing self-hosted image route.
import {readFileSync,writeFileSync} from 'node:fs';
const source=readFileSync('artwork/garden-original.svg','utf8');
const jpeg=name=>'data:image/jpeg;base64,'+readFileSync('artwork/'+name+'.jpg').toString('base64');
const extra=[
 '<view id="journal" viewBox="0 500 1000 1000"/>',
 '<view id="student" viewBox="0 1600 700 700"/>',
 '<view id="teacher" viewBox="700 1600 700 700"/>',
 '<view id="parent" viewBox="1400 1600 700 700"/>',
 '<image y="500" width="1000" height="1000" href="'+jpeg('hero')+'"/>',
 '<image y="1600" width="2100" height="700" href="'+jpeg('roles')+'"/>'
];
writeFileSync('garden.svg',source.replace('</svg>',extra.join('\n')+'\n</svg>'));
