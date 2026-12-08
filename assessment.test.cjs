const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),test=require('node:test');
const source=fs.readFileSync(require.resolve('./index.html'),'utf8').split('<script>').pop().split('if(\'serviceWorker\'')[0];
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
 assert.match(run('vDash()'),/29 \/ 30/);assert.match(run('vRep()'),/الخطة العلاجية الفردية/);
 const old=run("current('class').key");run("S.ev[0].r[s.sk[0].ind[0].id]=3");assert.notEqual(run("current('class').key"),old);
 run("fill('high')");assert.equal(run('analysis().shared.length'),0);assert.equal(run('analysis().mean'),1);assert.equal(run("current('individual')"),null);
});
test('local plan targets assessed gaps and changes activity for the whole plan',()=>{
 const {run}=page();
 const tasks=()=>run("JSON.stringify(localPlan(current('individual')))");
 const first=tasks();assert.match(first,/المقارنة/);assert.match(first,/الجمع/);assert.doesNotMatch(first,/الترتيب/);
 run('alternateLocalPlan()');assert.notEqual(tasks(),first);
 run('openClassAnalysis()');assert.match(run('vDash()'),/أنشطة الحصة القادمة/);
});
