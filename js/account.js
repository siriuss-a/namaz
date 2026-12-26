// Device journal and authentication deliberately use separate stores.
// No marks, personal dhikr, location, or backup keys are sent to Auth.
const sessionKey='mihrab.auth.v1';
const nativeReturn='io.github.siriussa.mihrab://auth/callback';
let authClient=null,accountUser=null,accountBusy=false;
function accountRow(){
 const label=accountUser?(accountUser.email||accountUser.phone||'Аккаунт Mihrab'):'Войти в Mihrab';
 return `<button class="card between tap" data-a="account" style="text-align:left;width:100%;margin-top:16px;gap:14px">
 <span class="ico">${ic('user',23)}</span><span class="col" style="flex:1;min-width:0;gap:4px">
 <b style="overflow-wrap:anywhere">${esc(label)}</b><span class="muted" style="font-size:13px">${accountUser?'Управление аккаунтом':'Google или номер телефона'}</span>
 </span>${ic('chev',16)}</button>`;
}
function refreshIdentity(user){
 accountUser=user||null;
 const row=document.querySelector('[data-a="account"]');
 if(row)row.outerHTML=accountRow();
}
async function authReturn(value){
 const url=new URL(value);
 if(NATIVE&&(url.protocol!=='io.github.siriussa.mihrab:'||url.host!=='auth'||url.pathname!=='/callback'))return;
 const code=url.searchParams.get('code');
 if(!code&&!url.searchParams.has('error'))return;
 if(!NATIVE){
  for(const key of ['code','error','error_code','error_description'])url.searchParams.delete(key);
  history.replaceState(null,'',url);
 }
 try{
  if(!code)throw Error('cancelled');
  const {data,error}=await authClient.exchangeCodeForSession(code);
  if(error||!data.session)throw Error('oauth');
  refreshIdentity(data.session.user);
  toast('Вход выполнен');
 }catch(e){toast('Вход через Google не завершён');}
}
async function initAccounts(){
 const cfg=CONFIG.auth;
 if(!cfg||!cfg.url||!cfg.publicKey||!cfg.deleteUrl||!window.MihrabAuth)return;
 try{
  if([cfg.url,cfg.deleteUrl].some(s=>new URL(s).protocol!=='https:'))return;
  authClient=new window.MihrabAuth({url:cfg.url,headers:{apikey:cfg.publicKey},
   storageKey:sessionKey,flowType:'pkce',detectSessionInUrl:false,persistSession:true,autoRefreshToken:true});
  authClient.onAuthStateChange((_event,session)=>refreshIdentity(session?.user));
  if(NATIVE){
   const app=NP('App');
   if(app){
    await app.addListener('appUrlOpen',e=>authReturn(e.url));
    const launch=await app.getLaunchUrl();
    if(launch?.url)await authReturn(launch.url);
   }
  }else await authReturn(location.href);
 }catch(e){authClient=null;toast('Сервис аккаунтов недоступен');}
}
function accountSheet(){
 const logged=!!accountUser;
 const notice='<p class="muted">Журнал хранится отдельно на устройстве. Вход не синхронизирует его. Выход и удаление аккаунта не стирают местные отметки.</p>';
 const googleUnavailable=!!tg;
 sheet(`<div class="accountForm">
 <h2 class="h1">${logged?'Аккаунт Mihrab':'Вход в Mihrab'}</h2>
 ${logged?`<b style="overflow-wrap:anywhere">${esc(accountUser.email||accountUser.phone||'Mihrab')}</b>${notice}
 <button class="btn ghost" id="authOut">Выйти из аккаунта</button>
 <button class="btn ghost danger" id="authRemove">Удалить аккаунт</button>`:
 `${notice}<p>При первом входе создаётся аккаунт. Регистрация необязательна.</p>
 ${authClient?'':'<p class="muted">Сервис входа пока не подключён. Все функции журнала доступны без регистрации.</p>'}
 ${googleUnavailable?'<p>Для входа через Google откройте Mihrab в обычном браузере или в Android-приложении.</p>':'<button class="btn gold" id="authGoogle">Войти через Google</button>'}
 <label for="authPhone">Номер телефона</label><input id="authPhone" class="inp" type="tel" autocomplete="tel" placeholder="+7 900 000 00 00" maxlength="24">
 <button class="btn ghost" id="authSend">Получить код по SMS</button>
 <div id="authCodeBox" hidden><label for="authCode">Код из SMS</label><input id="authCode" class="inp" inputmode="numeric" autocomplete="one-time-code" maxlength="10">
 <button class="btn gold" id="authVerify">Подтвердить вход</button></div>
 <button class="btn ghost" data-a="closeSheet">Продолжить без входа</button>`}
 <p id="authStatus" role="status" aria-live="polite"></p>
 <button class="btn ghost" data-a="doc" data-v="delete.html">Как удалить данные</button></div>`);
 const by=id=>document.getElementById('auth'+id),status=by('Status'),form=status.parentElement;
 const buttons=[...form.querySelectorAll('button[id^="auth"],input')];
 function lock(busy){for(const b of buttons)b.disabled=busy||!authClient;}
 lock(false);
 let sentPhone='',sentTime=0;
 function bind(id,fn){
  const button=by(id);if(!button)return;
  button.onclick=async()=>{
   if(accountBusy||!authClient)return;
   accountBusy=true;lock(true);status.textContent='Подождите…';
   try{await fn();}
   catch(e){status.textContent=e.status===429?'Слишком много попыток. Попробуйте позже.':'Не удалось выполнить запрос. Проверьте соединение и повторите.';}
   finally{accountBusy=false;lock(false);}
  };
 }
 bind('Google',async()=>{
  const redirectTo=NATIVE?nativeReturn:location.origin+location.pathname;
  const {data,error}=await authClient.signInWithOAuth({provider:'google',options:{redirectTo,skipBrowserRedirect:true,queryParams:{prompt:'select_account'}}});
  if(error||!data.url)throw error||Error('redirect');
  if(NATIVE){await NP('Browser').open({url:data.url});if(form.isConnected)closeSheet();}
  else location.assign(data.url);
 });
 bind('Send',async()=>{
  const phone=by('Phone').value.replace(/[\s()-]/g,'');
  if(!/^\+[1-9]\d{7,14}$/.test(phone)){status.textContent='Введите номер с кодом страны, начиная с +.';return;}
  if(Date.now()-sentTime<60000){status.textContent='Повторная отправка через минуту.';return;}
  const {error}=await authClient.signInWithOtp({phone,options:{shouldCreateUser:true,channel:'sms'}});
  if(error)throw error;
  if(!form.isConnected)return;
  sentPhone=phone;sentTime=Date.now();by('CodeBox').hidden=false;
  status.textContent='Введите код для номера '+phone;
 });
 bind('Verify',async()=>{
  const token=by('Code').value.trim();
  if(sentPhone!==by('Phone').value.replace(/[\s()-]/g,'')||!sentPhone){status.textContent='Запросите код для указанного номера.';return;}
  if(!/^\d{4,10}$/.test(token)){status.textContent='Введите цифровой код из SMS.';return;}
  const {data,error}=await authClient.verifyOtp({phone:sentPhone,token,type:'sms'});
  if(error||!data.session){status.textContent='Код неверный или устарел.';return;}
  refreshIdentity(data.session.user);if(form.isConnected)closeSheet();toast('Вход выполнен');
 });
 bind('Out',async()=>{
  const {error}=await authClient.signOut({scope:'local'});
  if(error)throw error;
  refreshIdentity(null);if(form.isConnected)closeSheet();toast('Вы вышли из Mihrab');
 });
 const subject=accountUser?.id;
 bind('Remove',async()=>{
  if(by('Remove').dataset.confirm!=='yes'){
   by('Remove').dataset.confirm='yes';
   by('Remove').textContent='Удалить мой аккаунт навсегда';
   status.textContent='Учётная запись и доступ через неё будут удалены без возможности отмены. Личные файлы и журнал останутся на устройстве. Для отмены закройте окно.';
   return;
  }
  const {data:{session}}=await authClient.getSession();
  if(!session||session.user.id!==subject)throw Error('session');
  const response=await fetch(CONFIG.auth.deleteUrl,{method:'DELETE',headers:{Authorization:'Bearer '+session.access_token},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});
  if(response.status===403){status.textContent='Для удаления выйдите и войдите повторно. Затем подтвердите удаление в течение пяти минут.';return;}
  if(response.status!==204)throw Error('delete');
  try{await authClient.signOut({scope:'local'});}catch(e){/* session revoked by deletion */}
  localStorage.removeItem(sessionKey);refreshIdentity(null);
  if(form.isConnected)closeSheet();toast('Аккаунт удалён. Журнал остался на устройстве.');
 });
}
