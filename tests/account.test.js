const test=require('node:test');
const assert=require('node:assert/strict');

test('Удаление ограничено подтверждённым владельцем с недавним входом',async t=>{
 const {accountService}=await import('../server/account.mjs');
 const id='00000000-1111-2222-3333-444444444444';
 const origin='https://app.example', endpoint='https://auth.example/auth/v1';
 const env={AUTH_URL:endpoint,APP_ORIGINS:origin,PUBLIC_KEY:'public',SERVICE_ROLE_KEY:'server'};
 let valid=false,requests=[],fail=false;
 const service=accountService(env,async(url,o)=>{
  requests.push([url,o]);
  return url.endsWith('/user')?Response.json({id},{status:valid?200:401}):new Response(null,{status:fail?500:204});
 });
 await new Promise(resolve=>service.listen(0,'127.0.0.1',resolve));
 t.after(()=>service.close());
 async function send(seconds=1,who=id,site=origin){
  const payload={sub:who,amr:[{method:'otp',timestamp:Date.now()/1000-seconds}]};
  const token='header.'+Buffer.from(JSON.stringify(payload)).toString('base64url')+'.fixture';
  const res=await fetch('http://127.0.0.1:'+service.address().port+'/account',{method:'DELETE',headers:{Origin:site,Authorization:'Bearer '+token},body:'{"user":"other"}'});
  return res.status;
 }
 assert.equal(await send(1,id,'https://other.example'),403);
 assert.equal(requests.length,0);
 assert.equal(await send(),401);
 valid=true;
 assert.equal(await send(600),403);
 assert.equal(await send(1,'other'),401);
 assert.ok(requests.every(([url])=>url===endpoint+'/user'));
 fail=true;assert.equal(await send(),502);
 fail=false;assert.equal(await send(),204);
 assert.equal(requests.at(-1)[0],endpoint+'/admin/users/'+id);
 assert.equal(requests.at(-1)[1].method,'DELETE');
});
