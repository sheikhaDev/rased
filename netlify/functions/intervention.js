// Netlify verifies Identity JWTs before populating clientContext.user.
// Only deploy with Gemini enabled on a restricted, adult teacher site.
const subjects = ['تقنية المعلومات','اللغة العربية','الرياضيات','العلوم','اللغة الإنجليزية','الدراسات الاجتماعية','التربية الإسلامية'];
const catalog = [['Microsoft Word','إنشاء جدول'],['Microsoft Word','إضافة صفوف وأعمدة'],['Microsoft Word','تنسيق الحدود والتظليل'],['Microsoft Word','حفظ المستند']];
const fields = ['goal','guide','task','time','criterion','alternative'];
const reply = (statusCode,data) => ({statusCode,headers:{'Content-Type':'application/json','Cache-Control':'no-store'},body:JSON.stringify(data)});
exports.handler = async (event,context) => {
  if(event.httpMethod !== 'POST') return reply(405,{});
  if(!process.env.GEMINI_API_KEY || process.env.RASED_TEACHERS_ONLY !== 'true') return reply(503,{});
  if(!context.clientContext?.user?.app_metadata?.roles?.includes('teacher')) return reply(403,{});
  if((event.body||'').length>1500) return reply(400,{});
  try {
    const {grade,subject,skill,score,max,history,variant}=JSON.parse(event.body);
    const bounded=(n,a,b)=>Number.isInteger(n)&&n>=a&&n<=b;
    if(!bounded(grade,1,12)||!bounded(subject,0,subjects.length-1)||!bounded(skill,0,catalog.length-1)||!bounded(max,1,100)||!bounded(score,0,max)||!bounded(variant,0,10000)||!Array.isArray(history)||history.length>5||!history.every(n=>bounded(n,0,100))) return reply(400,{});
    const [lesson,target]=catalog[skill];
    const data={grade,subject:subjects[subject],lesson,target,score,max,level:score/max<0.5?'يحتاج متابعة':'في طور الإتقان',previousPercentages:history,approach:['نمذجة ثم تطبيق','تصحيح مثال فيه خطأ','مقارنة نموذجين ثم تطبيق','تطبيق مستقل على مثال جديد'][variant%4],variation:variant};
    const model=process.env.GEMINI_MODEL||'gemini-2.5-flash';
    const res=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+encodeURIComponent(model)+':generateContent',{method:'POST',signal:AbortSignal.timeout(7500),headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},body:JSON.stringify({systemInstruction:{parts:[{text:'أنت مساعد لمعلم. اقترح تدخلا عمليا عربيا لمهارة واحدة، في دقيقة إلى ثلاث، يناسب الصف والدرجة ومسار المحاولات. لا تخمن سبب التعثر. استخدم نوع النشاط المحدد. لكل بند جملة عملية قصيرة. goal هدف، guide توجيه للمعلم، task مهمة تخاطب الطالب مع مثال محدد، time زمن، criterion معيار يمكن ملاحظته وقياسه، alternative نشاط مختلف عند استمرار الصعوبة.'}]},contents:[{role:'user',parts:[{text:JSON.stringify(data)}]}],generationConfig:{responseMimeType:'application/json',responseSchema:{type:'OBJECT',properties:Object.fromEntries(fields.map(f=>[f,{type:'STRING'}])),required:fields}}})});
    if(!res.ok) return reply(503,{});
    const body=await res.json();const plan=JSON.parse(body.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('')||'{}');
    if(!fields.every(f=>typeof plan[f]==='string'&&plan[f].trim().length&&plan[f].length<=600)) return reply(502,{});
    return reply(200,{plan:Object.fromEntries(fields.map(f=>[f,plan[f]]))});
  } catch {return reply(503,{})}
};
