import test from 'node:test';
import assert from 'node:assert/strict';
import {trajectory,makeCloze,checkRecall} from '../src/studio.js';

test('level flight obeys launch speed, gravity and complementary angles',()=>{
 for(let speed=10;speed<=26;speed++){
  for(let angle=10;angle<=80;angle++){
   const a=trajectory(speed,angle);
   const b=trajectory(speed,90-angle);
   assert.ok(a.range>0&&a.range<70&&a.peak>0&&a.peak<35);
   assert.ok(Math.abs(a.range-b.range)<1e-10);
   assert.ok(Math.abs(a.peak-9.81*a.time**2/8)<1e-10);
   if(angle<45)assert.ok(a.peak<b.peak);
   assert.ok(a.range<=trajectory(speed,45).range+1e-10);
  }
 }
 assert.ok(Math.abs(trajectory(20,45).range-400/9.81)<1e-10);
});
test('hide only the selected occurrence and preserve whitespace',()=>{
 assert.deepEqual(makeCloze('word and word.',8,13),{cue:'word and  ［…］ .',answer:'word'});
 assert.equal(makeCloze('abc',0,0),null);
 assert.equal(makeCloze('  abc  ',2,5),null);
 assert.equal(makeCloze('abc    ',3,6),null);
 assert.equal(makeCloze('x'.repeat(110),1,108),null);
});
test('recall compares text without grading meaning',()=>{
 assert.ok(checkRecall('  CAFÉ    au lait','cafe\u0301 au lait'));
 assert.ok(checkRecall('जल','जल'));
 assert.ok(!checkRecall('H2O','water'));
});
