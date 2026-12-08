const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test');
const {handler}=require('./netlify/functions/intervention.js');
const source=fs.readFileSync(require.resolve('./index.html'),'utf8').split('<script>').pop().split('if(\'serviceWorker\'')[0];
const teacher={clientContext:{user:{app_metadata:{roles:['teacher']}}}};
const payload={mode:'individual',grade:5,subject:'الرياضيات',variant:0,skills:[{lesson:'الكسور',skill:'المقارنة',value:1,total:4}]};
const call=(data=payload,ctx=teacher)=>handler({httpMethod:'POST',body:JSON.stringify(data)},ctx);
function page(){
 const sandbox={console,AbortSignal,window:{},navigator:{},fetch:()=>{throw Error('unexpected network')}};
 const context=vm.createContext(sandbox);
 vm.runInContext(source,context);const run=s=>vm.runInContext(s,context);
 run(`S=seed();load2=()=>{};render=()=>{};save=()=>{};const c=S.classes[0],s=S.subjects[0];ui.cid=c.id;ui.sub=s.id;
 c.st=Array.from({length:30},(_,i)=>({id:'s'+i,n:'تجريبي '+i}));s.n='الرياضيات';
 s.sk=[mk('الكسور',8,[['المقارنة',4],['الجمع',4]],[]),mk('الأعداد',4,[['الترتيب',4]],[])];
 function fill(mode){S.ev=[];c.st.forEach((st,j)=>s.sk.forEach((k,z)=>{if(j===29&&z===1)return;
 const r=Object.fromEntries(k.ind.map((i,h)=>[i.id,mode==='high'?4:(z===0&&((h===0&&j<12)||(h===1&&j===0))?1:3)]));
 S.ev.push({id:uid(),sid:st.id,sk:k.id,cid:c.id,r,p:pc(k,r),d:[]})}));}fill('mixed');ui.rs='s0';`);
 return {run,sandbox};
}
test('30 learners, complete denominator, threshold, rankings, reports, dashboard and invalidation',()=>{
 const {run}=page();assert.equal(run('analysis().n'),29);assert.equal(run('analysis().shared.length'),1);assert.equal(run('analysis().shared[0].value'),12);
 assert.equal(run("descriptor('individual',c.st[29])"),null);assert.equal(run("descriptor('individual',c.st[12])"),null);
 assert.equal(run("current('individual').payload.skills.length"),2);assert.equal(run("descriptor('individual',c.st[1]).payload.skills.length"),1);
 assert.match(run('vDash()'),/29 من 30/);assert.match(run('vRep()'),/الخطة العلاجية الفردية/);
 const old=run("current('class').key");run("S.ev[0].r[s.sk[0].ind[0].id]=3");assert.notEqual(run("current('class').key"),old);
 run("fill('high')");assert.equal(run('analysis().shared.length'),0);assert.equal(run('analysis().mean'),1);assert.equal(run("current('individual')"),null);
});
test('mock client, double click, delay, alternatives, changed scores and incomplete response',async()=>{
 const {run,sandbox}=page();sandbox.window.netlifyIdentity={currentUser:()=>({jwt:async()=>'test'})};let calls=0,release;
 sandbox.fetch=async(_url,opts)=>{calls++;assert.ok(!opts.body.includes('تجريبي'));return new Promise(r=>release=r)};
 const task=text=>({ok:true,json:async()=>({source:'Gemini',result:{tasks:[text]}})});
 const p=run("generate('individual')");await Promise.resolve();await new Promise(setImmediate);
 await run("generate('individual')");assert.equal(calls,1);release(task('قارن الكسرين ثم اجمعهما'));await p;assert.match(run('vRep()'),/اقترح نشاطًا بديلًا/);
 const alt=run("generate('individual')");await new Promise(setImmediate);release(task('صحح مقارنة كسرين'));await alt;assert.match(run('vRep()'),/صحح مقارنة/);
 const stale=run("generate('individual')");await new Promise(setImmediate);run('S.ev[0].r[s.sk[0].ind[0].id]=3');release(task('قديم'));await stale;assert.doesNotMatch(run('vRep()'),/قديم|صحح مقارنة/);
 const bad=run("generate('individual')");await new Promise(setImmediate);release({ok:true,json:async()=>({})});await bad;assert.match(run('vRep()'),/غير مكتملة/);
});
test('mock handler authorization, settings, provider and output contract',async()=>{
 process.env.RASED_TEACHERS_ONLY='true';process.env.GEMINI_API_KEY='mock';
 assert.equal((await call(payload,{})).statusCode,401);assert.equal((await call(payload,{clientContext:{user:{}}})).statusCode,403);
 delete process.env.GEMINI_API_KEY;assert.equal(JSON.parse((await call()).body).code,'KEY_UNAVAILABLE');process.env.GEMINI_API_KEY='mock';
 assert.equal((await call({...payload,grade:0})).statusCode,400);
 global.fetch=async()=>({ok:false,status:429});assert.equal((await call()).statusCode,429);
 global.fetch=async()=>{throw new TypeError()};assert.equal((await call()).statusCode,502);
 global.fetch=async()=>{throw new DOMException('','TimeoutError')};assert.equal((await call()).statusCode,504);
 for(const mode of ['individual','class']){
 const result=mode==='individual'?{tasks:['قارن ١/٤ و٢/٤.']}:{activities:['رتّب البطاقات مع زميل في ثلاث دقائق.'],check:'قارن كسرين.',criterion:'مقارنتان صحيحتان.'};
 global.fetch=async()=>({ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(result)}]}}]})});
 assert.deepEqual(JSON.parse((await call({...payload,mode})).body).result,result);
 }
 global.fetch=async()=>({ok:true,json:async()=>({candidates:[]})});assert.equal(JSON.parse((await call()).body).code,'INCOMPLETE');
});
