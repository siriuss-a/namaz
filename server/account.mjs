// Run behind an HTTPS reverse proxy. Supabase service role is server-only.
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';

export function accountService(env,request=fetch) {
 const base=env.AUTH_URL?.replace(/\/$/,'');
 if(!base?.startsWith('https://')||!env.PUBLIC_KEY||!env.SERVICE_ROLE_KEY||!env.APP_ORIGINS)throw Error('Missing Auth configuration');
 const origins=env.APP_ORIGINS.split(',').map(s=>s.trim());
 return createServer(async(req,res)=>{
  const reply=code=>{res.writeHead(code);res.end();};
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Vary','Origin');
  if(req.url!=='/account')return reply(404);
  const origin=req.headers.origin;
  if(origin&&!origins.includes(origin))return reply(403);
  if(origin)res.setHeader('Access-Control-Allow-Origin',origin);
  if(req.method==='OPTIONS'){
   res.setHeader('Access-Control-Allow-Methods','DELETE');
   res.setHeader('Access-Control-Allow-Headers','Authorization');
   return reply(204);
  }
  if(req.method!=='DELETE')return reply(405);
  const auth=req.headers.authorization;
  if(!auth||!/^Bearer [\w-]+\.[\w-]+\.[\w-]+$/.test(auth))return reply(401);
  try{
   // Authenticate the entire token with GoTrue before using any claims.
   const opts=headers=>({headers,redirect:'error',signal:AbortSignal.timeout(7000)});
   const check=await request(base+'/user',opts({apikey:env.PUBLIC_KEY,Authorization:auth}));
   if(!check.ok)return reply(check.status>=500?502:401);
   const user=await check.json();
   if(!/^[a-f0-9-]{36}$/i.test(user.id))return reply(401);
   const claims=JSON.parse(Buffer.from(auth.split('.')[1],'base64url').toString());
   if(claims.sub!==user.id)return reply(401);
   const now=Date.now()/1000;
   const recent=claims.amr?.some(a=>['oauth','otp'].includes(a.method)&&Number.isFinite(a.timestamp)&&now-a.timestamp<=300&&a.timestamp<=now+30);
   if(!recent)return reply(403);
   // No client-supplied target IDs or API paths. Hard-delete this authenticated user only.
   const secret=env.SERVICE_ROLE_KEY;
   const result=await request(base+'/admin/users/'+user.id,{
    ...opts({apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'}),
    method:'DELETE',body:JSON.stringify({should_soft_delete:false})
   });
   return reply(result.ok?204:502);
  }catch{return reply(502);}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 accountService(process.env).listen(Number(process.env.PORT||8787),'127.0.0.1');
}
