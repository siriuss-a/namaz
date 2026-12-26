const fs=require('node:fs');
fs.mkdirSync('vendor',{recursive:true});
require('esbuild').buildSync({
 stdin:{contents:"import { AuthClient } from '@supabase/auth-js'; window.MihrabAuth=AuthClient;",resolveDir:process.cwd()},
 bundle:true,minify:true,platform:'browser',format:'iife',target:'es2020',outfile:'vendor/auth.js'
});
for(const f of ['leaflet.css','leaflet.js','images'])fs.cpSync('node_modules/leaflet/dist/'+f,'vendor/'+f,{recursive:true});
for(const [pkg,name] of [['leaflet','leaflet'],['@supabase/auth-js','auth']])
 fs.copyFileSync('node_modules/'+pkg+'/LICENSE','vendor/'+name+'-LICENSE.txt');
