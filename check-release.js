// Offline preflight. Never prints configuration values or attempts a connection.
import {getPolicy,releaseHtml,targetOrigin} from './release.js';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export function findings(env){
  const problems=[];
  const test=(name,fn)=>{try{if(!fn())problems.push(name)}catch{problems.push(name)}};
  test('Separate public Sites and HTTPS app origins',()=>targetOrigin(env.BLOOM_SITE_ORIGIN)!==targetOrigin(env.BLOOM_ORIGIN));
  test('Reviewed app destination for the Sites link',()=>env.BLOOM_REVIEWED_APP_ORIGIN&&env.BLOOM_REVIEWED_APP_ORIGIN===env.BLOOM_ORIGIN);
  test('Operator, public support contact and reviewed notice fingerprint',()=>getPolicy(env));
  test('Community runtime and private upstream port',()=>env.BLOOM_RUNTIME==='community'&&Number.isInteger(+env.BLOOM_UPSTREAM_PORT)&&+env.BLOOM_UPSTREAM_PORT>=1024&&+env.BLOOM_UPSTREAM_PORT<=65535);
  test('Pinned Firebase app settings',()=>env.BLOOM_PROJECT_ID==='learning-journey-93f5f'&&env.BLOOM_AUTH_DOMAIN===env.BLOOM_PROJECT_ID+'.firebaseapp.com'&&env.BLOOM_APP_ID&&env.BLOOM_API_KEY&&
    ['https://learning-journey-93f5f-default-rtdb.asia-southeast1.firebasedatabase.app','https://learning-journey-93f5f.asia-southeast1.firebasedatabase.app'].includes(env.BLOOM_DATABASE_URL));
  test('Remove Firebase emulator or override settings',()=>!Object.keys(env).some(k=>k.endsWith('_EMULATOR_HOST')||k==='FIREBASE_CONFIG'));
  test('Release sign-in template',()=>releaseHtml().includes('href="/notice"'));
  return problems;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const problems=findings(process.env);
  for(const problem of problems)console.log('PENDING  '+problem);
  if(problems.length)process.exitCode=1;
  else console.log('Local configuration shape checked. External approvals, reviewer assignments, hosting and live service checks remain separate.');
}
