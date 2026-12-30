import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:net';
import {setTimeout as wait} from 'node:timers/promises';

const google=process.argv.includes('--google')?await import('../google-local.js'):null;
if(google){
  google.loadWebSettings(process.env);
  google.loadTestAdmin(process.env);
  google.validateSettings(process.env);
}
const jar='.emulators/firebase-database-emulator-v4.11.2.jar';
const expected='b70d99344caf17c98b6f910fa8f6edf32a7c016cb1035e8915f70d38901eb97f';
if(createHash('sha256').update(readFileSync(jar)).digest('hex')!==expected)throw Error('Unexpected emulator binary');
const host='127.0.0.1';
const probe=createServer().listen(0,host);
await once(probe,'listening');
const port=probe.address().port;
probe.close();
await once(probe,'close');
const emulator=spawn('java',['-jar',jar,'--host',host,'--port',String(port)],{windowsHide:true});
let logs='';
for(const stream of [emulator.stderr,emulator.stdout])stream.on('data',chunk=>logs+=chunk);
try {
  for(let i=0;!logs.includes('listening at') && !logs.includes('Listening at');i++){
    if(i>150||emulator.exitCode!==null)throw Error(logs);
    await wait(100);
  }
  if(google){
    const close=await google.startGoogleLocal(port,process.argv.includes('--open'));
    try{await Promise.race([once(emulator,'exit'),once(process,'SIGINT'),once(process,'SIGTERM')])}
    finally{await close()}
  }else if(process.argv.includes('--lab')){
    const {labServer}=await import('../lab.js');
    const server=await labServer(port);
    server.listen(48324,host);
    await once(server,'listening');
    console.log('Bloom emulator workspace at http://127.0.0.1:48324');
    await Promise.race([once(emulator,'exit'),once(process,'SIGINT'),once(process,'SIGTERM')]);
    server.close();
  }else{
  const args=process.argv.includes('--sdk')?['--test','--test-timeout=75000','tests/admin.test.js']:
    process.argv.includes('--release-ui')?['tests/browser.js','--connected','--release-ui']:
    process.argv.includes('--open')?['tests/browser.js','--connected','--open']:
    process.argv.includes('--connected')?['tests/browser.js','--connected']:
    process.argv.includes('--browser')?['tests/browser.js','--lab']:['--test','--test-timeout=30000','tests/rules.test.js','tests/community.test.js'];
  const tests=spawn(process.execPath,args,{
    stdio:'inherit',timeout:90000,env:{...process.env,FIREBASE_DATABASE_EMULATOR_HOST:host+':'+port,
    HTTP_PROXY:'',HTTPS_PROXY:'',ALL_PROXY:'',NO_PROXY:'127.0.0.1,localhost'}});
  process.exitCode=(await once(tests,'exit'))[0]??1;
  }
} finally {emulator.kill()}
