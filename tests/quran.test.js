const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('node:fs').readFileSync('js/quran.js','utf8');
const ctx={esc:s=>s, setTimeout:()=>{}, document:{getElementById:()=>null}};
vm.runInNewContext(source.slice(source.indexOf('const AR_D='),source.indexOf('function qIndex()')),ctx);
const verse={verse_key:'2:1',text_uthmani_tajweed:'<tajweed class=ghunnah>نّ</tajweed> <span class=end>١</span>'};
test('Таджвид сохраняет знаки и отклоняет чужой аят или постороннюю разметку',()=>{
 assert.equal(ctx.qColored(verse,2,1),'<i class=tg>نّ</i>');
 assert.throws(()=>ctx.qColored(verse,1,1));
 for(const fragment of ['<img onerror=alert()>','<tajweed class=unknown>','<tajweed class=slnt>','</tajweed>']){
   assert.throws(()=>ctx.qColored({...verse,text_uthmani_tajweed:fragment+verse.text_uthmani_tajweed},2,1));
 }
});
test('Запоздавший ответ не заменяет разметку выбранной суры',async()=>{
 vm.runInNewContext('const QC={1:{a:[[]]},2:{a:[[]]}};let qN=2;',ctx);
 let finish;
 ctx.qRemote=()=>new Promise(resolve=>{finish=resolve;});
 ctx.qRequest(1);
 const first=finish;
 ctx.qRequest(2);
 finish({verses:[verse]});
 await new Promise(resolve=>setImmediate(resolve));
 first({verses:[{...verse,verse_key:'1:1'}]});
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(vm.runInNewContext('qLive.n',ctx),2);
 assert.equal(vm.runInNewContext('qLive.rows[0]',ctx),'<i class=tg>نّ</i>');
});
test('Запасной запрос таджвида проверяет страницу и номер аята',async()=>{
 const isolated={esc:s=>s, S:{q:{tj:true}}, navigator:{onLine:true}};
 vm.runInNewContext(source.slice(source.indexOf('const AR_D='),source.indexOf('function qIndex()'))+';const QC={2:{a:[[]]}};',isolated);
 const paths=[];
 isolated.qRemote=async path=>{
   paths.push(path);
   if(path.startsWith('quran/')) throw Error('network');
   return {verses:[verse],pagination:{current_page:1,total_records:1}};
 };
 const rows=await isolated.qFetchColors(2,null);
 assert.equal(rows[0],'<i class=tg>نّ</i>');
 assert.match(paths[1],/^verses\/by_chapter\/2\?/);
 isolated.qRemote=async()=>({verses:[{...verse,verse_key:'2:2'}],pagination:{current_page:1,total_records:1}});
 await assert.rejects(isolated.qFetchColors(2,null),/Verse key/);
});
