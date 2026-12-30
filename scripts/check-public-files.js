import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

const blocked=/(?:^|\/)(?:\.env(?:\..*)?|[^/]+\.local\.json|[^/]+\.(?:key|pem|p12|sqlite)|[^/]*(?:service-account|firebase-adminsdk)[^/]*\.json|Bloom-Evidence[^/]*|node_modules|\.emulators|\.openai)(?:\/|$)/i;
const rules=[
 ['private key',/-----BEGIN (?:RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/],
 ['Google API key',/AIza[\w-]{35}/],
 ['OAuth token',/(?:^|[\s"'=:])(?:ya29\.|1\/\/)[\w.-]{30,}/],
 ['GitHub token',/(?:gh[pousr]_|github_pat_)[\w]{30,}/],
 ['provider key',/\bsk-[\w-]{24,}/],
 ['JWT',/\beyJ[\w-]{8,}\.[\w-]{8,}\.[\w-]{10,}/],
 ['embedded session',/BLOOM_DATABASE_SESSION["']?\s*[:=]\s*["'][^"'\n]{20,}/],
 ['credential URL',/https?:\/\/[^\s/:@]+:[^\s/@]{8,}@/]
];

export function findings(file,bytes){
 const issues=blocked.test(file)?['private path']:[];
 if(bytes.includes(0))return issues;
 const text=bytes.toString('utf8');
 for(const [label,pattern] of rules)if(pattern.test(text))issues.push(label);
 return issues;
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const paths=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
 const index=execFileSync('git',['ls-files','--stage','-z'],{encoding:'utf8'}).split('\0');
 const links=new Set(index.filter(s=>/^(120000|160000) /.test(s)).map(s=>s.slice(s.indexOf('\t')+1)));
 for(const path of paths){
  const issues=links.has(path)?['uninspected symlink or gitlink']:findings(path,readFileSync(path));
  if(issues.length){
   console.error('Check tracked file',JSON.stringify(path),issues.join(', '));
   process.exitCode=1;
  }
 }
 console.log('Checked',paths.length,'tracked paths. Binary contents and past commits are outside this check.');
}
