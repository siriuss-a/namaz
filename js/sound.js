const GHS=location.hostname.endsWith('github.io')||location.hostname==='127.0.0.1'||location.protocol==='file:'||!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform())?'':'https://siriuss-a.github.io/namaz/';
// Original dry UI sounds. Duration (ms), resonance (Hz), peak, air mix.
const uiTones={
 tap:[44,690,.11,.08], select:[39,790,.085,.06], bead:[54,540,.095,.105],
 toggle:[60,830,.12,.07], toggleOff:[60,580,.106,.07],
 pop:[82,510,.106,.18], close:[76,420,.09,.18],
 swipeIn:[122,740,.065,1], swipeOut:[116,580,.059,1],
 mark2:[72,760,.12,.06], mark:[96,850,.118,.04],
 done:[124,940,.125,.035], ok:[104,895,.116,.04], all:[146,995,.119,.036],
 warn:[86,365,.125,.16]
};
function uiSamples(key,rate){
 const [ms,hz,level,air]=uiTones[key], out=new Float32Array(Math.ceil(rate*ms/1000));
 let seed=127, slow=0, fast=0, phase=0, peak=0;
 for(let i=0;i<out.length;i++){
  const t=i/(out.length-1);
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;
  const noise=seed/2147483648-1;
  const band=2*Math.PI*hz*(key==='swipeIn'?.65+t:1.55-t)/rate;
  slow+=(noise-slow)*Math.min(.95,band*.55);
  fast+=(noise-fast)*Math.min(.98,band*2.7);
  phase+=2*Math.PI*hz*(1+.44*Math.exp(-t*14))/rate;
  const body=Math.sin(phase)+.28*Math.sin(phase*1.78)*Math.exp(-t*6);
  const envelope=air===1?Math.sin(Math.PI*t)**2:(1-Math.exp(-t*44))*Math.exp(-5*t)*(1-t);
  out[i]=envelope*((1-air)*body+air*(fast-slow)*2);
  peak=Math.max(peak,Math.abs(out[i]));
 }
 for(let i=0;i<out.length;i++)out[i]*=level/peak;
 return out;
}
let uiAudio=null;
const uiCache=new Map(), uiVoices=new Set();
function stopUI(){
 for(const src of uiVoices){src.stop();src.disconnect();}
 uiVoices.clear();
}
function unlockAudio(){
 if(!S.sound||document.hidden)return;
 try{
  if(!uiAudio||uiAudio.state==='closed'){
   const Context=window.AudioContext||window.webkitAudioContext;
   if(!Context)return;
   uiAudio=new Context({latencyHint:'interactive'});
   uiCache.clear();
  }
  if(uiAudio.state!=='running')uiAudio.resume().catch(()=>{});
 }catch(e){ /* Web Audio optional */ }
}
for(const ev of ['touchend','pointerup','keydown','click'])document.addEventListener(ev,unlockAudio,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopUI();});
function snd(key){
 if(!S.sound||document.hidden)return;
 if(key==='drop')key='ok';
 if(!uiTones[key])return;
 try{
  unlockAudio();
  const c=uiAudio;
  if(!c||c.state!=='running')return;
  if(!uiCache.has(key)){
   const samples=uiSamples(key,c.sampleRate);
   const b=c.createBuffer(1,samples.length,c.sampleRate);
   b.getChannelData(0).set(samples);
   uiCache.set(key,b);
  }
  const src=c.createBufferSource();
  src.buffer=uiCache.get(key);
  if(uiVoices.size>=3){const oldest=uiVoices.values().next().value; oldest.stop();uiVoices.delete(oldest);}
  src.connect(c.destination);
  src.onended=()=>{uiVoices.delete(src);src.disconnect();};
  src.start();uiVoices.add(src);
 }catch(e){ /* Never interrupt navigation for optional audio. */ }
}
function hap(k){ if(!S.vibro) return; try{
  if(tgv('6.1')){ if(k==='select') tg.HapticFeedback.selectionChanged(); else if(k==='ok') tg.HapticFeedback.notificationOccurred('success'); else if(k==='warn') tg.HapticFeedback.notificationOccurred('warning'); else tg.HapticFeedback.impactOccurred(k||'light'); return; }
  if(navigator.vibrate) navigator.vibrate(k==='ok'?[14,50,14]:k==='heavy'?28:k==='medium'?16:k==='warn'?[30,40,30]:8);
}catch(e){} }

