/* ================= SUPABASE CLOUD SYNC ================= */
const SB_URL='https://mmgitoaoolcodpvwqvzq.supabase.co';
const SB_KEY='sb_publishable_xSHOop6CGqgyaasZ3mK5hA_0HXv98kO';
let sb=null,sbReady=false,stuRemote=false;
try{if(window.supabase)sb=window.supabase.createClient(SB_URL,SB_KEY)}catch(e){console.warn('no supabase',e)}
const COLL=['groups','students','sessions','attendance','exams','grades','payments','expenses','materials','announcements'];
function rowId(c,x){if(c==='attendance')return x.sessionId+':'+x.studentId;if(c==='grades')return x.examId+':'+x.studentId;return x.id}
function inList(ids){return '('+ids.map(i=>'"'+String(i).replace(/"/g,'')+'"').join(',')+')'}
async function sbPushAll(){
  if(!sb||!sbReady)return;
  for(const c of COLL){
    const ids=DB[c].map(x=>rowId(c,x));
    if(ids.length){const {error}=await sb.from(c).upsert(DB[c].map(x=>({id:rowId(c,x),data:x})));if(error)throw error}
    const del=ids.length?await sb.from(c).delete().not('id','in',inList(ids)):await sb.from(c).delete().neq('id','__never__');
    if(del.error)throw del.error;
  }
  const st={...DB.settings};delete st.adminPass;
  const {error}=await sb.from('settings').upsert({id:'main',data:st});if(error)throw error;
}
async function sbLoadAll(){
  const out={};
  for(const c of COLL){const {data,error}=await sb.from(c).select('id,data');if(error)throw error;out[c]=(data||[]).map(r=>r.data)}
  const {data:st,error:se}=await sb.from('settings').select('data').eq('id','main').maybeSingle();if(se)throw se;
  return {cols:out,settings:st&&st.data};
}
const _lsSave=save;let pushTimer=null;
save=function(){_lsSave();if(!sbReady)return;clearTimeout(pushTimer);pushTimer=setTimeout(()=>{sbPushAll().then(()=>toast('اتحفظ في السحابة ☁️')).catch(e=>{console.warn(e);toast('مشكلة في الحفظ السحابي — البيانات محفوظة محليا')})},700)};
/* ---- auth overrides ---- */
adminLogin=async function(){
  const email=($('admEmail')&&$('admEmail').value.trim())||'';
  const pass=$('admPass').value;
  if(!email||!sb){ /* legacy local demo login */
    if(pass!==DB.settings.adminPass)return toast('كلمة السر غلط');
    adminOn=true;showView('view-admin');admTab('dash');return;
  }
  toast('جاري تسجيل الدخول...');
  const {error}=await sb.auth.signInWithPassword({email,password:pass});
  if(error)return toast('الإيميل أو كلمة السر غلط');
  try{
    const {cols,settings}=await sbLoadAll();
    if(cols.students.length===0){ /* first run: seed cloud from local */
      sbReady=true;await sbPushAll();save();
    }else{
      for(const c of COLL)DB[c]=cols[c];
      if(settings)DB.settings={...DB.settings,...settings};
    }
    sbReady=true;_lsSave();fillStudentSelect();renderLanding();
  }catch(e){console.warn(e);toast('اتسجلت لكن في مشكلة في تحميل البيانات')}
  adminOn=true;showView('view-admin');admTab('dash');toast('أهلا يا مستر ☁️');
};
studentLogin=async function(){
  const code=($('stuCode')&&$('stuCode').value.trim())||'';
  const pass=$('stuPass').value;
  if(!code)return toast('اكتب الكود الأول');
  const local=DB.students.find(s=>s.code===code);
  const enter=s=>{currentStudent=s;showView('view-student');$('sbStuName').textContent=s.name;stuTab('home')};
  if(sb){
    try{
      const {data,error}=await sb.rpc('student_login',{p_code:code,p_pass:pass});
      if(error)throw error;
      if(!data)return toast('الكود أو الرقم السري غلط');
      DB.students=[data.student];DB.groups=data.group?[data.group]:[];
      DB.sessions=data.sessions||[];DB.attendance=data.attendance||[];DB.exams=data.exams||[];
      DB.grades=data.grades||[];DB.payments=data.payments||[];DB.materials=data.materials||[];
      DB.announcements=data.announcements||[];DB.expenses=[];
      if(data.settings)DB.settings={...DB.settings,...data.settings};
      stuRemote=true;return enter(data.student);
    }catch(e){console.warn('rpc fail, local fallback',e)}
  }
  if(!local)return toast('الكود غلط');
  if(pass!==(local.pass||'1234'))return toast('الرقم السري غلط');
  enter(local);
};
logout=function(){if(sb)sb.auth.signOut().catch(()=>{});sbReady=false;if(stuRemote){location.reload();return}currentStudent=null;adminOn=false;showView('view-landing')};
/* ---- landing live data (anonymous) ---- */
(async function initRemote(){
  if(!sb)return;
  try{
    const [{data:gs},{data:st},{data:stats}]=await Promise.all([
      sb.from('groups').select('data'),
      sb.from('settings').select('data').eq('id','main').maybeSingle(),
      sb.rpc('public_stats')
    ]);
    if(gs&&gs.length){DB.groups=gs.map(r=>r.data)}
    if(st&&st.data){DB.settings={...DB.settings,...st.data}}
    if((gs&&gs.length)||(st&&st.data))renderLanding();
    if(stats){$('stStudents').textContent=stats.students;$('stGroups').textContent=stats.groups;$('stSessions').textContent=stats.sessions}
  }catch(e){console.warn('remote landing fail',e)}
})();
