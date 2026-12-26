const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const sandbox={location:{hostname:'127.0.0.1'},document:{addEventListener(){}},S:{sound:false}};
vm.runInNewContext(fs.readFileSync('js/sound.js','utf8')+';this.keys=Object.keys(uiTones)',sandbox);
test('У каждого отклика плавные края, ограниченный пик и нет тишины вместо сигнала',()=>{
 for(const rate of [44100,48000])for(const key of sandbox.keys){
  const buf=sandbox.uiSamples(key,rate);
  assert.ok(buf.length<rate*.15);
  assert.equal(Math.abs(buf[0]),0);
  assert.ok(Math.abs(buf.at(-1))<1e-6);
  const peak=Math.max(...buf.map(Math.abs));
  assert.ok(peak>.05&&peak<.13,key);
 }
});
test('Отключение не создаёт аудиоконтекст и останавливает все голоса',()=>{
 let active=0,opened=0;
 sandbox.window={AudioContext:class {
  constructor(){opened++;this.state='running';this.sampleRate=48000;}
  createBuffer(_,n){return {getChannelData:()=>new Float32Array(n)};}
  createBufferSource(){return {connect(){},disconnect(){},start(){active++;},stop(){active--;}};}
 }};
 sandbox.snd('tap');assert.equal(opened,0);
 sandbox.S.sound=true;
 for(let i=0;i<30;i++)sandbox.snd('bead');
 assert.equal(active,3);
 sandbox.S.sound=false;sandbox.stopUI();sandbox.snd('tap');
 assert.equal(active,0);
});
