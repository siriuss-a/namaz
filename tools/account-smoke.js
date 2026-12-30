// No external requests. The bundled Auth client talks to synthetic responses.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
(async()=>{
 const b=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{});
 try{
  const p=await b.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
  p.setDefaultTimeout(12000);
  const errors=[],calls=[];
  p.on('pageerror',e=>errors.push(String(e)));
  const user={id:'11111111-2222-3333-4444-555555555555',phone:'70000000000',aud:'authenticated',app_metadata:{},user_metadata:{}};
  const session={access_token:'local-fixture',refresh_token:'no-credentials',expires_in:3600,token_type:'bearer',user};
  const config={url:'https://app.test/auth/v1',publicKey:'fixture',deleteUrl:'https://app.test/account'};
  await p.route('**/*',async r=>{
   const req=r.request(),u=new URL(req.url()),f=u.pathname;
   if(u.hostname!=='app.test')return r.abort();
   if(f.startsWith('/auth/')||f==='/account'){
    calls.push(f);
    if(f.endsWith('/authorize')){
     assert.equal(u.searchParams.get('provider'),'google');
     assert.ok(u.searchParams.get('code_challenge'));
     return r.fulfill({status:302,headers:{location:'https://app.test/index.html?code=mock-code'}});
    }
    if(f.endsWith('/token'))assert.ok(req.postDataJSON().code_verifier);
    if(f==='/account'){assert.equal(req.method(),'DELETE');assert.equal(req.headers().authorization,'Bearer local-fixture');}
    if(f.endsWith('/logout')||f==='/account')return r.fulfill({status:204});
    return r.fulfill({json:f.endsWith('/otp')?{}:f.endsWith('/user')?user:session});
   }
   const file=path.join(__dirname,'..',f);
   if(!fs.existsSync(file)||fs.statSync(file).isDirectory())return r.abort();
   if(f==='/app.js')return r.fulfill({contentType:'text/javascript',body:fs.readFileSync(file,'utf8').replace('auth: null','auth: '+JSON.stringify(config))});
   return r.fulfill({path:file});
  });
  await p.addInitScript(()=>location.origin==='https://app.test'&&localStorage.setItem('namaz_v1',JSON.stringify({onboarded:true,agreements:{v:'2.8.1'},seenV:'2.8.11',tourDone:1})));
  await p.goto('https://app.test/index.html');
  const profile=async()=>{await p.evaluate(()=>go('profile'));await p.click('[data-a="account"]');};
  await profile();
  await p.fill('#authPhone','123');
  await p.click('#authSend');assert.equal(calls.length,0);
  await p.fill('#authPhone','+7 000 000 00 00');
  await p.click('#authSend');await p.fill('#authCode','123456');
  await p.click('#authVerify');await p.waitForFunction(()=>accountUser?.phone==='70000000000');
  await profile();await p.click('#authOut');await p.waitForFunction(()=>!accountUser);
  await profile();await p.click('#authGoogle');await p.waitForURL(/index.html\?code=|index.html$/);
  await p.waitForFunction(()=>!!accountUser);
  await profile();await p.click('#authRemove');assert.ok(!calls.includes('/account'));
  await p.click('#authRemove');await p.waitForFunction(()=>!accountUser);
  assert.ok(calls.includes('/auth/v1/token')&&calls.includes('/account'));
  assert.deepEqual(errors,[]);console.log('OK',calls);
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
