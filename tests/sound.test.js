const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const sandbox={atob,document:{addEventListener(){}},S:{sound:false}};
vm.runInNewContext(fs.readFileSync('js/sound.js','utf8')+';this.kit=PICK;this.files=uiRecordings',sandbox);
test('У всех событий исходного набора есть встроенные MP3 и допустимая громкость',()=>{
 const used=new Set();
 for(const [names,volume] of Object.values(sandbox.kit)){
  assert.ok(volume>0&&volume<=1);
  for(const name of [].concat(names)){
   used.add(name);
   const b=Buffer.from(sandbox.files[name],'base64');
   assert.ok(b.length>500&&(b.toString('ascii',0,3)==='ID3'||b[0]===255),name);
  }
 }
 assert.equal(used.size,14);
 assert.equal(sandbox.kit.bead,undefined);
 assert.deepEqual(Object.keys(sandbox.files).sort(),[...used].sort());
});
test('Отключение блокирует отложенные звуки, одновременно играют максимум три',async()=>{
 let active=0,opened=0,decoded=0;
 sandbox.window={AudioContext:class {
  constructor(){opened++;this.state='running';}
  async decodeAudioData(bytes){decoded++;return bytes;}
  createGain(){return {gain:{},connect(){},disconnect(){}};}
  createBufferSource(){return {playbackRate:{},connect(){},disconnect(){},start(){active++;},stop(){active--;}};}
 }};
 await sandbox.snd('tap');assert.equal(opened,0);
 sandbox.S.sound=true;
 const pending=sandbox.snd('tap');
 sandbox.stopUI();await pending;assert.equal(active,0);
 await sandbox.snd('bead');assert.equal(active,0);
 for(let i=0;i<30;i++)await sandbox.snd('tap');
 assert.equal(decoded,14);assert.equal(active,3);
 sandbox.S.sound=false;sandbox.stopUI();await sandbox.snd('tap');
 assert.equal(active,0);
});
