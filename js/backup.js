// Password and CryptoKey remain in this session only. Never include location, identity or consents.
const backupFields=['log','seriesAfter','exOn','exFrom','tasbih','zk','fast','qada','ach','qBm','q','kh','khatm'];
const backupLimit=8*1024*1024;
async function backupKey(pass,salt){
 const base=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function backupZip(bytes,unzip){
 const input=new Blob([bytes]).stream().pipeThrough(unzip?new DecompressionStream('gzip'):new CompressionStream('gzip'));
 const reader=input.getReader(),blocks=[];let total=0;
 for(;;){
  const {done,value}=await reader.read();if(done)break;
  total+=value.length;
  if(total>backupLimit){await reader.cancel();throw Error('size');}
  blocks.push(value);
 }
 return new Uint8Array(await new Blob(blocks).arrayBuffer());
}
async function sealProgress(state,pass){
 if(pass.length<12)throw Error('password');
 const data={};
 for(const k of backupFields)if(state[k]!==undefined)data[k]=state[k];
 const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const raw=new TextEncoder().encode(JSON.stringify({version:1,saved:Date.now(),data}));
 if(raw.length>backupLimit)throw Error('size');
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv},await backupKey(pass,salt),await backupZip(raw,false));
 const bytes=new Uint8Array(await new Blob([salt,iv,encrypted]).arrayBuffer());
 let text='';
 for(let i=0;i<bytes.length;i+=16000)text+=String.fromCharCode(...bytes.subarray(i,i+16000));
 return 'MIHRAB1.'+btoa(text);
}
async function openProgress(code,pass){
 if(!code.startsWith('MIHRAB1.')||code.length>backupLimit*2)throw Error('format');
 const bytes=Uint8Array.from(atob(code.slice(8)),c=>c.charCodeAt(0));
 const decrypted=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(16,28)},await backupKey(pass,bytes.slice(0,16)),bytes.slice(28));
 const doc=JSON.parse(new TextDecoder().decode(await backupZip(decrypted,true)),(k,v)=>{
  if(['__proto__','constructor','prototype'].includes(k))throw Error('unsafe');
  return v;
 });
 if(doc.version!==1||!doc.data?.log||!Array.isArray(doc.data.tasbih?.custom)||Object.keys(doc.data).some(k=>!backupFields.includes(k)))throw Error('format');
 return doc;
}
function backupSheet(){
 sheet(`<h2 class="h1">Резервная копия</h2>
 <p>Для смены телефона сохраните файл и откройте его на новом устройстве. В копии будут намазы, зикры, тасбих, посты и прогресс чтения. Координаты в неё не входят.</p>
 <p class="muted">Пароль от 12 символов. Восстановить его нельзя. Используйте только свою копию.</p>
 <input id="vaultPass" class="inp" type="password" placeholder="Пароль копии" autocomplete="off" aria-label="Пароль копии">
 <button class="btn gold" id="vaultMake" style="margin:12px 0">Создать копию</button>
 ${tgv('6.9')&&tg.CloudStorage?'<button class="btn ghost" id="vaultLegacy">Получить прежнюю копию из Telegram</button><p class="muted">Только чтение по вашему запросу. Укажите пароль для шифрования полученной копии. Старые данные не удаляются.</p>':''}
 <a id="vaultSave" hidden class="gold">Скачать файл Mihrab</a>
 <p><label>Открыть файл с другого устройства<input id="vaultFile" type="file" style="width:100%;margin-top:8px"></label></p>
 <textarea id="vaultCode" class="inp" rows="2" placeholder="Или вставьте код копии" aria-label="Код копии"></textarea>
 <button class="btn ghost" id="vaultRestore">Проверить и восстановить</button>
 <p role="status" id="vaultStatus" class="muted"></p><button class="btn ghost" hidden id="vaultConfirm" style="display:none">Заменить текущий прогресс</button>
 <details style="margin-top:16px"><summary>Управление серией</summary><button class="btn ghost" style="margin-top:16px" id="seriesReset">Начать новую серию со следующего дня</button>
 <button class="btn ghost" id="seriesConfirm" style="display:none">Обнулить серию и рекорд, сохранить журнал</button></details>`);
 document.getElementById('seriesReset').onclick=()=>{document.getElementById('seriesConfirm').style.display='';};
 document.getElementById('seriesConfirm').onclick=()=>{S.seriesAfter=pday().key;save();closeSheet();render();toast('Журнал сохранён. Новая серия начнётся завтра');};
 const el=id=>document.getElementById('vault'+id);
 const pwd=el('Pass'),code=el('Code'),status=el('Status'),link=el('Save'),confirm=el('Confirm'),file=el('File');
 let pending=null,busy=false;
 const reset=()=>{pending=null;confirm.hidden=true;confirm.style.display='none';link.hidden=true;link.removeAttribute('href');status.textContent='';};
 code.oninput=pwd.oninput=reset;
 file.onchange=async()=>{reset();code.value='';const f=file.files[0];if(!f)return;
  if(f.size>backupLimit*2){status.textContent='Файл слишком большой';return;}
  try{code.value=await f.text();}catch(e){status.textContent='Не удалось прочитать файл';}};
 async function run(make,legacy=false){
  if(busy)return;reset();
  if(pwd.value.length<12){status.textContent='Нужно не менее 12 символов';return;}
  busy=true;status.textContent='Обработка на устройстве…';
  try{
   if(make){
    const pass=pwd.value;const value=await sealProgress(legacy?await readPreviousProgress(tg.CloudStorage):S,pass);
    link.download='Mihrab-'+new Date().toISOString().slice(0,10)+'.mihrab';
    link.href='data:application/octet-stream;base64,'+btoa(value);link.hidden=false;code.value=value;
    status.textContent='Скачайте файл или скопируйте код в надёжное место. Он не отправлен на сервер.';
   }else{
    const before=JSON.stringify(S);const doc=await openProgress(code.value.trim(),pwd.value);
    pending={before,doc};status.textContent='Копия от '+new Date(doc.saved).toLocaleString('ru-RU')+'. Дней в журнале: '+Object.keys(doc.data.log).length+'. Все текущие записи будут заменены. Сохраните их отдельно.';
    confirm.hidden=false;confirm.style.display='';
   }
  }catch(e){status.textContent=legacy?'Не удалось получить целую копию Telegram. Прогресс не изменён.':make?'Не удалось создать копию. Проверьте поддержку шифрования и сжатия.':'Проверьте пароль и код копии. Данные не изменены.';}
  finally{busy=false;pwd.value='';}
 }
 if(el('Legacy'))el('Legacy').onclick=()=>run(true,true);
 el('Make').onclick=()=>run(true);el('Restore').onclick=()=>run(false);
 confirm.onclick=()=>{
  if(!pending)return;
  if(JSON.stringify(S)!==pending.before){reset();status.textContent='Прогресс изменился. Проверьте копию повторно.';return;}
  try{
   const next=clone(S);for(const k of backupFields)delete next[k];
   const restored=migrate({...next,...pending.doc.data,updated:Date.now(),logT:{},fastT:{}});
   localStorage.setItem(KEY,JSON.stringify(restored));S=restored;
  }catch(e){status.textContent='Не удалось записать копию. Исходные данные сохранены.';return;}
  reset();closeSheet();render();toast('Прогресс восстановлен');
 };
}
// One-way migration: read only on explicit request. No writes or deletion on Telegram.
async function readPreviousProgress(store){
 const read=keys=>new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('timeout')),12000);
  store.getItems(keys,(err,value)=>{clearTimeout(timer);if(err||!value)reject(Error('storage'));else resolve(value);});
 });
 const meta=await read(['nz2_n','namaz_v1']);
 let raw=meta.namaz_v1;
 if(meta.nz2_n){
  const {n,len}=JSON.parse(meta.nz2_n);
  if(!Number.isInteger(n)||n<1||n>1023)throw Error('format');
  const keys=Array.from({length:n},(_,i)=>'nz2_'+i);
  const items=await read(keys);
  if(keys.some(k=>!items[k]))throw Error('incomplete');
  raw=keys.map(k=>items[k]).join('');
  if(raw.length!==len)throw Error('incomplete');
 }
 if(!raw)throw Error('empty');
 const state=JSON.parse(raw);
 if(!state.log||!state.tasbih)throw Error('format');
 return state;
}
