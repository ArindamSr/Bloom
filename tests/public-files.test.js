import test from 'node:test';
import assert from 'node:assert/strict';
import {findings} from '../scripts/check-public-files.js';

test('private names are blocked even when the file is binary',()=>{
 for(const path of ['nested/.env.local','firebase.local.json','keys/site.pem','Bloom-Evidence/Transcript.md','sites/x/.openai/hosting.json'])
  assert.deepEqual(findings(path,Buffer.from([0,1])),['private path']);
});

test('detects key formats without returning the matched value',()=>{
 for(const prefix of ['AIza','ghp_','sk-','ya29.']){
  const sample=prefix+'Z'.repeat(35);
  const result=findings('src/mock.js',Buffer.from(sample));
  assert.equal(result.length,1);
  assert.ok(!result.join('').includes(sample));
 }
 assert.deepEqual(findings('src/client.js',Buffer.from('env.BLOOM_DATABASE_SESSION')),[]);
});
