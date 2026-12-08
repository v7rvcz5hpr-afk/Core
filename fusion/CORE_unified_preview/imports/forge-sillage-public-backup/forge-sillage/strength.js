(function(root){const api=(function coreFactory(){
 const forgeLengths=[16,20,24,28,32,36,40,44,48,52],runLengths=[17,21,25,29,33,37,41,45,49,52];
 const add=(date,n)=>{const d=new Date(date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
 const length=(v,list,fallback)=>list.includes(Number(v))?Number(v):fallback;
 function strength(data){if(data.weeks.length<24)throw Error('Cycle initial incomplet');for(let n=data.weeks.length+1;n<=52;n++){const light=n===25||(n-24)%4===0,w=JSON.parse(JSON.stringify(data.weeks[light?20:17]));Object.assign(w,{n,start:add(data.start,(n-1)*7),end:add(data.start,(n-1)*7+6),name:light?'Transition / décharge':'Consolidation de la force',phase:light?'Décharge':'Consolidation',rir:light?4:3,note:light?'Cycle prolongé : volume réduit, aucun test maximal.':'Cycle prolongé : mouvements principaux stables, charge à confirmer avec la technique et le bilan.'});for(const x of w.workouts){x.subtitle=w.name+' · S'+n;for(const e of x.exercises){e.planned_sets=Math.min(Number(e.planned_sets)||2,light?2:3);e.planned_rir=w.rir;if(e.kind==='principal')e.planned_reps='6-8'}}data.weeks.push(w)}return data}
 function running(base,weeks,goal){const result=base.filter(x=>!String(x.id).startsWith('extra-')).slice();for(let w=18;w<=length(weeks,runLengths,17);w++){const phase=w-18,recovery=phase<2,light=phase%4===3,mins=recovery?(phase===0?[0,0,0,0]:[0,15,0,20]):light?[20,25,20,35]:[25,30,25,45];for(let i=0;i<4;i++){const m=mins[i];result.push({id:'extra-s'+w+'-run'+i,date:add('2026-11-23',(w-1)*7+[0,2,4,6][i]),type:'course',title:m?(recovery?'Marche–course facultative':i===3?'Endurance facile · sortie longue':'Footing facile'):'Repos / récupération',minutes:m,km:'',note:(m?(recovery?'Uniquement si marche et escaliers confortables, sans douleur. ':'Aisance respiratoire, sans objectif d’allure ni hausse automatique. '):'Repos ; marche douce facultative si indolore. ')+(goal?.terrain==='trail'?'Terrain régulier, dénivelé seulement si récupéré. ':goal?.terrain==='route'?'Parcours plat et régulier. ':'')+'Bloc de continuité à réévaluer après le bilan ; pas un plan spécifique à la nouvelle course.'})}}return result.sort((a,b)=>a.date.localeCompare(b.date))}
 function goals(values,targets){const out={};for(const t of targets){const v=Number(values?.[t.key]);if(Number.isFinite(v)&&v>=1&&v<=(t.key==='pullups'?100:500)&&(t.key!=='pullups'||Number.isInteger(v)))out[t.key]=v}return out}
 function feedback(days,entries,now){const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(now)),c=days?.[date]||{},recent=(Array.isArray(entries)?entries:[]).filter(x=>{const a=now-Date.parse(x?.at);return a>=0&&a<=7*86400000}).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));return {n:Array.from({length:7},(_,i)=>days?.[add(date,-i)]).filter(x=>Number.isFinite(x?.sleep)&&Number.isFinite(x?.fatigue)&&['yes','no'].includes(x.pain)).length,last:recent[0],pain:c.pain==='yes'||recent.some(x=>now-Date.parse(x.at)<=48*3600000&&x.pain>=4)}}
 return {forgeLengths,runLengths,add,length,strength,running,goals,feedback};
})();if(typeof module==='object'&&module.exports)module.exports=api;else root.DuoCycle=api})(typeof globalThis!=='undefined'?globalThis:this);
(()=>{'use strict';
const DATA=window.FORGE_DATA;
if(!DATA){document.getElementById('app').textContent='Données du programme indisponibles.';return}
DATA.durationOptions=[20,30,45,60,75,90,120];
const el=document.getElementById('app'),toastEl=document.getElementById('toast');
const KEY='forge-v2-2026',UKEY='forge-ui-v2-2026';
const safeLoad=(key,def)=>{try{const obj=JSON.parse(localStorage.getItem(key));return obj&&typeof obj==='object'?obj:def}catch{return def}};
let DB=safeLoad(KEY,{sessions:{},drafts:{},weight:80,notes:''});
if(!DB.program || typeof DB.program!=='object')DB.program={weeks:24};
window.DuoCycle.strength(DATA);const defaultGoals=DATA.targets.map(t=>({...t}));function applyGoals(){const g=window.DuoCycle.goals(DB.program?.goals,defaultGoals);for(const t of DATA.targets)t.target=g[t.key]??defaultGoals.find(x=>x.key===t.key).target}applyGoals();const programLength=()=>window.DuoCycle.length(DB.program.weeks,window.DuoCycle.forgeLengths,24);
const programWeeks=()=>DATA.weeks.slice(0,programLength());
window.FORGE_PROGRAM_WEEKS=programLength;
if(!DB.flex || typeof DB.flex!=='object') DB.flex={};
if(!DB.flex.modes || typeof DB.flex.modes!=='object') DB.flex.modes={};
if(!DB.flex.records || typeof DB.flex.records!=='object') DB.flex.records={};
if(!DB.flex.goals || typeof DB.flex.goals!=='object') DB.flex.goals={};
let FLEX=DB.flex;
if(!DB.sessions||typeof DB.sessions!=='object')DB.sessions={};if(!DB.drafts||typeof DB.drafts!=='object')DB.drafts={};
const ui0=safeLoad(UKEY,{});
const today=new Date();
const dd=(date)=>new Date(`${date}T12:00:00`);
const activeWeek=Math.max(1,Math.min(programLength(),1+Math.floor((today-dd(DATA.start))/(7*86400000))));
let state={page:'dashboard',week:Math.min(programLength(),Math.max(1,Number(ui0.week)||activeWeek)),session:ui0.session||'A',duration:ui0.duration||60,venue:ui0.venue||'salle',chartMetric:'bench'};
const $=(q,root=document)=>root.querySelector(q),$$=(q,root=document)=>Array.from(root.querySelectorAll(q));
const h=(s)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmtDate=s=>dd(s).toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
const fullDate=s=>dd(s).toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'});
const keyFor=(w,s)=>`${w}-${s}`;
const wk=()=>DATA.weeks[state.week-1];
const homeVariants = {
 "bench": [
  "Pompes au sol",
  "8–20",
  "Pousse le sol, corps aligné."
 ],
 "fly": [
  "Pompes au sol",
  "8–20",
  "Pousse le sol, corps aligné."
 ],
 "incline": [
  "Pompes avec pause basse",
  "8–15",
  "Marque une pause avant de remonter. Les pectoraux travaillent avec un angle différent du banc incliné."
 ],
 "dbincl": [
  "Pompes avec pause basse",
  "8–15",
  "Marque une pause avant de remonter. Les pectoraux travaillent avec un angle différent du banc incliné."
 ],
 "benchpause": [
  "Pompes avec pause de deux secondes",
  "6–15",
  "Garde le tronc aligné pendant la pause."
 ],
 "pullbw": [
  "Tractions strictes à la barre",
  "4–10",
  "Monte sans élan et contrôle la descente."
 ],
 "pullw": [
  "Tractions strictes à la barre",
  "4–10",
  "Monte sans élan et contrôle la descente."
 ],
 "lat": [
  "Tractions strictes à la barre",
  "4–10",
  "Monte sans élan et contrôle la descente."
 ],
 "pulld": [
  "Tractions strictes à la barre",
  "4–10",
  "Monte sans élan et contrôle la descente."
 ],
 "ohp": [
  "Pompes en V",
  "5–12",
  "Hanches hautes, fléchis les coudes puis repousse le sol."
 ],
 "shoulder": [
  "Pompes en V",
  "5–12",
  "Hanches hautes, fléchis les coudes puis repousse le sol."
 ],
 "landmine": [
  "Pompes en V",
  "5–12",
  "Hanches hautes, fléchis les coudes puis repousse le sol."
 ],
 "rowchest": [
  "Tirage unilatéral avec résistance de la main opposée",
  "10–15 par côté",
  "Tiens le poignet avec la main opposée. Ramène le coude vers la hanche contre une résistance continue."
 ],
 "rowcable": [
  "Tirage unilatéral avec résistance de la main opposée",
  "10–15 par côté",
  "Tiens le poignet avec la main opposée. Ramène le coude vers la hanche contre une résistance continue."
 ],
 "unrow": [
  "Tirage unilatéral avec résistance de la main opposée",
  "10–15 par côté",
  "Tiens le poignet avec la main opposée. Ramène le coude vers la hanche contre une résistance continue."
 ],
 "lateral": [
  "Élévation latérale contre la main opposée",
  "10–15 par côté",
  "Résiste au-dessus du coude pendant la montée et la descente."
 ],
 "lateral2": [
  "Élévation latérale contre la main opposée",
  "10–15 par côté",
  "Résiste au-dessus du coude pendant la montée et la descente."
 ],
 "triceps": [
  "Pompes serrées",
  "6–15",
  "Garde les coudes proches du buste. Pose les genoux si nécessaire."
 ],
 "tricepsover": [
  "Pompes serrées",
  "6–15",
  "Garde les coudes proches du buste. Pose les genoux si nécessaire."
 ],
 "curl": [
  "Flexion du coude contre la main opposée",
  "10–15 par côté",
  "Résiste à la flexion et à la descente avec l’autre main."
 ],
 "hammer": [
  "Flexion du coude contre la main opposée",
  "10–15 par côté",
  "Résiste à la flexion et à la descente avec l’autre main."
 ],
 "face": [
  "Élévations en W au sol",
  "10–18",
  "À plat ventre, décolle légèrement les coudes et rapproche les omoplates."
 ],
 "rear": [
  "Élévations en W au sol",
  "10–18",
  "À plat ventre, décolle légèrement les coudes et rapproche les omoplates."
 ],
 "pallof": [
  "Planche avec touches d’épaule",
  "8–12 par côté",
  "Écarte les pieds et maintiens le bassin stable."
 ],
 "squat": [
  "Fente statique au poids du corps",
  "8–15 par jambe",
  "Descends lentement, puis pousse avec la jambe avant. Termine les deux côtés avant le repos."
 ],
 "front": [
  "Fente statique au poids du corps",
  "8–15 par jambe",
  "Descends lentement, puis pousse avec la jambe avant. Termine les deux côtés avant le repos."
 ],
 "legpress": [
  "Fente statique au poids du corps",
  "8–15 par jambe",
  "Descends lentement, puis pousse avec la jambe avant. Termine les deux côtés avant le repos."
 ],
 "bulg": [
  "Fente statique au poids du corps",
  "8–15 par jambe",
  "Descends lentement, puis pousse avec la jambe avant. Termine les deux côtés avant le repos."
 ],
 "step": [
  "Fente statique au poids du corps",
  "8–15 par jambe",
  "Descends lentement, puis pousse avec la jambe avant. Termine les deux côtés avant le repos."
 ],
 "lunges": [
  "Fente statique au poids du corps",
  "8–15 par jambe",
  "Descends lentement, puis pousse avec la jambe avant. Termine les deux côtés avant le repos."
 ],
 "rdl": [
  "Charnière de hanche sur une jambe",
  "8–15 par jambe",
  "Genou souple, recule les hanches en allongeant la jambe libre. Prends appui contre un mur pour l’équilibre."
 ],
 "dead": [
  "Charnière de hanche sur une jambe",
  "8–15 par jambe",
  "Genou souple, recule les hanches en allongeant la jambe libre. Prends appui contre un mur pour l’équilibre."
 ],
 "legcurl": [
  "Pont avec éloignement des talons",
  "5–10",
  "Hanches relevées, éloigne puis ramène les talons à petits pas."
 ],
 "curlham": [
  "Pont avec éloignement des talons",
  "5–10",
  "Hanches relevées, éloigne puis ramène les talons à petits pas."
 ],
 "hipthrust": [
  "Pont fessier unilatéral au sol",
  "8–15 par jambe",
  "Monte le bassin et marque une pause en haut."
 ],
 "legext": [
  "Squat au mur en maintien",
  "20–45 s",
  "Dos contre le mur, choisis une flexion de genoux que tu maîtrises."
 ],
 "calf": [
  "Élévation de mollet sur une jambe",
  "12–25 par côté",
  "Monte sur la pointe, puis redescends lentement."
 ],
 "hanging": [
  "Relevés de genoux à la chaise romaine",
  "8–15",
  "Avant-bras sur les appuis, monte les genoux sans balancer le buste."
 ],
 "carry": [
  "Suspension active à la barre",
  "15–30 s",
  "Maintiens la prise et une légère tension des épaules. Le travail de prise est conservé, le port de charge diffère."
 ]
};
function homeWorkout(session){
 return {...session,warmup:'Mobilise les articulations sollicitées puis fais une série facile du premier mouvement.',exercises:session.exercises.map(ex=>{
  const variant=homeVariants[ex.id];
  if(!variant)return {...ex,home:ex.name};
  const [name,reps,cue]=variant;
  return {...ex,id:'home-'+ex.id,name,home:name,planned_reps:reps,planned_rir:Math.max(2,Number(ex.planned_rir)||2),tempo:'Contrôlé',sub:'',cue:'En salle · '+ex.name+'. '+cue};
 })};
}
for(const week of DATA.weeks.filter(w=>w.mode==='salle'))for(const session of week.workouts)for(const ex of session.exercises)ex.home=homeVariants[ex.id]?.[0]||ex.name;
const currentWorkout=()=>{
 const session=wk().workouts.find(s=>s.key===state.session)||wk().workouts[0];
 return state.venue==='domicile'&&wk().mode==='salle'?homeWorkout(session):session;
};
const saveDB=()=>{try{localStorage.setItem(KEY,JSON.stringify(DB));queueSync();window.dispatchEvent(new Event('diary-change'));return true}catch{notify('Stockage local indisponible : exporte tes données.');return false}};
const saveUI=()=>{try{localStorage.setItem(UKEY,JSON.stringify({week:state.week,session:state.session,duration:state.duration,venue:state.venue}))}catch{}};
const notify=(t)=>{toastEl.textContent=t;toastEl.classList.add('show');clearTimeout(window.__forgeToast);window.__forgeToast=setTimeout(()=>toastEl.classList.remove('show'),3500)};
const dl=(text,name,type='application/json')=>{const b=new Blob([text],{type}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000)};
const allLogs=()=>Object.values(DB.sessions).filter(s=>s&&s.completed&&Array.isArray(s.items)).sort((a,b)=>new Date(b.completedAt)-new Date(a.completedAt));
const weekDone=n=>allLogs().filter(s=>s.week===n&&s.session!=='D').length;
const sessionDone=(n,key)=>Boolean(DB.sessions[keyFor(n,key)]?.completed);
function circuitFor(session) {
  const week = wk();
  if (week.mode === 'salle' && state.venue !== 'domicile') return null;
  if (/mobilité/i.test(session.title) || (week.n === 1 && !['B','C'].includes(session.key))) return null;
  const signals = v5TodayState();
  const mode = FLEX.modes[keyFor(week.n,session.key)] || {};
  const today = v5Iso();
  const feel = DB.program.circuitDay?.date === today ? DB.program.circuitDay.feel : '';
  const rating = getReadiness();
  const assessed = feel === 'bien' || (Number(signals.c.fatigue || rating.fatigue)>0 && Number(signals.c.sleep || rating.sleep)>0);
  const dailyPain = (()=>{try{const d=JSON.parse(localStorage.getItem('duo-coach-hub-v1')||'{}');return d.days?.[today]?.pain==='yes'}catch{return false}})();
  if (dailyPain || Number(signals.c.pain)>0 || feel === 'douleur' || signals.caution === 'stop' || recommendation().level === 'prudence' || mode.adaptiveCoach?.recoveryOnly) {
    return {stop:true, text:'Circuit reporté. Arrête le geste douloureux. Si la douleur persiste, augmente ou gêne les gestes habituels, demande un avis médical. Douleur thoracique inquiétante, malaise ou essoufflement important : 15 / 112. Repos ou mobilité uniquement indolore.'};
  }
  const reduced = !assessed || feel === 'fatigue' || signals.caution === 'adapt' || recommendation().level === 'alléger' || flexEffectiveMode() === 'leger';
  const post = week.n === 1;
  const formats = ['EMOM','AMRAP','FOR TIME'];
  const preferred = formats.includes(mode.circuitFormat) ? mode.circuitFormat : formats[('ABCD'.indexOf(session.key)+week.n-1)%3] || 'EMOM';
  const format = post || reduced ? 'EMOM' : preferred;
  const rounds = reduced ? 1 : post || week.n === 2 || state.duration <= 30 ? 2 : 3;
  const moves = session.exercises.slice().sort((a,b)=>a.priority-b.priority).slice(0,4);
  const margin = post || reduced ? 4 : 3;
  const exercises = moves.map(ex=>{
    const target = String(ex.planned_reps);
    const qty = parseInt(target,10);
    const time = /\d\s*s\b|sec/i.test(target);
    const side = /côté|jambe|bras|side/i.test(target);
    const dose = Number.isFinite(qty) ? Math.min(qty, time ? (reduced?12:20) : (reduced?4:8)) + (time?' s':'') + (side?' / côté':'') : target;
    return {...ex,planned_reps:dose,planned_sets:rounds,flexBaseline:rounds,planned_rir:time?'—':margin,rest:format==='EMOM'?'Reste de la minute'+(post||reduced?' + 1 min de repos':''):'À la demande'};
  });
  const minutes = exercises.length * rounds * (format==='EMOM' && (post||reduced)?2:1);
  const timing = format==='EMOM' ? 'Au début de chaque minute de travail, réalise un seul exercice dans l’ordre. Repose-toi pendant le temps restant.' + (post||reduced?' Intercale une minute entière de repos après chaque exercice.':'') :
    format==='AMRAP' ? 'Pendant '+minutes+' min maximum, enchaîne autant de tours propres que possible, avec repos libre. Arrête-toi au plafond de '+rounds+' tours.' :
    'Effectue '+rounds+' tours à allure maîtrisée. Note ton temps si tu le souhaites. Arrête le bloc à '+minutes+' min, même si le dernier tour est incomplet.';
  const reason = !assessed?'Forme à renseigner · volume réduit':reduced?'Forme du jour · volume réduit':post?'Reprise post-trail':'Volume adapté à ta séance';
  return {format,rounds,minutes,exercises,locked:post||reduced,reason,text:timing+' Garde '+margin+' répétitions en réserve. Si le rythme presse ta technique, saute un départ ou termine le bloc.'};
}
function weekCircuitName(e){return wk().mode==='salle'&&state.venue==='domicile'?(e.home||e.name):e.name;}
function circuitPanel(session) {
  const plan = circuitFor(session);
  if (!plan) return '';
  const day = DB.program.circuitDay;
  const feel = day?.date===v5Iso()?day.feel:'';
  const options = [['','Utiliser mon bilan'],['bien','En forme'],['fatigue','Fatigué'],['douleur','Douleur inhabituelle']];
  const form = '<label>Forme du jour <select id="circuit-feel">'+options.map(([v,t])=>'<option value="'+v+'" '+(v===feel?'selected':'')+'>'+t+'</option>').join('')+'</select></label>';
  const select = plan.stop || plan.locked ? '' : '<label>Format du circuit <select id="circuit-format">'+['EMOM','AMRAP','FOR TIME'].map(v=>'<option '+(v===plan.format?'selected':'')+'>'+v+'</option>').join('')+'</select></label>';
  return '<section class="panel"><h3>'+(plan.stop?'Récupération':plan.format+' · '+plan.rounds+' tour(s) · '+plan.minutes+' min max')+'</h3><div class="form-fields">'+form+select+'</div><p>'+h(plan.text)+'</p>'+(plan.stop?'':'<p>'+h(plan.reason)+'</p><ol>'+plan.exercises.map(e=>'<li>'+h(weekCircuitName(e))+' · '+h(e.planned_reps)+'</li>').join('')+'</ol>')+'</section>';
}
document.addEventListener('change',event=>{
  const id=event.target.id;
  if (!['circuit-format','circuit-feel'].includes(id)) return;
  saveDraft();
  if (id==='circuit-feel') DB.program.circuitDay={date:v5Iso(),feel:event.target.value};
  else {
    const key=keyFor(state.week,state.session);
    FLEX.modes[key]={...FLEX.modes[key],circuitFormat:event.target.value};
  }
  saveDB();render();
  (document.getElementById(id)||document.getElementById('circuit-feel'))?.focus();
});

const exFiltered=(s,d=state.duration)=>{
 const circuit=circuitFor(s); if(circuit) return circuit.exercises||[];
 const thresholds={20:2,30:3,45:5,60:7,75:8,90:9,120:999};
 const maxPriority=thresholds[d]??7,mode=flexEffectiveMode(),phase=wk().n;
 return s.exercises.filter(ex=>ex.priority<=maxPriority).sort((a,b)=>a.priority-b.priority).map(ex=>{
  const item={...ex},baseline=Math.max(1,Number(ex.planned_sets)||1);
  let sets=baseline;
  if(mode==='leger')sets=Math.max(1,baseline-(ex.kind==='principal'?1:1));
  if(mode==='challenge'&&ex.priority<=4&&phase>2&&![8,12,16,17,21,24].includes(phase))sets=baseline+1;
  if(d===20)sets=Math.min(sets,2);
  if(d===30)sets=Math.min(sets,3);
  item.fieldBaseSets=sets;item.planned_sets=ex.id==='squat'&&DB.program?.squatAdjust?.[keyFor(phase,s.key)]?Math.max(1,sets-1):sets;
  const rir=Number(ex.planned_rir);
  item.planned_rir=mode==='leger'?Math.max(Number.isFinite(rir)?rir:2,3):mode==='challenge'?Math.max(2,Number.isFinite(rir)?rir:2):ex.planned_rir;
  const weekRule=window.Weekly20?.force(keyFor(phase,s.key),sessionDone(phase,s.key)||!!DB.drafts[keyFor(phase,s.key)]);if(weekRule&&state.venue!=='domicile'&&wk().mode==='salle'){item.planned_sets=Math.min(item.planned_sets,weekRule.after.maxSets);item.planned_rir=Math.max(Number(item.planned_rir)||0,weekRule.after.minRir);}
  item.flexBaseline=baseline;
  return item;
 });
};
const countExercises=s=>exFiltered(s).length;
const statusTag=(t,cls='grey')=>`<span class="status ${cls}">${h(t)}</span>`;
const num=v=>Number.isFinite(+v)?+v:0;
const strongNumber=(n,max=1)=>Math.min(100,Math.max(0,(n/max)*100)).toFixed(0);
const downloadSessionUrl=(w,key,d)=>`pdf/seances/S${String(w).padStart(2,'0')}-${key}-${d}min.pdf`;
const downloadWeekUrl=w=>`pdf/semaines/S${String(w).padStart(2,'0')}-semaine-complete.pdf`;
const sessionName=(w,k)=>DATA.weeks[w-1]?.workouts.find(s=>s.key===k)?.title||'Séance';
function bestMetric(metric){
 const vals=seriesMetric(metric);if(!vals.length)return null;
 const best=vals.reduce((x,y)=>y.value>x.value?y:x);
 const tested=vals.filter(v=>v.tested).sort((a,b)=>b.value-a.value);
 return {best,tested:tested[0]||null,metric};
}
function seriesMetric(metric){
 const result=[];
 const codes={bench:['bench'],squat:['squat'],dead:['dead'],pullups:['pullbw','pullw']}[metric]||[];
 allLogs().forEach(log=>{let vmax=0,tested=false;
 (log.items||[]).filter(x=>codes.includes(x.id)).forEach(item=>{
  (item.sets||[]).forEach(st=>{
   const reps=+st.reps,kg=+st.kg;
   if(metric==='pullups'){
    if(reps>0&&reps<=50&&(!kg||kg<=0)&&reps>vmax){vmax=reps;tested=true}
   }else if(kg>0&&reps>=1&&reps<=10){const value=reps===1?kg:kg*(1+reps/30);if(value>vmax){vmax=value;tested=reps===1}}
  })
 });if(vmax)result.push({date:log.completedAt.slice(0,10),value:Math.round(vmax*10)/10,tested,session:log.session,week:log.week})
 });return result.sort((a,b)=>a.date.localeCompare(b.date));
}
function pageHeader(tag,title,text,right=''){return `<div class="page-heading"><div><span class="eyebrow">${tag}</span><h1>${title}</h1><p>${text}</p></div>${right}</div>`}
function render(){
 $$('.nav-item,.mobile-link').forEach(btn=>btn.classList.toggle('active',btn.dataset.nav===state.page));
 document.title=`FORGE | ${({'dashboard':'Tableau de bord','programme':'Programme','journal':'Suivi','conseils':'Nutrition et mobilité','reglages':'Mes données','agenda':'Agenda de musculation'})[state.page]}`;
 if(state.page==='dashboard')el.innerHTML=renderDashboard();
 if(state.page==='programme')el.innerHTML=renderProgramme();
 if(state.page==='journal')el.innerHTML=CarnetReview.panel('strength',allLogs)+renderJournal();
 if(state.page==='conseils')el.innerHTML=renderConseils();
 if(state.page==='reglages')el.innerHTML=renderReglages();
 if(state.page==='agenda')el.innerHTML=renderAgenda();
 augmentPage();
}
function renderDashboard(){
 const logs=allLogs(),w=wk(),done=logs.filter(x=>x.week>1&&x.week<=programLength()&&x.session!=='D').length,total=(programLength()-1)*3,completedW=programWeeks().filter(x=>x.n>1&&weekDone(x.n)===3).length;
 const progress=Math.min(100,done/Math.max(1,total)*100);
 let next=programWeeks().filter(week=>week.n>=activeWeek && week.n>1).flatMap(week=>week.workouts.filter(s=>!s.optional).map(s=>({week,s}))).find(x=>!sessionDone(x.week.n,x.s.key));
 const goals=DATA.targets.map(t=>{const best=bestMetric(t.key),v=best?.best?.value,confirm=best?.tested?.value;
 const status=confirm>=t.target?'Objectif testé':v?'Mesure enregistrée':'À confirmer';const cls=confirm>=t.target?'':'orange';
 return `<div class="target-card"><div class="target-top"><h3>${h(t.title)}</h3>${statusTag(status,cls)}</div><div class="goal-big">${t.target} <span style="font-size:11px;font-weight:650;color:var(--muted)">${t.key==='pullups'?'rép.':'kg'}</span></div><div class="muted-small">${h(t.baseline)}</div><div class="progress-track" style="margin-top:10px"><div class="progress-fill" style="width:${confirm?strongNumber(confirm,t.target):0}%"></div></div><div class="progress-caption"><span>${confirm?`Test réel : ${confirm} ${t.key==='pullups'?'rép.':'kg'}`:v?`${t.key==='pullups'?'Meilleure série':'1RM estimé'} : ${v} (non testé)`:'Aucun résultat validé'}</span><span>Cible ${t.target}</span></div></div>`}).join('');
 return `${pageHeader('Vue générale','Ton évolution, semaine après semaine','Seules tes séances enregistrées alimentent les résultats. Les valeurs de départ sont des références déclarées.')}
 <section class="hero-card strength-overview"><span class="eyebrow">${h(w.phase)} · SEMAINE ${String(w.n).padStart(2,'0')} / ${programLength()}</span><h2>${h(w.name)}</h2><p>${h(w.note)}</p><div class="hero-stats"><div><strong>${fmtDate(w.start)} – ${fmtDate(w.end)}</strong><small>Période prévue</small></div><div><strong>${weekDone(w.n)}${w.n===1?' créneaux':' / 3'}</strong><small>${w.n===1?'Récupération facultative':'Séances principales validées'}</small></div><div><strong>+ 1</strong><small>Séance optionnelle</small></div><button class="btn" data-nav="programme">Voir mes séances →</button></div></section>
 <div class="h2line"><h2>Indicateurs clés</h2><span class="subdued">Résultats enregistrés uniquement</span></div>
 <div class="grid-4"><div class="kpi"><div class="kpi-head">Séances confirmées <span class="kpi-icon">◫</span></div><div class="big-number">${done} <em>/ 45</em></div><div class="kpi-desc">Sans la 4e séance facultative</div></div>
 <div class="kpi"><div class="kpi-head">Semaines complètes <span class="kpi-icon">▤</span></div><div class="big-number">${completedW} <em>/ 15</em></div><div class="kpi-desc">3 séances principales dès la semaine 2</div></div>
 <div class="kpi"><div class="kpi-head">Séries renseignées <span class="kpi-icon">⌁</span></div><div class="big-number">${logs.reduce((n,l)=>n+(l.items||[]).reduce((m,e)=>m+e.sets.length,0),0)}</div><div class="kpi-desc">Charges et répétitions réelles</div></div>
 <div class="kpi"><div class="kpi-head">Poids de corps <span class="kpi-icon">◌</span></div><div class="big-number">${h(DB.weight??80)} <em>kg</em></div><div class="kpi-desc">Valeur de suivi modifiable</div></div></div>
 <div class="h2line"><h2>Mes 4 objectifs</h2>${statusTag('1RM ≠ estimation','blue')}</div><div class="grid-4">${goals}</div>
 <div class="grid-2 large-stack" style="margin-top:15px"><div class="panel"><div class="panel-header"><h3>Progression du cycle</h3><span class="pill"><strong>${progress.toFixed(0)} %</strong>des séances prévues</span></div><div class="progress-track" style="height:11px"><div class="progress-fill" style="width:${progress}%"></div></div><div class="progress-caption"><span>${done} / ${total} séances principales</span><span>${programLength()} semaines</span></div><div class="divider"></div><p>${logs.length?'Chaque séance est enregistrée dans ton historique personnel.':'Ton historique est vide : valide ta première séance pour démarrer les graphiques.'}</p><button class="btn-quiet btn-sm" data-nav="journal">Voir ma progression ↗</button></div>
 <div class="panel"><div class="panel-header"><h3>La prochaine étape</h3>${statusTag(next?'À réaliser':'Cycle terminé',next?'orange':'')}</div>${next?`<h3 style="font-size:18px;margin:6px 0">S${String(next.week.n).padStart(2,'0')} · ${next.s.key} — ${h(next.s.title)}</h3><p>${h(next.s.subtitle)}. ${next.week.phase} · ${next.week.rir} RIR.</p><button class="btn" data-open-session="${next.week.n}|${next.s.key}">Ouvrir la séance →</button>`:`<p>Les 45 séances principales ont été validées. Consulte tes tests et ton historique.</p>`}</div></div>`;
}
function renderWeekButtons(){return `<div class="week-list" role="group" aria-label="Choisir une semaine">${programWeeks().map(w=>`<button type="button" class="week-btn ${state.week===w.n?'active':''} ${weekDone(w.n)===3?'completed':''}" data-week="${w.n}" aria-label="Semaine ${w.n}, ${h(w.name)}" aria-pressed="${state.week===w.n}"><b>${String(w.n).padStart(2,'0')}</b><small>${['Récup','Maison','Salle','Salle','Volume','Volume','Volume','Allégé','Force','Force','Force','Allégé','Intense','Intense','Intense','Tests','Relance','Volume','Volume','Force','Allégé','Force','Intense','Bilan'][w.n-1]}</small></button>`).join('')}</div>`}
function renderSessions(){let w=wk();return `<div class="session-grid">${w.workouts.map(s=>{const done=sessionDone(w.n,s.key);return `<button class="session-card ${state.session===s.key?'active':''}" data-session="${s.key}" aria-pressed="${state.session===s.key}"><div class="selection-row"><span class="letter">${s.key}</span>${statusTag(done?'Validée':s.optional?'Optionnelle':'Prévue',done?'':'grey')}</div><div><h3>${h(s.title)}</h3><p>${h(s.focus)}</p></div><div class="session-foot"><span class="muted micro">${countExercises(s)} exercices affichés</span><span style="color:var(--green);font-size:17px">→</span></div></button>`}).join('')}</div>`}
function lastComparableSet(ex){
 const name=state.venue==='domicile'&&wk().mode==='salle'?ex.home:ex.name;
 const logs=Object.values(DB.sessions||{}).filter(x=>x.completed&&x.venue===state.venue).sort((a,b)=>Date.parse(b.completedAt)-Date.parse(a.completedAt));
 for(const log of logs){const set=log.items?.find(i=>i.id===ex.id&&i.name===name)?.sets?.at(-1);if(set)return set}
 return null;
}
function lastSetText(ex){const set=lastComparableSet(ex);return set?'Dernière série enregistrée · '+set.reps+' rép./s'+(set.kg!=null?' · '+set.kg+' kg':''):'Première saisie pour cette variante'}
function renderExercises(s){const home=state.venue==='domicile'&&wk().mode==='salle';return exFiltered(s).map((e,i)=>`<div class="exercise-item"><div class="exercise-top"><span class="exercise-number" aria-label="Exercice ${i+1}">${window.DuoPremium?.exercise(home?e.home:e.name).icon||"🎯"}</span><div style="flex:1"><h3 class="exercise-title">${h(home?e.home:e.name)}</h3><p class="exercise-sub">${h(e.group)}${home?' · Alternative domicile':''}</p></div>${statusTag(e.kind==='principal'?'Prioritaire':e.kind==='assistance'?'Assistance':'Finition',e.kind==='principal'?'':'grey')}</div><div class="exercise-metrics"><span><b>${e.flexBaseline && e.flexBaseline!==e.planned_sets?e.flexBaseline+" → ":""}${e.planned_sets} séries</b></span><span><b>${h(e.planned_reps)}</b> rép.</span><span class="ps-rest">⏱ Repos ${h(e.rest)}</span><span class="ps-effort">RIR ${e.planned_rir}</span></div><p class="exercise-cue">${h(e.cue)}</p><p class="ps-last">${h(lastSetText(e))}</p><div class="ps-exlinks"><a href="${h(window.DuoPremium?.exercise(home?e.home:e.name).url||"https://www.nasm.org/workout-exercise-guidance")}" target="_blank" rel="noopener noreferrer">🎥 ${window.DuoPremium?.exercise(home?e.home:e.name).url?"Vidéo":"Guide technique"}</a></div>${!home&&wk().mode==='salle'?`<p class="exercise-home">Alternative : ${h(e.home)}</p>`:''}</div>`).join('')}
function renderLogForm(s){let w=wk(),id=keyFor(w.n,s.key),stored=DB.sessions[id],draft=DB.drafts[id]||{},items=stored?.items||[],ex=exFiltered(s);
 const oldValue=(id,i,key)=>{const d=draft.entries?.[id]?.[i]?.[key],saved=items.find(x=>x.id===id)?.sets?.[i]?.[key];return d!==undefined?d:saved??''};
 const draftVal=(key,defaultValue)=>draft[key]!==undefined?draft[key]:stored?.[key]!==undefined?stored[key]:defaultValue;
 return `<form id="logger" data-sessionlog="${id}"><div class="panel-header"><h3>Saisir ma séance</h3>${statusTag(stored?.completed?'Déjà validée':'Non validée',stored?.completed?'':'orange')}</div><p style="margin-top:0">Renseigne tes séries réellement réalisées, pas les valeurs prévues. Tu peux laisser vides les séries non réalisées.</p>
 ${ex.map(e=>`<div class="logger-exercise"><h4>${h(state.venue==='domicile'&&w.mode==='salle'?e.home:e.name)}</h4><p>${h(lastSetText(e))}</p><p>Prévu : ${e.planned_sets} × ${h(e.planned_reps)} · RIR ${e.planned_rir}</p><div class="set-grid"><span></span><span class="sh">kg / lest*</span><span class="sh">rép./s</span><span class="sh">RIR</span>${Array.from({length:e.planned_sets},(_,i)=>`<span class="sn">S${i+1}</span><input aria-label="${h(e.name)}, série ${i+1}, charge" data-ex="${e.id}" data-i="${i}" data-field="kg" type="number" min="0" max="500" step="0.5" placeholder="—" value="${h(oldValue(e.id,i,'kg'))}"><input aria-label="${h(e.name)}, série ${i+1}, répétitions" data-ex="${e.id}" data-i="${i}" data-field="reps" type="number" min="0" max="600" step="1" placeholder="—" value="${h(oldValue(e.id,i,'reps'))}"><input aria-label="${h(e.name)}, série ${i+1}, RIR" data-ex="${e.id}" data-i="${i}" data-field="rir" type="number" min="0" max="10" step="1" placeholder="—" value="${h(oldValue(e.id,i,'rir'))}">`).join('')}</div></div>`).join('')}
 <div class="form-fields"><div class="field"><label for="bodyweight">Poids du corps (kg)</label><input id="bodyweight" type="number" step="0.1" min="35" max="250" data-meta="weight" value="${h(draftVal('weight',DB.weight??80))}"></div><div class="field"><label for="fatigue">Fatigue (1–10)</label><input id="fatigue" type="number" step="1" min="1" max="10" data-meta="fatigue" value="${h(draftVal('fatigue',''))}" placeholder="—"></div><div class="field"><label for="recovery">Récupération (1–10)</label><input id="recovery" type="number" step="1" min="1" max="10" data-meta="recovery" value="${h(draftVal('recovery',''))}" placeholder="—"></div><div class="field"><label for="perceived">Effort général RPE (1–10)</label><input id="perceived" type="number" step="1" min="1" max="10" data-meta="rpe" value="${h(draftVal('rpe',''))}" placeholder="—"></div><div class="field full-field"><label for="notes">Notes / douleurs / adaptations</label><textarea id="notes" rows="3" data-meta="notes" placeholder="Ressenti, technique, variante utilisée…">${h(draftVal('notes',''))}</textarea></div></div>
 <label>Ma petite victoire<input maxlength="200" data-meta="victory" value="${h(draftVal('victory',''))}" placeholder="Ex. Ma dernière traction était aussi propre que la première."></label><p class="micro muted">* Pour les exercices au poids du corps, laisser « kg » vide (ou 0). Pour une tenue chronométrée, saisir le nombre de secondes en « rép./s ».</p><div class="log-actions"><button class="btn" type="submit">${stored?.completed?'Mettre à jour ma séance':'Valider ma séance'}</button><button class="btn-quiet" type="button" id="saveDraft">Enregistrer le brouillon</button></div></form>`;
}
function renderProgramme(){let w=wk(),s=currentWorkout(),done=weekDone(w.n),home=w.mode==='salle'&&state.venue==='domicile';
 return `${pageHeader('Mon programme',`${programLength()} semaines, à ton rythme`,'3 séances principales dès la semaine 2 + 1 facultative. La semaine 1 est consacrée à la récupération. Choisis ta semaine, ton temps disponible et la séance à réaliser.',`<a class="btn-quiet" href="pdf/FORGE-programme-complet-16-semaines.pdf" download>↓ PDF du cycle</a>`)}
 <div class="panel"><div class="panel-header"><h3>Parcours de progression</h3><span class="pill">${w.n===1?`${done} créneaux facultatifs`: `${done} / 3 validées`} en S${String(w.n).padStart(2,'0')}</span></div>${renderWeekButtons()}</div>
 <div class="panel" style="margin-top:14px"><div class="week-overview"><div><span class="eyebrow">SEMAINE ${String(w.n).padStart(2,'0')} · ${h(w.phase)}</span><h2>${h(w.name)}</h2><p>${fullDate(w.start)} – ${fullDate(w.end)} · RIR cible ${w.rir}</p></div><a class="btn-quiet btn-sm" href="${downloadWeekUrl(w.n)}" download>↓ PDF de la semaine</a></div><div class="section-tip" style="margin-top:15px">${h(w.note)}</div></div>
 <div class="h2line"><h2>Choisir ma séance</h2>${statusTag('D : facultative','blue')}</div>${renderSessions()}
 <div class="h2line"><h2>${s.key} · ${h(s.title)}</h2><div class="modebar"><span class="duration-label">DURÉE</span><div class="segment" role="group" aria-label="Durée de séance">${DATA.durationOptions.map(d=>`<button data-duration="${d}" class="${state.duration===d?'active':''}" aria-pressed="${state.duration===d}">${d}′</button>`).join('')}</div></div></div>
 <div class="selection-row" style="margin-bottom:13px"><div class="button-group"><span class="pill">${countExercises(s)} exercices</span><span class="pill">${s.optional?'Facultative':'Principale'}</span>${statusTag('RIR '+w.rir,'blue')}</div><div class="modebar">${w.mode==='salle'?`<div class="segment"><button class="${!home?'active':''}" data-venue="salle">Salle</button><button class="${home?'active':''}" data-venue="domicile">Maison · chaise romaine</button></div>`:`${statusTag(w.mode==='recuperation'?'Récupération': 'TRX / élastiques','blue')}`}</div></div>
 ${FLEX.modes[keyFor(w.n,s.key)]?.adaptiveCoach?.recoveryOnly?'<p class="audit-caution" role="status">🛑 Douleur signalée : priorité à la récupération. Ne réalise pas les exercices qui déclenchent la douleur ; réévalue avant de reprendre.</p>':''}<div class="session-actions" style="margin-bottom:15px"><button class="btn-secondary" data-iphone-fit>⌚ FIT pour iPhone</button><button class="btn" data-mobile-sheet>📄 Fiche séance · PDF / PNG</button><span class="muted small">Sélection indicatrice de durée ; le temps réel dépend des repos et transitions.</span></div>
 ${home?`<div class="notice" style="margin-bottom:15px">Séance maison avec chaise romaine, barre de traction et poids du corps. Les groupes musculaires visés sont conservés autant que possible. La résistance diffère des charges en salle.</div>`:''}
 <div class="session-detail"><div><div class="panel">${circuitPanel(s)}<h3>Exercices prévus</h3><div class="section-tip" style="margin-bottom:14px"><strong>Échauffement · ${h(s.warmup)}</strong></div><div class="exercise-list">${renderExercises(s)}</div><div class="section-tip" style="margin-top:12px"><strong>Retour au calme :</strong> 5 à 8 min de mobilité douce selon ton ressenti. Si la fatigue ou la douleur augmente, raccourcir ou arrêter.</div></div></div>
 <div class="side-stack"><div class="panel">${renderLogForm(s)}</div><div class="panel"><h3>Règle de progression</h3><p>Choisis une charge laissant <strong>${w.rir} répétitions en réserve</strong>. Lorsque toutes les séries atteignent le haut de la fourchette avec une technique solide et la marge prévue, augmente modérément la prochaine fois; sinon maintiens ou baisse la charge.</p><p>Les semaines 8 et 12 sont volontairement allégées. Pas de 1RM avant la dernière semaine.</p></div></div></div>`;
}
function chartSVG(metric){const values=seriesMetric(metric);if(!values.length)return `<div class="empty">Aucune performance enregistrée sur cet exercice. Les graphiques ne seront créés qu’avec tes propres données validées.</div>`;
 const WIDTH=560,HEIGHT=235,PX=42,PY=22,PYB=198;
 const max=Math.max(...values.map(x=>x.value)),min=Math.min(...values.map(x=>x.value));let floor=Math.max(0,Math.floor(min*.93)),ceil=Math.ceil(max*1.08);if(ceil<=floor)ceil=floor+1;
 const x=i=>PX+(values.length===1?238:i*(WIDTH-PX-22)/(values.length-1)),y=v=>PYB-((v-floor)/(ceil-floor))*(PYB-PY);
 const ys=Array.from({length:4},(_,i)=>floor+(ceil-floor)*i/3);
 const path=values.map((d,i)=>`${i?'L':'M'}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join(' ');
 const goal=DATA.targets.find(x=>x.key===metric)?.target;
 const goalLine=goal>=floor&&goal<=ceil?`<line x1="${PX}" y1="${y(goal)}" x2="${WIDTH-22}" y2="${y(goal)}" stroke="#d5b27c" stroke-width="1.6" stroke-dasharray="5 6"/><text x="${WIDTH-22}" y="${y(goal)-6}" text-anchor="end" font-size="10" fill="#efd49b">Objectif ${goal}</text>`:'';
 return `<div class="chart-wrap"><svg viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="Évolution de ${h(metric)} à partir des séances validées">${ys.map(v=>`<line x1="${PX}" y1="${y(v)}" x2="${WIDTH-22}" y2="${y(v)}" stroke="#2b4156" stroke-dasharray="3 5"/><text x="${PX-8}" y="${y(v)+4}" text-anchor="end" fill="#90a4b8" font-size="10">${Math.round(v)}</text>`).join('')}${goalLine}<path d="${path}" fill="none" stroke="#83edc8" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${values.map((d,i)=>`<circle cx="${x(i)}" cy="${y(d.value)}" r="${d.tested?5:3.5}" fill="${d.tested?'#f7c684':'#83edc8'}" stroke="#162639" stroke-width="2"><title>${h(d.date)} : ${d.value} ${metric==='pullups'?'rép.':'kg'}${d.tested?' (réel)':' (estimation)'}</title></circle>`).join('')}${values.map((d,i)=>i===0||i===values.length-1?`<text x="${x(i)}" y="${HEIGHT-11}" text-anchor="${i===0?'start':'end'}" font-size="10" fill="#93aab9">${fmtDate(d.date)}</text>`:'').join('')}</svg><div class="chart-legend">${metric==='pullups'?'Tractions au poids du corps : répétitions enregistrées.':'1RM estimée par formule d’Epley pour les séries de 2 à 10 répétitions. Points orange = véritable série à 1 répétition. Ce sont deux types de résultats distincts.'}</div></div>`;
}
function weeklyLoadSeries(metric){
 const codes={bench:['bench'],squat:['squat'],dead:['dead'],pullups:['pullw']}[metric]||[];
 const byWeek=new Map();
 allLogs().forEach(log=>{const week=Number(log.week);if(!Number.isFinite(week))return;(log.items||[]).filter(item=>codes.includes(item.id)).forEach(item=>(item.sets||[]).forEach(set=>{const kg=Number(set.kg),reps=Number(set.reps);if(kg>0&&reps>0){const prev=byWeek.get(week)||0;if(kg>prev)byWeek.set(week,kg)}}))});
 return [...byWeek.entries()].sort((a,b)=>a[0]-b[0]).map(([week,value])=>({week,value}));
}
function weeklyLoadSVG(metric){
 const values=weeklyLoadSeries(metric),unit='kg';
 if(!values.length)return metric==='pullups'?'<div class="empty">Aucune charge ajoutée enregistrée pour les tractions. Les répétitions au poids du corps restent visibles dans la courbe de performance ci-dessous.</div>':'<div class="empty">Aucune charge réelle enregistrée pour cet exercice. Valide des séries dans Programme pour démarrer ce suivi hebdomadaire.</div>';
 const WIDTH=560,HEIGHT=230,PX=44,PY=20,PYB=190,ceil=Math.max(2,Math.ceil(Math.max(...values.map(x=>x.value))*1.12));
 const x=i=>PX+(values.length===1?(WIDTH-PX-24)/2:(values[i].week-values[0].week)*(WIDTH-PX-24)/(values[values.length-1].week-values[0].week)),y=v=>PYB-(v/ceil)*(PYB-PY);
 const ticks=Array.from({length:4},(_,i)=>ceil*i/3),segments=[];let current=[];
 values.forEach((d,i)=>{if(i&&d.week!==values[i-1].week+1){if(current.length)segments.push(current);current=[]}current.push({x:x(i),y:y(d.value)})});if(current.length)segments.push(current);
 const paths=segments.filter(s=>s.length>1).map(s=>'<path d="'+s.map((p,i)=>(i?'L':'M')+p.x.toFixed(1)+','+p.y.toFixed(1)).join(' ')+'" fill="none" stroke="#83edc8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>').join('');
 const points=values.map((d,i)=>'<circle cx="'+x(i).toFixed(1)+'" cy="'+y(d.value).toFixed(1)+'" r="5" fill="#83edc8" stroke="#162639" stroke-width="2"><title>Semaine '+d.week+' : '+v4Fmt(d.value)+' '+unit+' (charge réellement saisie)</title></circle>').join('');
 const labels=values.map((d,i)=>'<text x="'+x(i).toFixed(1)+'" y="'+(HEIGHT-10)+'" text-anchor="middle" fill="#93aab9" font-size="10">S'+String(d.week).padStart(2,'0')+'</text>').join('');
 return '<div class="chart-wrap"><svg viewBox="0 0 '+WIDTH+' '+HEIGHT+'" role="img" aria-label="Charge maximale réellement utilisée par semaine, en kilogrammes">'+ticks.map(v=>'<line x1="'+PX+'" y1="'+y(v).toFixed(1)+'" x2="'+(WIDTH-20)+'" y2="'+y(v).toFixed(1)+'" stroke="#2b4156" stroke-dasharray="3 5"/><text x="'+(PX-8)+'" y="'+(y(v)+4).toFixed(1)+'" text-anchor="end" fill="#90a4b8" font-size="10">'+Math.round(v)+'</text>').join('')+paths+points+labels+'</svg><div class="chart-legend">Charge maximale réellement saisie dans les séries validées de chaque semaine. Une semaine sans séance enregistrée reste absente ; les charges proposées ne sont jamais comptées.</div><div class="forge-kpi-grid" style="margin-top:10px">'+values.map(d=>'<div class="forge-kpi"><label>Semaine '+String(d.week).padStart(2,'0')+'</label><strong>'+v4Fmt(d.value)+' kg</strong><span>charge réelle la plus élevée</span></div>').join('')+'</div></div>';
}
function renderJournal(){const logs=allLogs(),metric=state.chartMetric||'bench',metricLabels={pullups:'Tractions',bench:'Développé couché',squat:'Squat',dead:'Soulevé de terre'};
 const results=DATA.targets.map(t=>{const data=bestMetric(t.key);return `<tr><td><strong>${h(t.title)}</strong></td><td>${t.target} ${t.key==='pullups'?'rép.':'kg'}</td><td>${data?.best?`${data.best.value} ${t.key==='pullups'?'rép.':'kg'} ${data.best.tested?'(série réelle)':'(estimé)'}`:'—'}</td><td>${data?.tested?`${data.tested.value} ${t.key==='pullups'?'rép.':'kg'}`:'Non testé'}</td></tr>`}).join('');
 const history=logs.length?logs.map(l=>`<div class="history-item"><div><strong>S${String(l.week).padStart(2,'0')} · ${l.session} — ${h(sessionName(l.week,l.session))}</strong><p>${new Date(l.completedAt).toLocaleDateString('fr-FR')} · ${l.duration} min prévues · ${l.items.reduce((n,e)=>n+e.sets.length,0)} séries renseignées · Fatigue ${l.fatigue||'—'}/10</p></div><div class="button-group"><button class="btn-quiet btn-sm" data-open-session="${l.week}|${l.session}">Modifier</button><button class="btn-quiet btn-sm btn-danger" data-delete="${l.week}|${l.session}">Effacer</button></div></div>`).join(''):`<div class="empty">Aucune séance validée pour le moment. Renseigne tes séries dans l’onglet Programme puis valide la séance.</div>`;
 return `${pageHeader('Mes performances','Historique et progression','Compare tes résultats mesurés à tes objectifs. Une estimation de 1RM n’est jamais affichée comme un test validé.')}
 <div class="panel"><div class="panel-header"><h3>Comparaison avec les objectifs</h3>${statusTag('Valeurs testées séparées','blue')}</div><div class="table-scroll"><table class="compare-table"><thead><tr><th>Exercice</th><th>Objectif</th><th>Meilleure mesure / estimation</th><th>Test à 1 répétition</th></tr></thead><tbody>${results}</tbody></table></div></div>
 <div class="panel" style="margin-top:15px"><div class="panel-header"><h3>Charge maximale réelle par semaine</h3><span class="pill">Séries validées uniquement</span></div><label class="muted micro" for="chartMetric">Même exercice que la courbe ci-dessous</label>${weeklyLoadSVG(metric)}</div>\n <div class="grid-2 large-stack" style="margin-top:15px"><div class="panel"><div class="panel-header"><h3>Courbe d’évolution</h3></div><label class="muted micro" for="chartMetric">Exercice</label><select id="chartMetric" class="select-field" style="display:block;margin:6px 0 13px">${Object.entries(metricLabels).map(([k,l])=>`<option value="${k}" ${k===metric?'selected':''}>${l}</option>`).join('')}</select>${chartSVG(metric)}</div>
 <div class="panel"><h3>Statistiques utiles</h3><div class="grid-2"><div class="kpi"><div class="kpi-head">Séances enregistrées</div><div class="big-number">${logs.length}</div></div><div class="kpi"><div class="kpi-head">Fatigue moyenne</div><div class="big-number">${logs.filter(l=>l.fatigue).length?(logs.filter(l=>l.fatigue).reduce((n,l)=>n+Number(l.fatigue),0)/logs.filter(l=>l.fatigue).length).toFixed(1):'—'} <em>/ 10</em></div></div></div><div class="divider"></div><p><strong>À compléter :</strong> soulevé de terre de référence et vrais tests 1RM si souhaités. Les performances de départ déclarées ne sont pas des séances enregistrées.</p><div class="section-tip">Un pic de fatigue ou une baisse de performance est un signal pour alléger : le site ne te force jamais à augmenter la charge.</div></div></div>
 <div class="h2line"><h2>Historique détaillé</h2><button class="btn-quiet btn-sm" data-export="csv">↓ Exporter CSV</button></div><div class="panel"><div class="log-list">${history}</div></div>`;
}
function renderConseils(){const weight=Number(DB.weight)||80,l=Math.round(weight*1.6),u=Math.round(weight*2.0);
 return `${pageHeader('Accompagnement','Nutrition, mobilité et récupération','Des repères pratiques, sans calories ni charges inventées. Ajuste selon ton état, ton poids.')}
 <div class="grid-3"><div class="kpi"><div class="kpi-head">Apport protéique journalier</div><div class="big-number" style="font-size:23px">${l}–${u} <em>g</em></div><div class="kpi-desc">1,6–2,0 g/kg pour ${weight} kg (repère indicatif ISSN)</div></div><div class="kpi"><div class="kpi-head">Fréquence de force</div><div class="big-number">3 <em>+ 1</em></div><div class="kpi-desc">3 principales + 1 facultative, récupération d’abord</div></div><div class="kpi"><div class="kpi-head">Avant l’effort</div><div class="big-number">5–10 <em>min</em></div><div class="kpi-desc">Échauffement dynamique + séries de montée en charge</div></div></div>
 <div class="h2line"><h2>Nutrition adaptée à ton entraînement</h2><span class="subdued">Pour un poids stable autour de 80 kg</span></div>
 <div class="tips-grid"><div class="tip-card"><span class="tip-num">01</span><h3>Protéines réparties dans la journée</h3><p>Repère calculé à partir de ton poids : ${l} à ${u} g/jour. Répartis en plusieurs repas, en favorisant des sources alimentaires variées.</p><p>Exemples : œufs, poissons, viandes, légumineuses, yaourt/skyr, tofu. La whey est facultative.</p></div>
 <div class="tip-card"><span class="tip-num">02</span><h3>Glucides et énergie</h3><p>Adapte riz, pâtes, pain, fruits ou pommes de terre à la charge de musculation. Évite le déficit énergétique volontaire si tu veux récupérer et progresser.</p><p>Après une séance difficile, un repas avec glucides et protéines est pratique. Les besoins ne sont pas identiques chaque jour.</p></div>
 <div class="tip-card"><span class="tip-num">03</span><h3>Hydratation et sommeil</h3><p>Bois régulièrement, davantage selon la chaleur et ta transpiration. Après une séance, remplace progressivement les pertes hydriques et mange normalement.</p><p>Privilégie des horaires de sommeil réguliers, surtout pendant les semaines lourdes.</p></div></div>
 <div class="h2line"><h2>Routine mobilité intégrée</h2></div>
 <div class="tips-grid"><div class="tip-card"><span class="tip-num">A</span><h3>Avant haut du corps · 6 à 8 min</h3><ul><li>Cercles d’épaules 30 s</li><li>Band pull-aparts 2 × 12</li><li>Rotation thoracique 6/côté</li><li>Scapular push-ups 2 × 8</li><li>3–5 séries progressives au couché</li></ul></div>
 <div class="tip-card"><span class="tip-num">B</span><h3>Avant jambes · 8 à 10 min</h3><ul><li>Marche ou vélo facile 3 min</li><li>Mobilité cheville genou au mur 8/côté</li><li>Ouvertures de hanches 8/côté</li><li>Squats lents à vide 10</li><li>3–5 montées en charge au squat / SDT</li></ul></div>
 <div class="tip-card"><span class="tip-num">C</span><h3>Après séance · 5 à 8 min</h3><ul><li>Marche lente 2 min</li><li>Étirement doux fléchisseurs de hanche 20–30 s/côté</li><li>Pectoraux ou dorsaux doux 20–30 s</li><li>Respiration calme 2 min</li><li>Ne jamais forcer une zone douloureuse</li></ul></div></div>
 <div class="h2line"><h2>Références vérifiables</h2></div><div class="panel"><p>Le calendrier et les séries sont une proposition individualisée, pas un protocole validé directement par une étude. Les principes de travail musculaire, nutrition et récupération s’appuient notamment sur les références ci-dessous.</p><div class="source-list">${DATA.sources.map(s=>`<a href="${h(s.url)}" target="_blank" rel="noopener noreferrer">${h(s.label)} ↗</a>`).join('')}</div></div>`;
}
function renderReglages(){return `${pageHeader('Données et sauvegardes','Ton espace personnel','Ton suivi est enregistré localement. Tu peux activer une synchronisation privée dans la section ci-dessous.')}
 <div class="grid-2 large-stack"><div class="panel"><h3>Mes paramètres</h3><div class="field"><label for="settingsWeight">Poids du corps de référence (kg)</label><div class="weightblock"><input type="number" step="0.1" id="settingsWeight" min="35" max="250" value="${h(DB.weight??80)}"><button class="btn" id="saveWeight">Enregistrer</button></div></div><div class="divider"></div><p>Objectifs configurés : ${DATA.targets.map(t=>h(t.title)+" "+t.target+" "+h(t.unit)).join(" · ")}. Leurs réalisations restent à confirmer par des résultats enregistrés.</p><p>Départ du cycle : <strong>${fullDate(DATA.start)}</strong> · Fin : <strong>${fullDate(programWeeks().at(-1).end)}</strong>.</p></div>
 <div class="panel"><h3>Exporter et importer mes résultats</h3><p>Exporte tes séances et brouillons en JSON pour conserver une sauvegarde ou transférer manuellement tes données sur un autre iPhone.</p><div class="button-group"><button class="btn" data-export="json">↓ Sauvegarder JSON</button><button class="btn-secondary" data-export="csv">↓ Exporter CSV</button></div><div class="divider"></div><div class="field"><label for="importJSON">Importer une sauvegarde JSON FORGE</label><input id="importJSON" type="file" accept=".json,application/json" style="width:100%"></div><p class="micro muted">L’import remplace les données locales après confirmation. Garde toujours une copie de ton export.</p></div></div>
 <div class="grid-2 large-stack" style="margin-top:15px"><div class="panel"><h3>Mes PDF</h3><div class="session-list-compact"><div class="rowline"><strong>Programme actuel</strong><a class="btn-secondary btn-sm" download href="pdf/FORGE-programme-complet-16-semaines.pdf">↓ PDF</a></div><div class="rowline"><strong>Les 4 séances de la semaine ${state.week}</strong><a class="btn-secondary btn-sm" download href="${downloadWeekUrl(state.week)}">↓ PDF</a></div></div><p>Pour une fiche adaptée à ta forme, ton matériel et ta durée, choisis une séance dans Programme.</p></div><div class="panel"><h3>Confidentialité et suppression</h3><p>Les validations sont stockées localement avec <code>localStorage</code>. Effacer les données du navigateur peut effacer tes entraînements.</p><button class="btn-quiet btn-danger" id="deleteAll">Supprimer mes données locales</button></div></div>`}
function collectDraft(){const form=$('#logger');if(!form)return null;const id=form.dataset.sessionlog;const old=DB.drafts[id]||{};const entries={};$$('[data-ex]',form).forEach(inp=>{const exid=inp.dataset.ex,i=+inp.dataset.i,field=inp.dataset.field;if(!entries[exid])entries[exid]=[];if(!entries[exid][i])entries[exid][i]={};entries[exid][i][field]=inp.value});const val=(name)=>$(`[data-meta="${name}"]`,form)?.value??'';return {entries,weight:val('weight'),fatigue:val('fatigue'),recovery:val('recovery'),rpe:val('rpe'),notes:val('notes'),victory:val('victory'),duration:state.duration,venue:state.venue}}
function saveDraft(){const d=collectDraft();if(!d)return false;DB.drafts[keyFor(state.week,state.session)]=d;return saveDB()}
function confirmSession(){const draft=collectDraft();if(!draft)return;const w=wk(),s=currentWorkout();
 const items=exFiltered(s).map(ex=>({id:ex.id,name:state.venue==='domicile'&&w.mode==='salle'?ex.home:ex.name,sets:(draft.entries[ex.id]||[]).filter(st=>st&&num(st.reps)>0).map(st=>({kg:st.kg===''?null:num(st.kg),reps:num(st.reps),rir:st.rir===''?null:num(st.rir)}))})).filter(x=>x.sets.length);
 if(!items.length){notify('Renseigne au moins une série réellement effectuée.');return}
 const weight=num(draft.weight);if(draft.weight!==''&&(!weight||weight<35||weight>250)){notify('Poids du corps invalide.');return}
 for(const f of ['fatigue','recovery','rpe'])if(draft[f]!==''&&(!num(draft[f])||num(draft[f])<1||num(draft[f])>10)){notify('Fatigue, récupération et RPE doivent être entre 1 et 10.');return}
 const id=keyFor(w.n,s.key),older=DB.sessions[id];
 DB.sessions[id]={week:w.n,session:s.key,completed:true,completedAt:new Date().toISOString(),duration:state.duration,venue:state.venue,weight:weight||null,fatigue:draft.fatigue||null,recovery:draft.recovery||null,rpe:draft.rpe||null,notes:draft.notes||'',items,partial:items.length<exFiltered(s).length};
 if(older?.completedAt)DB.sessions[id].completedAt=older.completedAt;DB.sessions[id].victory=draft.victory||'';localStorage.setItem('duo-win-force-'+id,JSON.stringify({text:draft.victory||'',at:Date.parse(DB.sessions[id].completedAt)}));if(weight)DB.weight=weight;delete DB.drafts[id];saveDB();notify(`Séance ${s.key} validée · ${items.length} exercices réels enregistrés`);render();
}
function exportCSV(){const rows=[['date','semaine','seance','duree_prevue_min','exercice','serie','charge_kg','repetitions_ou_secondes','RIR','fatigue','recuperation','RPE','poids_corps_kg','notes']];allLogs().forEach(l=>(l.items||[]).forEach(e=>(e.sets||[]).forEach((s,i)=>rows.push([l.completedAt,l.week,l.session,l.duration,e.name,i+1,s.kg??'',s.reps,s.rir??'',l.fatigue??'',l.recovery??'',l.rpe??'',l.weight??'',l.notes??'']))));const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';dl('\ufeff'+rows.map(x=>x.map(q).join(';')).join('\r\n'),'FORGE-mes-performances.csv','text/csv;charset=utf-8')}
function runAction(action){switch(action){case'json':dl(JSON.stringify({app:'FORGE',version:2,exportedAt:new Date().toISOString(),data:DB},null,2),'FORGE-sauvegarde.json');notify('Sauvegarde JSON créée.');break;case'csv':exportCSV();notify('Historique CSV exporté.');break;}}
function setPage(page){state.page=page;render();window.scrollTo({top:0,behavior:'instant'})}
document.addEventListener('click',e=>{
 const nav=e.target.closest('[data-nav]');if(nav){setPage(nav.dataset.nav);return}
 const week=e.target.closest('[data-week]');if(week){saveDraft();state.week=+week.dataset.week;state.session='A';saveUI();render();return}
 const sess=e.target.closest('[data-session]');if(sess){saveDraft();state.session=sess.dataset.session;saveUI();render();return}
 const dur=e.target.closest('[data-duration]');if(dur){saveDraft();state.duration=+dur.dataset.duration;saveUI();render();return}
 const venue=e.target.closest('[data-venue]');if(venue){saveDraft();state.venue=venue.dataset.venue;saveUI();render();return}
 const open=e.target.closest('[data-open-session]');if(open){const [n,s]=open.dataset.openSession.split('|');state.week=+n;state.session=s;saveUI();setPage('programme');return}
 const exp=e.target.closest('[data-export]');if(exp){runAction(exp.dataset.export);return}
 const del=e.target.closest('[data-delete]');if(del){const [n,s]=del.dataset.delete.split('|');if(confirm(`Effacer la validation de la séance S${n}-${s} ?`)){delete DB.sessions[keyFor(n,s)];saveDB();notify('Séance effacée.');render()}return}
 if(e.target.closest('#saveDraft')){saveDraft();notify('Brouillon enregistré sur cet appareil.');return}
 if(e.target.closest('#saveWeight')){const v=Number($('#settingsWeight')?.value);if(v>=35&&v<=250){DB.weight=v;saveDB();notify('Poids mis à jour.');render()}else notify('Poids invalide.');return}
 if(e.target.closest('#deleteAll')){if(confirm('Supprimer DÉFINITIVEMENT les séances et brouillons de ce navigateur ? Pense à exporter tes données avant.')){DB={sessions:{},drafts:{},weight:80,notes:'',flex:{modes:{},records:{},goals:{}}};FLEX=DB.flex;saveDB();notify('Données locales réinitialisées.');render()}return}
 if(e.target.closest('#quickPdf')){const a=document.createElement('a');a.href='pdf/FORGE-programme-complet-16-semaines.pdf';a.download='FORGE-programme-complet-16-semaines.pdf';a.click();return}
});
document.addEventListener('change',e=>{
 if(e.target.id==='chartMetric'){state.chartMetric=e.target.value;render();return}
 if(e.target.id==='importJSON'){
  const file=e.target.files?.[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const payload=JSON.parse(reader.result),obj=payload.data;if(payload.app!=='FORGE'||payload.version!==2||!obj||typeof obj.sessions!=='object'||typeof obj.drafts!=='object')throw Error('invalide');if(!confirm(`Importer cette sauvegarde et remplacer ${allLogs().length} séance(s) locale(s) ?`))return;DB=obj;if(!DB.flex||typeof DB.flex!=='object')DB.flex={modes:{},records:{},goals:{}};for(const kind of ['modes','records','goals'])if(!DB.flex[kind]||typeof DB.flex[kind]!=='object')DB.flex[kind]={};FLEX=DB.flex;saveDB();notify('Sauvegarde importée.');render()}catch{notify('Fichier JSON invalide ou non compatible avec FORGE.')}};reader.readAsText(file);return
 }
});
document.addEventListener('submit',e=>{if(e.target.id==='logger'){e.preventDefault();confirmSession()}});
/* FORGE 3 : nouvelles fonctionnalités intégrées sans migrer le stockage d'origine. */
const COACHKEY='forge-readiness-v1',AUTHKEY='forge-cloud-auth-v1';
if(!DB.calendar || typeof DB.calendar!=='object')DB.calendar={};
if(!DB.readiness || typeof DB.readiness!=='object')DB.readiness={};
let syncTimer=null,cloudAuth=(()=>{try{return JSON.parse(localStorage.getItem(AUTHKEY))||null}catch{return null}})();
window.addEventListener('storage',e=>{if(e.key==='sillage-v1'&&!document.querySelector('#logger :focus'))render()});
const getReadiness=()=>DB.readiness[keyFor(state.week,state.session)]||{fatigue:'',recovery:'',sleep:'',soreness:''};
function recommendation(){const r=getReadiness(),fat=+r.fatigue||0,rec=+r.recovery||0,sl=+r.sleep||0,so=+r.soreness||0;const severe=fat>=8||(rec&&rec<=3)||so>=8||(sl&&sl<5),moderate=fat>=6||(rec&&rec<=5)||so>=6||(sl&&sl<7);return {level:severe?'prudence':moderate?'alléger':'normal',duration:severe?30:moderate?45:state.duration,txt:severe?'Récupération prioritaire : reporter la séance si douleurs ou fatigue importantes. Si tu t’entraînes, 30 min très faciles et sans série à l’échec.':moderate?'Proposition : 45 min, réduire le volume et conserver au moins 3 répétitions en réserve.':(fat||rec||sl||so)?'Récupération compatible avec la séance prévue, si l’échauffement confirme de bonnes sensations.':'Renseigne ton état pour obtenir une suggestion. Aucun changement automatique.'}}
function readinessBlock(){const r=getReadiness(),v=recommendation();return `<section class="coach-card"><span class="eyebrow">COACH · AJUSTEMENT DU JOUR</span><h3>Comment tu te sens avant la séance ?</h3><div class="coach-grid"><div><label>Fatigue / 10<select data-ready="fatigue"><option value="">—</option>${Array.from({length:10},(_,i)=>`<option ${+r.fatigue===i+1?'selected':''}>${i+1}</option>`).join('')}</select></label></div><div><label>Récupération / 10<select data-ready="recovery"><option value="">—</option>${Array.from({length:10},(_,i)=>`<option ${+r.recovery===i+1?'selected':''}>${i+1}</option>`).join('')}</select></label></div><div><label>Sommeil (heures)<input type="number" min="0" max="15" step="0.5" data-ready="sleep" value="${h(r.sleep)}" placeholder="—"></label></div><div><label>Courbatures / 10<select data-ready="soreness"><option value="">—</option>${Array.from({length:10},(_,i)=>`<option ${+r.soreness===i+1?'selected':''}>${i+1}</option>`).join('')}</select></label></div></div><div class="coach-outcome"><strong>${v.level==='normal'?'Bilan : séance adaptable':v.level==='alléger'?'Bilan : séance allégée':'Bilan : récupération prioritaire'}</strong><div class="forge-mini">${v.txt}</div></div><div class="forge-quick"><button type="button" class="btn-secondary" data-applyready="1">${v.level==='normal'?'Garder mon format':`Choisir ${v.duration} min`}</button></div><p class="forge-syncnotice">Suggestion indicative : ton choix final reste libre. En cas de douleur anormale, arrête et demande un avis adapté.</p></section>`}
const weekdays=['Lun','Mar','Mer','Jeu','Ven','Sam','Dim'];
const dayDate=(w,i)=>{const d=new Date(w.start+'T12:00:00');d.setDate(d.getDate()+i);return d.toISOString().slice(0,10)};
const planOpts=[['A','Musculation A · haut'],['B','Musculation B · bas'],['C','Musculation C · full body'],['D','Musculation D · option'],['rest','Récupération / mobilité']];
function renderAgenda(){const w=wk();const suggestions=['A · Haut du corps','Repos','B · Bas du corps','Repos','C · Full body','D · Facultative / repos','Repos'];return `${pageHeader('Planning personnalisé','Agenda de musculation','Ajoute ou déplace tes activités selon tes disponibilités. Les propositions grises ne sont pas des séances effectuées.',`<button class="btn-secondary" data-nav="programme">Retour aux séances</button>`)}<div class="panel"><h3>Choisir la semaine</h3>${renderWeekButtons()}<button class="btn-secondary" data-field-week>Ma semaine dans Calendrier</button></div><div class="panel"><div class="panel-header"><h3>Semaine ${w.n} · ${h(w.name)}</h3>${statusTag('Planning modifiable','blue')}</div><div class="forge-agenda">${weekdays.map((day,i)=>{const iso=dayDate(w,i),ev=DB.calendar[iso]||[],t=dd(iso).toLocaleDateString('fr-FR',{day:'numeric',month:'short'});return `<div class="agenda-cell"><h3>${day} <span class="date">${t}</span></h3>${ev.map((x,j)=>!planOpts.some(([key])=>key===x.type) ? '' : `<div class="agenda-task">${h((planOpts.find(z=>z[0]===x.type)||['',x.type])[1])}<button type="button" data-del-day="${iso}|${j}" aria-label="Supprimer">×</button></div>`).join('')}<p class="suggest">Piste : ${w.n===1?'Récupération':suggestions[i]}</p><select aria-label="Ajouter activité ${day}" data-day-picker="${iso}"><option value="">Ajouter une activité</option>${planOpts.map(([v,n])=>`<option value="${v}">${n}</option>`).join('')}</select><button type="button" class="btn-quiet" data-add-day="${iso}">+ Ajouter</button></div>`}).join('')}</div></div><p class="forge-mini">Cette vue concerne uniquement la planification ; renseigne tes séries réellement effectuées dans Programme, puis enregistre ton bilan.</p>`}
function calendarWarnings(w){let x=[];for(let i=1;i<7;i++){const day=dayDate(w,i),before=dayDate(w,i-1),events=DB.calendar[day]||[],prev=DB.calendar[before]||[];if(events.some(y=>y.type==='run-long')&&prev.some(y=>y.type==='B'))x.push(`Sortie longue ${weekdays[i]} après la séance jambes ${weekdays[i-1]} : essaie d’espacer ces efforts.`)}return x.map(t=>`<div class="notice danger-notice">${h(t)}</div>`).join('')}
function enhancedStats(){const logs=allLogs();const volume=l=>(l.items||[]).reduce((sum,x)=>sum+(x.sets||[]).reduce((ss,s)=>ss+((Number(s.kg)||0)*(Number(s.reps)||0)),0),0);const total=logs.reduce((a,l)=>a+volume(l),0);const sets=logs.reduce((a,l)=>a+(l.items||[]).reduce((b,x)=>b+(x.sets||[]).length,0),0);const weeks=programWeeks().map(w=>logs.filter(l=>l.week===w.n).reduce((a,l)=>a+volume(l),0));const max=Math.max(...weeks,1);const n=Math.round(logs.filter(l=>l.fatigue).reduce((a,l)=>a+Number(l.fatigue),0)/Math.max(1,logs.filter(l=>l.fatigue).length)*10)/10;
 return `<div class="h2line"><h2>Analyse de mon entraînement</h2>${statusTag('Mesures réelles uniquement','blue')}</div><div class="forge-kpi-grid"><div class="forge-kpi"><label>Volume externe renseigné</label><strong>${Math.round(total).toLocaleString('fr-FR')} kg</strong><span class="forge-mini">Charge × répétitions, hors poids de corps</span></div><div class="forge-kpi"><label>Séries saisies</label><strong>${sets}</strong><span class="forge-mini">Toutes séances validées</span></div><div class="forge-kpi"><label>Fatigue moyenne</label><strong>${logs.some(l=>l.fatigue)?n+'/10':'—'}</strong><span class="forge-mini">Auto-déclarée après séance</span></div></div><div class="panel"><h3>Volume d'entraînement par semaine</h3><div class="forge-bar-chart" aria-label="Volume soulevé par semaine">${weeks.map((v,i)=>`<div class="forge-bar" title="S${i+1} : ${Math.round(v)} kg" style="height:${Math.max(2,v/max*100)}%"><small>${i+1}</small></div>`).join('')}</div><p class="forge-mini">Le volume ne couvre que les séries dont une charge et des répétitions ont été saisies. Les tractions au poids du corps ne sont pas additionnées en kilogrammes.</p></div>`}
function cloudSection(){const on=!!cloudAuth?.token;return `<div class="panel forge-cloud"><div class="panel-header"><h3>Synchronisation cloud privée</h3>${statusTag(on?'Compte connecté':'Compte non connecté',on?'':'orange')}</div><p>Stockage privé Vercel, HTTPS, compte protégé par mot de passe. Tu conserves une copie locale ; la synchronisation fonctionne une fois connecté et en ligne.</p>${on?`<div class="cloud-st">Connecté à <strong>${h(cloudAuth.username)}</strong><br>Dernier état : <span id="forge-cloud-status">Prêt à synchroniser</span></div><div class="forge-quick"><button type="button" class="btn" data-cloud="sync">↑ Synchroniser maintenant</button><button type="button" class="btn-secondary" data-cloud="pull">↓ Récupérer et fusionner</button><button type="button" class="btn-quiet" data-cloud="logout">Déconnecter</button></div>`:`<p class="forge-mini">Crée ton compte une seule fois, ou connecte-toi sur un autre appareil. Les données locales existantes seront fusionnées sans effacer tes séances validées.</p><div class="cloud-grid"><div><label>Identifiant personnel</label><input id="forge-cloud-user" autocomplete="username" placeholder="ex. mon-forge-2026" maxlength="60"></div><div><label>Mot de passe (12 caractères minimum)</label><input id="forge-cloud-pass" autocomplete="current-password" type="password" minlength="12" placeholder="Choisir un mot de passe solide"></div></div><div class="forge-quick"><button type="button" class="btn" data-cloud="register">Créer mon compte</button><button type="button" class="btn-secondary" data-cloud="login">Me connecter</button></div><div class="forge-syncnotice">Ne réutilise pas ton mot de passe habituel. La connexion doit être renouvelée après expiration de la session. Aucune donnée n’est envoyée avant ton accord.</div>`}<p id="forge-cloud-msg" class="forge-syncnotice" role="status">${on?'La sauvegarde automatique se déclenche après une modification locale.':'La sauvegarde locale reste disponible même sans compte.'}</p></div>`}
function augmentPage(){if(state.page==='dashboard'){const target=el.querySelector('.hero-card');if(target)target.insertAdjacentHTML('afterend',`<div class="forge-quick"><button type="button" class="btn" data-nav="agenda">▦ Mon agenda de musculation</button><button type="button" class="btn-secondary" data-nav="programme">▶ Séance du jour</button></div>`)}if(state.page==='programme'){const detail=el.querySelector('.session-detail');if(detail)detail.insertAdjacentHTML('beforebegin',readinessBlock());}if(state.page==='journal')el.insertAdjacentHTML('beforeend',enhancedStats());if(state.page==='reglages')el.insertAdjacentHTML('beforeend',cloudSection());}
async function callCloud(action,data={}){const resp=await fetch('/api/sync',{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json',...(cloudAuth?.token?{'Authorization':'Bearer '+cloudAuth.token}:{})},body:JSON.stringify({action,...data})});const j=await resp.json().catch(()=>({error:'Réponse invalide'}));if(!resp.ok){const stage=resp.status===401||resp.status===403?'Authentification':resp.status>=500?'Serveur de sauvegarde':'Validation de la demande';throw Error(stage+' · '+resp.status)}if(j.error)throw Error('Réponse du serveur invalide');return j}
function mergeDB(remote){if(!remote||!remote.sessions)return;for(const [k,s] of Object.entries(remote.sessions||{})){const l=DB.sessions[k];if(!l||new Date(s.completedAt||0)>new Date(l.completedAt||0))DB.sessions[k]=s}for(const [k,v] of Object.entries(remote.drafts||{}))if(!DB.drafts[k])DB.drafts[k]=v;for(const [k,v] of Object.entries(remote.calendar||{}))if(!DB.calendar[k]||!DB.calendar[k].length)DB.calendar[k]=v;for(const [k,v] of Object.entries(remote.readiness||{}))if(!DB.readiness[k])DB.readiness[k]=v;if(!DB.weight&&remote.weight)DB.weight=remote.weight;saveDB();}
function syncMessage(s){window.forgeSyncStatus=String(s||'');const el=document.getElementById('forge-cloud-msg');if(el)el.textContent=s;const st=document.getElementById('forge-cloud-status');if(st)st.textContent=s;window.dispatchEvent(new Event('forge-sync-status'))}
async function syncPush(silent=false){if(!cloudAuth?.token||!navigator.onLine){syncMessage(navigator.onLine?'Compte FORGE non connecté · données locales conservées.':'Hors ligne · données locales conservées.');return}if(window.__forgeSyncBusy)return;window.__forgeSyncBusy=true;syncMessage('Sauvegarde FORGE en cours…');try{const payload=JSON.parse(JSON.stringify(DB));const result=await callCloud('push',{data:payload});syncMessage('Sauvegarde cloud FORGE confirmée à '+new Date().toLocaleTimeString('fr-FR'));return result}catch(e){syncMessage('Sauvegarde FORGE non confirmée · '+e.message);if(/session|expir|authentif|connect/i.test(e.message)){/* Ne jamais effacer les données locales. */}}finally{window.__forgeSyncBusy=false;window.dispatchEvent(new Event('forge-sync-status'))}}
window.forgeSync=()=>syncPush(false);
function queueSync(){if(!cloudAuth?.token)return;clearTimeout(syncTimer);syncTimer=setTimeout(()=>syncPush(true),2400)}
async function cloudAction(action){if(action==='logout'){cloudAuth=null;localStorage.removeItem(AUTHKEY);render();return}if(action==='sync'){await syncPush(false);return}if(action==='pull'){try{const r=await callCloud('pull');mergeDB(r.data);render();syncMessage('Données cloud fusionnées avec les données locales.');}catch(e){syncMessage(e.message)}return}const username=(document.getElementById('forge-cloud-user')?.value||'').trim().toLowerCase(),password=(document.getElementById('forge-cloud-pass')?.value||'');if(!/^[a-z0-9._-]{4,60}$/.test(username)){syncMessage('Identifiant : 4 à 60 caractères (lettres, chiffres, . _ -).');return}if(password.length<12){syncMessage('Mot de passe d’au moins 12 caractères.');return}syncMessage('Connexion sécurisée en cours…');try{const res=await callCloud(action,{username,password,...(action==='register'?{data:DB}:{})});cloudAuth={username,token:res.token};localStorage.setItem(AUTHKEY,JSON.stringify(cloudAuth));if(action==='login'){try{const r=await callCloud('pull');mergeDB(r.data);await syncPush(true)}catch(e){syncMessage('Connecté mais récupération impossible : '+e.message)}}render();syncMessage('Compte connecté. Les séances locales sont conservées.');}catch(e){syncMessage('Échec : '+e.message)}}
/* Ajout de nouveaux événements à la suite des écouteurs historiques. */
document.addEventListener('click',e=>{let t=e.target.closest('[data-applyready]');if(t){state.duration=recommendation().duration;saveUI();render();notify('Durée modifiée. Tu gardes le dernier mot sur la séance.');return}t=e.target.closest('[data-add-day]');if(t){const d=t.dataset.addDay,v=document.querySelector(`[data-day-picker="${d}"]`)?.value;if(!v){notify('Choisis une activité.');return}if(!DB.calendar[d])DB.calendar[d]=[];DB.calendar[d].push({type:v,addedAt:new Date().toISOString()});saveDB();render();return}t=e.target.closest('[data-del-day]');if(t){const [d,n]=t.dataset.delDay.split('|');if(DB.calendar[d])DB.calendar[d].splice(+n,1);saveDB();render();return}t=e.target.closest('[data-cloud]');if(t){cloudAction(t.dataset.cloud);return}});
document.addEventListener('change',e=>{const t=e.target.closest('[data-ready]');if(t){DB.readiness[keyFor(state.week,state.session)]={...getReadiness(),[t.dataset.ready]:t.value};saveDB();const v=recommendation(),out=document.querySelector('.coach-outcome');if(out){out.innerHTML=`<strong>${v.level==='normal'?'Bilan : séance adaptable':v.level==='alléger'?'Bilan : séance allégée':'Bilan : récupération prioritaire'}</strong><div class="forge-mini">${v.txt}</div>`}const btn=document.querySelector('[data-applyready]');if(btn)btn.textContent=v.level==='normal'?'Garder mon format':`Choisir ${v.duration} min`;}});
window.addEventListener('online',()=>queueSync());
/* Aucune modification de DB.sessions existants et des clés de sauvegarde forge-v2-2026. */

/* FORGE V4 — ajouts rétrocompatibles, sans migration des séances d'origine. */
if(!DB.v4 || typeof DB.v4!=='object') DB.v4={};
for(const k of ['tests','nutrition','garminRuns','reportNotes'])if(!DB.v4[k]||typeof DB.v4[k]!=='object') DB.v4[k]={};
const v4=DB.v4;
let v4tab='charges',v4Technique='',v4Week=state.week,v4CloudMsg='';
const v4Today=()=>new Date().toLocaleDateString('sv-SE');
const v4Fmt=n=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:1});
const v4Date=x=>new Date(x+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
const v4Esc=h;
const v4Safe=(n,fallback=0)=>Number.isFinite(Number(n))?Number(n):fallback;
const v4RunOn=(date)=>Object.values(v4.garminRuns||{}).filter(x=>x&&x.date===date&&x.type==='running');
const v4ActivitiesOn=date=>(DB.calendar?.[date]||[]).filter(x=>['run-easy','run-quality','run-long'].includes(x.type));
const v4TrainingStress=()=>{
 // Uniquement les courses effectivement importées, avec les doublons Garmin/CSV filtrés.
 // Les événements prévus dans l'agenda ne sont jamais traités comme des activités réalisées.
 const w=wk(),runs=forgeUniqueRuns().filter(x=>x.date>=w.start&&x.date<=w.end);
 return {runs:runs.length,km:Math.round(runs.reduce((a,x)=>a+Number(x.distanceKm),0)*10)/10,hard:runs.filter(x=>Number(x.durationMin)>=90||Number(x.distanceKm)>=18).length};
};
function v4LatestExercise(exId){
 for(const l of allLogs())for(const item of l.items||[])if(item.id===exId&&item.sets?.length){const sets=item.sets.filter(s=>Number(s.reps)>0);if(sets.length)return {sets,log:l};}
 return null;
}
function v4TargetReps(e){const list=String(e.planned_reps||'').match(/\d+/g)||[];return list.length?{min:Number(list[0]),max:Number(list[1]||list[0])}:null;}
function v4Progression(ex){
 const last=v4LatestExercise(ex.id),r=v4TargetReps(ex),stress=v4TrainingStress(),ready=recommendation();
 if(!last||!r)return {load:null,text:'Aucune série précédente : choisis une charge maîtrisée et note tes répétitions.',type:'neutral'};
 const s=last.sets,loaded=s.filter(x=>Number(x.kg)>0),nums=s.map(x=>Number(x.reps)),minRep=Math.min(...nums),rir=s.map(x=>Number(x.rir)).filter(x=>Number.isFinite(x)&&x>=0),avgRir=rir.length?rir.reduce((a,b)=>a+b,0)/rir.length:null;
 const base=loaded.length?Number(loaded[0].kg):null;
 let action='maintien',delta=0;
 if(minRep>=r.max&&avgRir!==null&&avgRir>=Math.max(2,ex.planned_rir)&&ready.level==='normal'){action='augmentation';delta=ex.id==='squat'||ex.id==='dead'?5:2.5}
 else if(minRep<r.min-1||ready.level==='prudence'){action='allégement';delta=base? -Math.max(2.5,Math.round(base*0.05/2.5)*2.5):0;}
 const proposed=base?Math.max(0,Math.round((base+delta)*2)/2):null;
 let label=action==='augmentation'?'Progression envisageable':action==='allégement'?'Réduction ou maintien prudent':'Maintenir pour consolider';
 if(base===null)label='Progression en répétitions';
 const description=base!==null?`${v4Fmt(base)} kg lors de la dernière séance → ${v4Fmt(proposed)} kg proposés`:`Dernière série : ${Math.max(...nums)} répétitions au poids du corps`;
 return {load:proposed,previous:base,lastSets:s,text:`${label}. ${description}. Décision facultative, à confirmer après échauffement.`,type:action};
}
function v4Warmup(ex,kg){
 if(!kg||kg<10)return 'Aucune charge de travail connue : commence léger et augmente progressivement avec une technique contrôlée.';
 const round=n=>Math.round(n/2.5)*2.5;
 const sets=[{pct:0.4,reps:6},{pct:0.6,reps:4},{pct:0.8,reps:2}].map(z=>`${v4Fmt(round(z.pct*kg))} kg × ${z.reps}`);
 return `${sets.join(' · ')}. Séries d’échauffement non comptées dans les séries de travail. Adapter si besoin.`;
}
const v4PrimaryIds=['bench','squat','dead','pullbw','pullw'];
const v4Library=(()=>{const seen=new Map();for(const w of DATA.weeks)for(const s of w.workouts)for(const ex of s.exercises)if(!seen.has(ex.id))seen.set(ex.id,ex);return [...seen.values()]})();
const v4Cues={
 bench:{setup:'Pieds au sol, yeux sous la barre, omoplates serrées, prise confortable et poignets alignés.',action:'Descends sous contrôle vers le bas des pectoraux puis pousse en gardant les appuis stables.',breath:'Inspire avant la descente, stabilise le tronc puis expire pendant la poussée.',mistake:'Évite de rebondir la barre, de décoller les fesses et de casser les poignets.'},
 squat:{setup:'Pieds à largeur confortable, barre stable, tronc gainé et regard fixe.',action:'Fléchis hanches et genoux dans une amplitude contrôlée, puis remonte en poussant le sol.',breath:'Inspire et gaine avant de descendre ; expire lors du passage difficile.',mistake:'Évite l’effondrement du tronc et les genoux qui rentrent exagérément.'},
 dead:{setup:'Barre près des tibias, pieds stables, dos neutre, épaules légèrement devant la barre.',action:'Pousse le sol, garde la barre proche et termine en extension de hanches sans te pencher en arrière.',breath:'Gaine avant de décoller la barre et relâche la pression entre les répétitions si nécessaire.',mistake:'Évite d’arracher la barre en arrondissant le dos ou de sur-étendre les lombaires.'},
 pullbw:{setup:'Départ en suspension stable, épaules engagées, prise qui ne provoque pas de douleur.',action:'Monte le menton au-dessus de la barre sans élan puis redescends avec contrôle.',breath:'Expire lors de la montée, inspire pendant la descente.',mistake:'Évite de balancer les jambes ou de réduire progressivement l’amplitude.'},
 pullw:{setup:'Même placement que pour les tractions strictes, lest seulement si la technique reste irréprochable.',action:'Monte sans élan, contrôle le bas du mouvement et reste loin de l’échec technique.',breath:'Expire en tirant, inspire en redescendant.',mistake:'Évite l’excès de lest et les tractions incomplètes.'}
};
function v4Cue(ex){const c=v4Cues[ex.id]||v4Cues[ex.id.replace(/[0-9]/g,'')];return c||{setup:'Installe-toi avec des appuis stables et une amplitude confortable.',action:ex.cue||'Exécute les répétitions à vitesse contrôlée.',breath:'Respire naturellement et garde un gainage confortable.',mistake:'Arrête si une douleur anormale apparaît ou si la technique se dégrade.'};}
function v4Diagram(ex){const kind=/squat|lunge|leg|step|presse|mollet|bulgar/i.test(ex.id+' '+ex.name)?'legs':/bench|push|incline|pompe|press|fly/i.test(ex.id+' '+ex.name)?'push':/dead|rdl|hinge|hip/i.test(ex.id+' '+ex.name)?'hinge':'pull';
 const common='<circle cx="70" cy="26" r="11" fill="none" stroke="#a0f1d5" stroke-width="4"/><path d="M69 37 L69 90" stroke="#a0f1d5" stroke-width="5" stroke-linecap="round"/>';
 const paths={legs:'<path d="M70 90 L48 135 L19 135 M70 90 L100 126 L130 126 M69 53 L39 72 M69 53 L105 67"/>',push:'<path d="M69 90 L45 138 M69 90 L101 138 M69 50 L40 68 L12 58 M69 50 L99 65 L128 50 M10 44 L130 44"/>',hinge:'<path d="M69 90 L44 138 M69 90 L93 138 M69 55 L111 82 L125 103 M69 55 L45 71 L25 93 M13 110 L140 110"/>',pull:'<path d="M69 90 L47 140 M69 90 L92 140 M69 48 L45 12 M69 48 L93 12 M20 10 L120 10"/>'};
 return `<svg viewBox="0 0 150 156" role="img" aria-label="Schéma indicatif pour ${h(ex.name)}" xmlns="http://www.w3.org/2000/svg"><rect x="1" y="1" width="148" height="154" rx="15" fill="#122d35" stroke="#30585d"/><g fill="none" stroke="#a0f1d5" stroke-width="5" stroke-linejoin="round" stroke-linecap="round">${common}${paths[kind]}</g><path d="M16 144H134" stroke="#526e76" stroke-width="2"/></svg>`;
}
function v4CoachTabs(){const tabs=[['charges','Charges'],['tests','Tests'],['technique','Technique'],['bilan','Bilan']];return `<div class="v4-tabs" role="tablist">${tabs.map(([key,t])=>`<button role="tab" aria-selected="${v4tab===key}" class="v4-tab ${v4tab===key?'active':''}" data-v4tab="${key}">${t}</button>`).join('')}</div>`;}
function v4RenderCoach(){
 const title={charges:'Prévoir la prochaine progression',tests:'Mes tests de force',technique:'Bibliothèque des mouvements',nutrition:'Nutrition de mes entraînements',bilan:'Mon bilan hebdomadaire',garmin:'Garmin Connect'}[v4tab];
 return `${pageHeader('FORGE V4 · Coach personnel',title,'Des recommandations calculées à partir de tes données, toujours à valider toi-même.')}
 ${v4CoachTabs()}${v4tab==='charges'?v4RenderCharges():v4tab==='tests'?v4RenderTests():v4tab==='technique'?v4RenderTechnique():v4tab==='nutrition'?v4RenderNutrition():v4tab==='bilan'?v4RenderBilan():v4RenderGarmin()}`;
}
function v4RenderCharges(){const w=wk(),s=currentWorkout(),es=exFiltered(s),stress=v4TrainingStress();return `<div class="panel"><div class="panel-header"><h3>Ta séance cible · S${w.n} ${s.key}</h3>${statusTag('Recommandations, pas des charges obligatoires','blue')}</div><div class="v4-inline"><select id="v4-week" aria-label="Semaine">${programWeeks().map(x=>`<option value="${x.n}" ${x.n===state.week?'selected':''}>Semaine ${x.n} · ${h(x.name)}</option>`).join('')}</select><select id="v4-session" aria-label="Séance">${w.workouts.map(x=>`<option value="${x.key}" ${x.key===state.session?'selected':''}>${x.key} · ${h(x.title)}</option>`).join('')}</select></div></div>
 ${es.filter(x=>x.kind==='principal'||x.priority<=3).map(e=>{const prop=v4Progression(e);return `<div class="panel v4-lift"><div class="v4-lift-head"><div><span class="eyebrow">EXERCICE CLÉ</span><h3>${h(e.name)}</h3><small>${e.planned_sets} séries · ${h(e.planned_reps)} · RIR ${e.planned_rir}</small></div><span class="v4-trend">${prop.load!==null?v4Fmt(prop.load)+' kg':'—'}</span></div><p>${h(prop.text)}</p><details><summary>Échauffement progressif</summary><p>${h(v4Warmup(e,prop.load))}</p></details><div class="v4-inline"><button class="btn-secondary" data-v4="open-tech" data-id="${h(e.id)}">Voir l’exécution</button><button class="btn" data-v4="open-programme">Ouvrir la séance</button></div></div>`}).join('')}
 <div class="notice">Cette progression ne remplace pas ton ressenti, ta technique ni la récupération entre les séances. Une mesure manquante ne devient jamais une valeur supposée.</div>`}
function v4RenderTests(){let ts=Object.values(v4.tests).sort((a,b)=>b.date.localeCompare(a.date));const labels={bench:'Développé couché',squat:'Squat',dead:'Soulevé de terre',pullups:'Tractions strictes'};return `<div class="grid-2 large-stack"><div class="panel"><h3>Enregistrer un test réellement réalisé</h3><p>Tests conseillés vers les semaines 8, 12 et 16, après récupération. Un effort sous-maximal est préférable si tu n’es pas prêt pour un maximum.</p><form id="v4-test-form"><div class="v4-form"><label>Exercice<select name="metric">${Object.entries(labels).map(([k,n])=>`<option value="${k}">${n}</option>`).join('')}</select></label><label>Date<input type="date" name="date" value="${v4Today()}" required></label><label>Type<select name="method"><option value="single">Charge mesurée sur 1 répétition</option><option value="series">Série sous-maximale (2–10 rép.)</option><option value="pullups">Tractions strictes sans lest</option></select></label><label>Charge (kg)<input type="number" name="load" min="0" step="0.5" placeholder="Seulement si chargé"></label><label>Répétitions<input type="number" name="reps" min="1" max="50" value="1" required></label><label>Commentaire<input name="notes" maxlength="180" placeholder="RIR, amplitude, technique…"></label></div><button class="btn" type="submit">Enregistrer ce test</button></form></div><div class="panel"><h3>Bilan des tests</h3>${Object.entries(labels).map(([k,n])=>{const x=ts.filter(t=>t.metric===k);const test=x.find(y=>y.method==='single'||y.method==='pullups');return `<div class="v4-testrow"><span>${n}</span><strong>${test?`${v4Fmt(test.method==='pullups'?test.reps:test.load)} ${test.method==='pullups'?'rép.':'kg'}`:'À tester'}</strong></div>`}).join('')}<p class="forge-mini">Les estimations issues d’une série ne sont pas présentées comme des records officiels.</p></div></div><div class="panel"><h3>Historique des tests</h3>${ts.length?ts.slice(0,24).map(t=>`<div class="v4-record"><span>${v4Date(t.date)} · ${labels[t.metric]||t.metric} · ${t.method==='series'?'Série':t.method==='pullups'?'Tractions':'Test 1RM'}</span><strong>${t.method==='pullups'?t.reps+' rép.':t.load+' kg × '+t.reps}</strong><button class="btn-quiet" data-v4="del-test" data-id="${h(t.id)}">Supprimer</button></div>`).join(''):'<p class="muted">Aucun test enregistré. Les objectifs initiaux restent des références déclarées.</p>'}</div>`}
function v4RenderTechnique(){let ex=v4Library.find(e=>e.id===v4Technique)||v4Library.find(e=>e.id==='bench')||v4Library[0],cue=v4Cue(ex);return `<div class="grid-2 large-stack"><div class="panel"><h3>Rechercher un exercice</h3><input id="v4-tech-search" placeholder="Ex. squat, traction, rowing…" autocomplete="off" aria-label="Rechercher un exercice"><div class="v4-library" id="v4-tech-results">${v4Library.slice(0,24).map(x=>`<button data-v4="tech" data-id="${h(x.id)}">${h(x.name)} <span>›</span></button>`).join('')}</div></div><div class="panel"><div class="v4-tech-hero"><span class="ps-category" aria-hidden="true">${window.DuoPremium?.exercise(ex.name).icon||"🎯"}</span><div><span class="eyebrow">GUIDE TECHNIQUE</span><h3>${h(ex.name)}</h3><p>${h(ex.group)}</p></div></div>${[['Installation',cue.setup],['Exécution',cue.action],['Respiration',cue.breath],['À éviter',cue.mistake],['Conseil du programme',ex.cue],['Alternative possible',ex.sub||ex.home]].map(([t,x])=>`<div class="v4-tech-note"><b>${t}</b><p>${h(x)}</p></div>`).join('')}<a class="btn-secondary v4-video" target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/results?search_query=${encodeURIComponent(ex.name+' technique exercice musculation démonstration')}">Rechercher une démonstration vidéo ↗</a><p class="forge-mini">Schéma indicatif, non une reproduction biomécanique complète. Les vidéos sont des résultats de recherche externes, non validés individuellement.</p></div></div>`}
function v4DayType(){const d=v4Today();const events=v4ActivitiesOn(d),runs=v4RunOn(d),todayLog=allLogs().some(x=>x.completedAt?.slice(0,10)===d);return runs.some(x=>x.durationMin>=90||x.distanceKm>=18)||events.some(x=>x.type==='run-long')?'long':events.some(x=>x.type==='run-quality')?'intense':(events.some(x=>x.type==='run-easy')||runs.length)?'run':todayLog?'strength':'rest';}
function v4RenderNutrition(){const today=v4Today(),entry=v4.nutrition[today]||{},type=entry.type||v4DayType(),kg=Number(DB.weight)||80,pMin=Math.round(kg*1.6),pMax=Math.round(kg*2),carbs=type==='long'?{a:5,b:7}:type==='intense'?{a:4,b:6}:type==='strength'||type==='run'?{a:3,b:5}:{a:2.5,b:4};return `<div class="panel"><div class="panel-header"><h3>Repères pour aujourd’hui</h3>${statusTag('À adapter à l’appétit et aux besoins','blue')}</div><div class="v4-inline"><label>Journée<select id="v4-daytype">${[['rest','Repos / mobilité'],['strength','Musculation'],['run','Repos'],['intense','Course intense'],['long','Sortie longue']].map(([id,n])=>`<option value="${id}" ${type===id?'selected':''}>${n}</option>`).join('')}</select></label><div class="v4-kpinum">Poids suivi : <b>${v4Fmt(kg)} kg</b></div></div><div class="forge-kpi-grid"><div class="forge-kpi"><label>Protéines (repère)</label><strong>${pMin}–${pMax} g</strong><span>1,6 à 2 g/kg par jour</span></div><div class="forge-kpi"><label>Glucides (ordre de grandeur)</label><strong>${Math.round(kg*carbs.a)}–${Math.round(kg*carbs.b)} g</strong><span>${carbs.a}–${carbs.b} g/kg · variable selon la dépense</span></div></div><p class="forge-mini">Ces fourchettes sont des points de départ sportifs, pas des prescriptions individuelles. L’activité et l’alimentation réelle déterminent le besoin. Pour une sortie longue, prévoir également un apport pendant l’effort testé et toléré.</p></div>
 <div class="grid-2 large-stack"><div class="panel"><h3>Organisation des repas</h3><div class="v4-meal"><b>Avant la séance</b><p>Repas contenant des glucides faciles à digérer, hydratation et protéines selon l’horaire.</p></div><div class="v4-meal"><b>Après la séance</b><p>Un repas avec protéines et féculents, fruits ou légumes. Inutile d’imposer une fenêtre de quelques minutes.</p></div><div class="v4-meal"><b>En journée course longue</b><p>Prévoir les glucides d’effort selon durée et tolérance ; ne pas improviser de nouveaux produits en compétition.</p></div></div><div class="panel"><h3>Journal nutrition léger</h3><form id="v4-nutrition-form"><label>Apport protéique estimé (g)<input type="number" name="protein" min="0" max="400" step="1" value="${h(entry.protein??'')}"></label><label>Hydratation estimée (L)<input type="number" name="water" min="0" max="12" step="0.1" value="${h(entry.water??'')}"></label><label>Énergie / faim / récupération<textarea name="notes" rows="3" maxlength="400" placeholder="Aucun comptage obligatoire">${h(entry.notes||'')}</textarea></label><button type="submit" class="btn">Enregistrer la journée</button></form><p class="forge-mini">Les apports sont déclarés par toi. FORGE ne devine pas les calories consommées.</p></div></div><div class="notice">Sources : ISSN position stand (protéines), ACSM nutrition et entraînement. Pour des objectifs médicaux ou des besoins particuliers, consulter un professionnel de santé.</div>`}
function v4GetReport(week){const w=DATA.weeks[week-1],logs=allLogs().filter(l=>l.week===week),primary=logs.filter(l=>l.session!=='D'),volume=logs.reduce((t,l)=>t+(l.items||[]).reduce((v,e)=>v+(e.sets||[]).reduce((z,s)=>z+(+s.kg||0)*(+s.reps||0),0),0),0),sets=logs.reduce((t,l)=>t+(l.items||[]).reduce((v,e)=>v+(e.sets||[]).length,0),0),fat=logs.map(x=>+x.fatigue).filter(x=>x>0),meanFat=fat.length?Math.round(fat.reduce((a,b)=>a+b,0)/fat.length*10)/10:null,days=Array.from({length:7},(_,i)=>dayDate(w,i)),runs=days.flatMap(x=>v4RunOn(x)),distance=runs.reduce((a,x)=>a+v4Safe(x.distanceKm),0),hard=days.some(x=>v4ActivitiesOn(x).some(y=>y.type==='run-long'))||runs.some(x=>x.durationMin>=90||x.distanceKm>=18);return {w,logs,primary,sets,volume,meanFat,runs,distance,hard}}
function v4ReportPriority(r){if(r.primary.length===0)return 'Priorité : créer une première séance enregistrée, sans chercher à rattraper le retard.';if(r.meanFat>=7||r.hard&&r.meanFat>=6)return 'Priorité : récupération et maintien technique ; éviter de cumuler fortes charges sans récupération.';if(r.primary.length<3)return 'Priorité : régularité sur les trois séances principales, si la récupération le permet.';if(r.sets<8)return 'Priorité : renseigner les séries et répétitions pour pouvoir analyser la progression.';return 'Priorité : consolider la technique et progresser prudemment sur un seul mouvement majeur.'}
function v4RenderBilan(){const r=v4GetReport(v4Week);return `<div class="panel"><div class="panel-header"><h3>Bilan de semaine</h3><select id="v4-reportweek" aria-label="Semaine analysée">${programWeeks().map(w=>`<option value="${w.n}" ${v4Week===w.n?'selected':''}>S${w.n} · ${h(w.name)}</option>`).join('')}</select></div><div class="forge-kpi-grid"><div class="forge-kpi"><label>Séances principales</label><strong>${r.primary.length} / ${r.w.n===1?'0 à 3 facultatives':'3'}</strong><span>+ ${r.logs.filter(x=>x.session==='D').length} facultative(s)</span></div><div class="forge-kpi"><label>Volume externe saisi</label><strong>${v4Fmt(r.volume)} kg</strong><span>${r.sets} séries enregistrées</span></div><div class="forge-kpi"><label>Fatigue moyenne</label><strong>${r.meanFat??'—'}${r.meanFat?'/10':''}</strong><span>Calculée sur les valeurs renseignées</span></div></div><div class="v4-advice"><strong>${v4ReportPriority(r)}</strong><p>Aucune séance ni donnée manquante n'est considérée comme réalisée. Les objectifs de charge restent à confirmer par les tests.</p></div></div><div class="panel"><h3>Une note à conserver</h3><textarea id="v4-report-note" rows="3" maxlength="500" placeholder="Ce qui a bien fonctionné, fatigue, priorité…">${h(v4.reportNotes[v4Week]?.text||'')}</textarea><div class="v4-inline"><button class="btn" data-v4="report-save">Enregistrer la note</button><button class="btn-secondary" data-v4="report-print">Imprimer / PDF du bilan</button></div><p class="forge-mini">Le bilan est recalculé à partir de tes séances enregistrées, pas d’une appréciation inventée.</p></div>`}
function v4RenderGarmin(){const n=Object.keys(v4.garminRuns).length;return `<div class="panel"><div class="panel-header"><h3>Garmin Connect — API personnelle officielle</h3>${statusTag(n?n+' activité(s) importée(s)':'Connexion non activée','blue')}</div><p>FORGE peut lire les résumés de course depuis l’API personnelle Garmin une fois que tu actives l’accès dans ton compte. La clé n’est jamais copiée dans ta sauvegarde locale ni envoyée ailleurs qu’à ton serveur FORGE et au service Garmin.</p><ol class="v4-steps"><li>Ouvre <a target="_blank" rel="noopener noreferrer" href="https://connect.garmin.com/app/settings/personalApiToken">Garmin · Clé API personnelle ↗</a> et génère une clé.</li><li>Connecte-toi d’abord au compte cloud FORGE (onglet Mes données), puis colle la clé ici.</li><li>Importe tes activités de course. Tu peux révoquer la clé sur Garmin à tout moment.</li></ol><div class="v4-form"><label>Clé API Garmin<input id="v4-garmin-key" type="password" autocomplete="off" spellcheck="false" placeholder="Clé personnelle Garmin, uniquement dans ton site"/></label></div><div class="v4-inline"><button class="btn" data-v4="garmin-connect">Associer ma clé</button><button class="btn-secondary" data-v4="garmin-refresh">Importer mes 30 dernières activités</button><button class="btn-quiet" data-v4="garmin-disconnect">Révoquer l’accès dans FORGE</button></div><p role="status" id="v4-garmin-msg" class="forge-mini">${h(v4CloudMsg||(!cloudAuth?.token?'Compte FORGE cloud requis pour la connexion API.':'Prêt à connecter Garmin.'))}</p><p class="forge-mini">La connexion est facultative. L’accès direct n’a pas été testé avec tes identifiants Garmin ; il doit être activé par toi.</p></div>
 <div class="panel"><h3>Import manuel, même sans compte Garmin connecté</h3><p>Importe un export CSV de tes activités Garmin : le fichier est lu localement dans ton navigateur, sans être envoyé au serveur.</p><input id="v4-garmin-csv" type="file" accept=".csv,text/csv"><button class="btn-secondary" data-v4="garmin-csv">Importer un CSV</button> <a href="/sillage/?duo=import">⌚ Import iPhone · FIT ou TCX</a><p class="forge-mini">Format attendu : colonnes date, type, distance (km), durée (min) ou équivalents FR/EN. Vérifie les activités après l’import.</p></div><div class="panel"><h3>Activités importées</h3>${Object.values(v4.garminRuns).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,20).map(x=>`<div class="v4-record"><span>${v4Date(x.date)} · ${h(x.name||'Course')} ${h(x.origin==='api'?'· Garmin API':x.origin==='iphone'?'· import iPhone':'· import CSV')}</span><strong>${v4Fmt(x.distanceKm)} km</strong></div>`).join('')||'<p class="muted">Aucune activité importée.</p>'}</div>`}
function v4ExtraTop(){const existing=document.querySelector('.hero-card');if(!existing)return;const next=existing.nextElementSibling; if(next?.classList.contains('v4-homefeature'))return; existing.insertAdjacentHTML('afterend',`<div class="v4-homefeature"><div><span class="eyebrow">FORGE V4 · COACH</span><h3>La progression, sans improviser</h3><p>Charges proposées selon tes dernières séries, tests, bilan et nutrition — aucune donnée inventée.</p></div><button class="btn" type="button" data-nav="coach">Ouvrir mon coach →</button></div>`)}
function v4Augment(){if(state.page==='coach'){el.innerHTML=v4RenderCoach();document.title='FORGE | Coach V4';}else if(state.page==='dashboard'){v4ExtraTop();}else if(state.page==='programme'){const s=currentWorkout(),e=exFiltered(s).find(x=>x.kind==='principal');const target=el.querySelector('.session-detail');if(e&&target){const r=v4Progression(e);target.insertAdjacentHTML('afterbegin',`<div class="v4-progress-banner"><div><b>Coach de charge · ${h(e.name)}</b><p>${h(r.text)}</p></div><button class="btn-secondary" data-nav="coach">Personnaliser →</button></div>`);}}else if(state.page==='journal'){const t=el.querySelector('.h2line');if(t)t.insertAdjacentHTML('beforebegin','<button class="btn-secondary" data-nav="coach" data-v4tab="bilan">Bilan hebdomadaire →</button>');}else if(state.page==='reglages'){const block=el.querySelector('.forge-cloud');if(block){block.insertAdjacentHTML('beforeend',`<div class="divider"></div><div class="v4-inline"><button type="button" class="btn-secondary" data-v4="cloud-test">Vérifier la connexion</button><button type="button" class="btn-secondary" data-v4="cloud-backup">Créer un point de restauration</button><button type="button" class="btn-secondary" data-v4="cloud-list">Lister mes sauvegardes</button></div><div id="v4-backup-list" role="status" class="forge-mini"></div>`);}}}
const v4PreviousAugment=augmentPage;augmentPage=function(){v4PreviousAugment();v4Augment()};
const v4PreviousRec=recommendation;recommendation=function(){const r=v4PreviousRec();const k=wk(),s=currentWorkout(),idx=0,range=[-1,0,1].map(offset=>{const z=new Date(k.start+'T12:00:00');z.setDate(z.getDate()+idx+offset);return z.toISOString().slice(0,10)}),runs=range.flatMap(x=>v4RunOn(x));const long=runs.some(x=>x.durationMin>=90||x.distanceKm>=18)||range.some(x=>v4ActivitiesOn(x).some(a=>a.type==='run-long'));if(s.key==='B'&&long&&r.level==='normal')return {...r,level:'alléger',duration:Math.min(state.duration,45),txt:'Une sortie longue est proche de la séance jambes. Préférence pour une séance raccourcie ou reportée ; vérifie ton état réel avant de décider.'};return r};
function v4CSVParse(line,sep){let out=[],s='',q=false;for(let i=0;i<line.length;i++){const c=line[i];if(c==='"'&&line[i+1]==='"'&&q){s+='"';i++;}else if(c==='"')q=!q;else if(c===sep&&!q){out.push(s);s=''}else s+=c;}out.push(s);return out.map(v=>v.trim())}
async function v4ImportCSV(file){if(!file)return notify('Choisis un fichier CSV.');if(file.size>2*1024*1024)return notify('Fichier trop volumineux (2 Mo max).');let txt=await file.text();txt=txt.replace(/^\ufeff/,'');let rows=txt.split(/\r?\n/).filter(Boolean);if(rows.length<2)return notify('CSV vide ou invalide.');const sep=rows[0].includes(';')?';':',',headers=v4CSVParse(rows[0],sep).map(x=>x.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,''));const get=(r,names)=>{const i=headers.findIndex(x=>names.some(n=>x.includes(n)));return i>=0?r[i]:''};let count=0;for(const line of rows.slice(1,201)){const row=v4CSVParse(line,sep);let raw=get(row,['date','start time','debut']);let date=(raw.match(/\d{4}-\d{2}-\d{2}/)||[])[0];if(!date){const d=raw.match(/(\d{2})\/(\d{2})\/(\d{4})/);if(d)date=`${d[3]}-${d[2]}-${d[1]}`;}if(!date)continue;const type=get(row,['type','activit','sport']).toLowerCase();if(type&&!/run|course|trail|running/.test(type))continue;const dv=get(row,['distance']).replace(/\s/g,'').replace(',','.');const distance=Number(dv.replace(/[^0-9.]/g,''));if(!Number.isFinite(distance)||distance<=0||distance>300)continue;let km=/\bkm\b|kilom/i.test(headers.find(x=>x.includes('distance'))||'')||distance<250?distance:distance/1000;if(km>300)continue;const name=get(row,['title','name','nom','activity'])||'Course importée';const duration=get(row,['time','duree','duration']);let min=0;const mm=duration.match(/(\d+):(\d+)(?::(\d+))?/);if(mm)min=mm[3]?Number(mm[1])*60+Number(mm[2])+Number(mm[3])/60:Number(mm[1])+Number(mm[2])/60;else min=Number(duration.replace(',','.'))||0;const id='csv-'+date+'-'+Math.round(km*100)+'-'+count;v4.garminRuns[id]={id,date,type:'running',name,distanceKm:km,durationMin:Math.round(min),origin:'csv',updatedAt:new Date().toISOString()};count++}saveDB();render();notify(`${count} activité(s) de course importée(s).`)}
function v4PrintReport(){const r=v4GetReport(v4Week),win=window.open('','_blank');if(!win){notify('Autorise la fenêtre d’impression depuis Safari.');return}const safe=v4Esc;win.document.write(`<html lang="fr"><head><meta charset="utf-8"><title>FORGE bilan semaine ${v4Week}</title><style>body{font-family:Arial,sans-serif;padding:30px;color:#172a3d}h1{font-size:27px}h2{color:#168d75;border-bottom:1px solid #aaa;padding-bottom:8px}p,li{line-height:1.6}.small{font-size:12px;color:#54616d}</style><style>@media(max-width:800px){.mobile-nav.hybrid-mobile-nav{grid-template-columns:repeat(4,1fr)!important}}</style></head><body><h1>FORGE — Bilan S${v4Week}</h1><p>${safe(r.w.name)} · ${v4Date(r.w.start)} au ${v4Date(r.w.end)}</p><h2>Résultats réellement saisis</h2><ul><li>${r.primary.length} séance(s) principale(s) effectuée(s)</li><li>${r.sets} séries saisies</li><li>${v4Fmt(r.volume)} kg de volume externe renseigné</li><li>Fatigue moyenne : ${r.meanFat??'non renseignée'}</li><li>${r.runs.length} course(s) importée(s) (${v4Fmt(r.distance)} km)</li></ul><h2>Priorité</h2><p>${safe(v4ReportPriority(r))}</p><h2>Notes</h2><p>${safe(v4.reportNotes[v4Week]?.text||'Aucune note.')}</p><p class="small">Bilan indicatif, basé sur tes enregistrements. Les données manquantes ne sont pas estimées.</p></body></html>`);win.document.close();setTimeout(()=>{try{win.print()}catch(e){}},250)}
async function v4HandleCloud(action){const out=document.getElementById('v4-backup-list');if(!cloudAuth?.token){if(out)out.textContent='Connecte ton compte FORGE cloud dans cette page.';return}if(!navigator.onLine){if(out)out.textContent='Hors connexion : sauvegarde locale conservée.';return}try{if(action==='cloud-test'){const r=await callCloud('status');if(out)out.textContent=`Connexion OK · ${r.backups||0} point(s) de restauration · ${r.updatedAt?'Dernière sauvegarde '+new Date(r.updatedAt).toLocaleString('fr-FR'):'Aucune sauvegarde distante'}`}
 if(action==='cloud-backup'){await syncPush(true);const r=await callCloud('backup');if(out)out.textContent='Point de restauration créé : '+r.label;notify('Sauvegarde cloud créée.')}
 if(action==='cloud-list'){const r=await callCloud('listbackups');if(out){out.innerHTML=r.backups?.length?r.backups.map(b=>`<div class="v4-record"><span>${h(b.label)}</span><button class="btn-secondary" data-v4="cloud-restore" data-id="${h(b.id)}">Restaurer (fusion)</button></div>`).join(''):'Aucun point de restauration.'}}}
 catch(e){if(out)out.textContent='Erreur cloud : '+e.message}}
async function v4Garmin(action){const msg=document.getElementById('v4-garmin-msg');const tell=t=>{v4CloudMsg=t;if(msg)msg.textContent=t;};if(!cloudAuth?.token){tell('Connecte-toi d’abord dans Mes données → Synchronisation cloud privée.');return}try{if(action==='garmin-connect'){const key=document.getElementById('v4-garmin-key')?.value?.trim()||'';if(key.length<20){tell('Clé Garmin absente ou trop courte.');return}tell('Vérification de la clé Garmin…');const r=await callCloud('garminConnect',{apiKey:key});tell(r.message||'Clé Garmin associée.');document.getElementById('v4-garmin-key').value='';}
 if(action==='garmin-refresh'){tell('Lecture des activités Garmin…');const r=await callCloud('garminFetch');let count=0;for(const x of r.activities||[]){if(!x.id||!x.date)continue;v4.garminRuns['api-'+x.id]={...x,id:'api-'+x.id,origin:'api',updatedAt:new Date().toISOString()};count++}saveDB();render();v4CloudMsg=`${count} activité(s) synchronisée(s) depuis Garmin.`;const m=document.getElementById('v4-garmin-msg');if(m)m.textContent=v4CloudMsg;}
 if(action==='garmin-disconnect'){if(!confirm('Déconnecter Garmin ? Les activités déjà importées resteront dans FORGE.'))return;await callCloud('garminDisconnect');tell('Clé supprimée du stockage FORGE. Révoque-la aussi dans Garmin Connect si tu le souhaites.')}}catch(e){tell('Garmin : '+e.message)}}
document.addEventListener('click',e=>{const t=e.target.closest('[data-v4]');if(!t)return;const a=t.dataset.v4;if(a==='open-programme'){setPage('programme');return}if(a==='open-tech'){v4Technique=t.dataset.id;v4tab='technique';setPage('coach');return}if(a==='tech'){v4Technique=t.dataset.id;render();return}if(a==='del-test'){if(!confirm('Supprimer cet enregistrement de test ?'))return;delete v4.tests[t.dataset.id];saveDB();render();return}if(a==='report-save'){v4.reportNotes[v4Week]={text:document.getElementById('v4-report-note')?.value||'',updatedAt:new Date().toISOString()};saveDB();notify('Note hebdomadaire enregistrée.');return}if(a==='report-print'){v4PrintReport();return}if(a==='garmin-csv'){v4ImportCSV(document.getElementById('v4-garmin-csv')?.files?.[0]);return}if(a.startsWith('garmin-')){v4Garmin(a);return}if(a.startsWith('cloud-')){if(a==='cloud-restore'){if(!confirm('Fusionner les données du point de restauration avec tes données actuelles ? Les séances actuelles ne seront pas supprimées.'))return;callCloud('restore',{backupId:t.dataset.id}).then(r=>{mergeDB(r.data);render();notify('Restauration fusionnée. Vérifie tes séances.')}).catch(err=>notify('Restauration impossible : '+err.message));return}v4HandleCloud(a);return}
 });
document.addEventListener('click',e=>{const tab=e.target.closest('[data-v4tab]');if(!tab)return;v4tab=tab.dataset.v4tab;if(state.page!=='coach')setPage('coach');else render()});
document.addEventListener('change',e=>{if(e.target.id==='v4-week'){state.week=Math.max(1,Math.min(programLength(),+e.target.value));saveUI();render()}if(e.target.id==='v4-session'){state.session=e.target.value;saveUI();render()}if(e.target.id==='v4-reportweek'){v4Week=+e.target.value;render()}if(e.target.id==='v4-daytype'){v4.nutrition[v4Today()]={...(v4.nutrition[v4Today()]||{}),type:e.target.value,updatedAt:new Date().toISOString()};saveDB();render()}});
document.addEventListener('input',e=>{if(e.target.id==='v4-tech-search'){const value=e.target.value.trim().toLowerCase();const list=document.getElementById('v4-tech-results');if(list)list.innerHTML=v4Library.filter(ex=>(ex.name+' '+ex.group).toLowerCase().includes(value)).slice(0,40).map(x=>`<button data-v4="tech" data-id="${h(x.id)}">${h(x.name)} <span>›</span></button>`).join('')||'<p>Aucun exercice correspondant.</p>'}});
document.addEventListener('submit',e=>{if(e.target.id==='v4-test-form'){e.preventDefault();const form=new FormData(e.target),metric=form.get('metric'),method=form.get('method'),kg=+form.get('load'),reps=+form.get('reps'),date=String(form.get('date')||''),notes=String(form.get('notes')||'');if(method==='pullups'&&metric!=='pullups'){notify('Choisis Tractions strictes pour ce test.');return}if(metric==='pullups'&&method!=='pullups'){notify('Tractions : utilise le test de répétitions strictes.');return}if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(reps)||reps<1||reps>50||method!=='pullups'&&(!(kg>0)||kg>400)||method==='single'&&reps!==1||method==='series'&&(reps<2||reps>10)){notify('Vérifie le type de test, la charge et les répétitions.');return}const id='test-'+Date.now();v4.tests[id]={id,metric,method,date,load:kg,reps,notes,updatedAt:new Date().toISOString()};saveDB();render();notify('Test enregistré avec son type réel.')}if(e.target.id==='v4-nutrition-form'){e.preventDefault();const fd=new FormData(e.target),date=v4Today();v4.nutrition[date]={...(v4.nutrition[date]||{}),protein:fd.get('protein')===''?null:Math.max(0,Math.min(400,+fd.get('protein'))),water:fd.get('water')===''?null:Math.max(0,Math.min(12,+fd.get('water'))),notes:String(fd.get('notes')||''),updatedAt:new Date().toISOString()};saveDB();notify('Journal nutrition enregistré.')}});
/* La fusion cloud de V3 est étendue aux nouveaux modules V4. */
const v4PreviousMerge=mergeDB;
mergeDB=function(remote){v4PreviousMerge(remote);if(remote?.v4){for(const category of ['tests','nutrition','garminRuns','reportNotes'])for(const [id,item]of Object.entries(remote.v4[category]||{})){const old=v4[category][id];if(!old||new Date(item?.updatedAt||0)>=new Date(old.updatedAt||0))v4[category][id]=item;}saveDB();}};


/* FORGE 4.1 — Running x Force : données Garmin déjà enregistrées, aucune migration destructive. */
let forgeRunPeriod = 12;
const forgeRunDateOK = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value||'')) && !Number.isNaN(new Date(String(value)+'T12:00:00').getTime());
function forgeRunShift(iso, days){
 const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+days);
 return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
function forgeMonday(iso){const d=new Date(iso+'T12:00:00');return forgeRunShift(iso,-((d.getDay()+6)%7));}
function forgeUniqueRuns(){
 const raw=Object.values(v4.garminRuns||{}).filter(x=>{
  const d=Number(x?.distanceKm);
  return x && x.type==='running' && forgeRunDateOK(x.date) && Number.isFinite(d) && d>0 && d<=300;
 });
 // Garmin API is authoritative for an equivalent CSV entry. These are presentation-only
 // duplicates: neither original record nor cloud data is deleted.
 raw.sort((a,b)=>Number(b.origin==='api')-Number(a.origin==='api'));
 const unique=[];
 for(const x of raw){
  const dist=Number(x.distanceKm),minutes=Number(x.durationMin)||0;
  const duplicate=unique.some(y=>{
   if(y.date!==x.date || Math.abs(Number(y.distanceKm)-dist)>0.06)return false;
   const yMinutes=Number(y.durationMin)||0;
   // Duration must also match to avoid merging two legitimate same-distance runs.
   return minutes>0 && yMinutes>0 && Math.abs(minutes-yMinutes)<=2;
  });
  if(!duplicate)unique.push(x);
 }
 return unique.sort((a,b)=>a.date.localeCompare(b.date));
}
function forgeRunningWeeks(count=12){
 const runs=forgeUniqueRuns(),monday=forgeMonday(v4Today());
 return Array.from({length:count},(_,i)=>{
  const from=forgeRunShift(monday,(i-count+1)*7),to=forgeRunShift(from,6);
  const entries=runs.filter(x=>x.date>=from&&x.date<=to);
  return {from,to,entries,km:entries.length?Math.round(entries.reduce((a,x)=>a+Number(x.distanceKm),0)*100)/100:null};
 });
}
function forgeRunningRecent(){
 const runs=forgeUniqueRuns(),today=v4Today(),three=forgeRunShift(today,-2),seven=forgeRunShift(today,-6),recent3=runs.filter(x=>x.date>=three&&x.date<=today),recent7=runs.filter(x=>x.date>=seven&&x.date<=today);
 const long=recent3.filter(x=>Number(x.distanceKm)>=18||Number(x.durationMin)>=90);
 const medium=recent3.filter(x=>Number(x.distanceKm)>=12||Number(x.durationMin)>=65);
 const km7=Math.round(recent7.reduce((a,x)=>a+Number(x.distanceKm),0)*10)/10;
 const full=forgeRunningWeeks(6).slice(0,-1).filter(x=>x.entries.length>=2);
 const baseline=full.length>=3?full.reduce((a,b)=>a+(b.km||0),0)/full.length:null;
 const highVolume=baseline!==null&&km7>=20&&km7>baseline*1.35;
 const nextDate=forgeRunShift(today,1);
 const plannedLong=(DB.calendar?.[today]||[]).concat(DB.calendar?.[nextDate]||[]).some(e=>e.type==='run-long');
 return {recent3,recent7,km7,long,medium,highVolume,baseline,plannedLong,today};
}
function forgeRunRecommended(){
 const s=currentWorkout(),w=wk(),impact=forgeRunningRecent(),weekIsCurrent=impact.today>=w.start&&impact.today<=w.end;
 const isLower=s.key==='B'||s.key==='C';
 if(!weekIsCurrent)return {level:'info',impact,advice:'Sélectionne la semaine actuelle pour obtenir une recommandation fondée sur tes dernières courses. Les semaines passées ne sont pas réinterprétées.'};
 if(!impact.recent7.length && !impact.plannedLong)return {level:'unknown',impact,advice:'Aucune course importée ces 7 derniers jours. Tu peux actualiser Garmin : l’absence de données ne signifie pas 0 km parcouru.'};
 if(isLower && impact.long.length){
  return {level:'caution',impact,advice:`${impact.long.length} sortie(s) longue(s) enregistrée(s) sur les 3 derniers jours. Pour ${s.key==='B'?'les jambes':'le full body'}, privilégie une version courte ou reporte le travail lourd si les jambes restent fatiguées. Contrôle ton état à l’échauffement.`};
 }
 if(isLower && (impact.medium.length>=2||impact.highVolume)){
  return {level:'caution',impact,advice:'Charge de course récente élevée sur les activités importées. Envisage moins de séries jambes, une intensité modérée ou un décalage de séance après vérification de la récupération.'};
 }
 if(isLower && impact.plannedLong){
  return {level:'planned',impact,advice:'Une sortie longue est planifiée aujourd’hui ou demain. Elle n’est pas comptée comme effectuée, mais tu peux espacer cette sortie et le travail lourd des jambes.'};
 }
 if(impact.long.length)return {level:'info',impact,advice:'Sortie longue récente enregistrée. La séance haut du corps peut être maintenue selon ton sommeil, tes sensations et l’échauffement ; ne force pas si la fatigue est inhabituelle.'};
 return {level:'normal',impact,advice:'Aucune alerte particulière détectée dans les courses importées. Ajuste selon tes sensations réelles, y compris les sorties non encore synchronisées.'};
}
/* Les seuils sont des règles de prudence pour l'organisation, pas des diagnostics ou obligations. */
recommendation=function(){
 const current=v4PreviousRec(),r=forgeRunRecommended();
 const isLower=currentWorkout().key==='B'||currentWorkout().key==='C';
 if(isLower && r.level==='caution' && current.level!=='prudence'){
  return {...current,level:'alléger',duration:Math.min(45,state.duration),txt:current.txt+' '+r.advice};
 }
 if(r.level==='planned' || (r.level==='info' && r.impact.long.length)){
  return {...current,txt:current.txt+' '+r.advice};
 }
 return current;
};
function forgeRunCoachPanel(){
 const res=forgeRunRecommended(),im=res.impact;
 const km=im.recent7.length?`${v4Fmt(im.km7)} km`:'—';
 const type=res.level==='caution'?'caution':res.level==='planned'?'planned':'info';
 return `<section class="panel forge-run-advice ${type}" aria-label="Running et récupération">
  <div class="panel-header"><h3>Running Garmin × Musculation</h3>${statusTag(res.level==='caution'?'Séance à adapter':res.level==='unknown'?'Données manquantes':'Conseil de récupération',res.level==='caution'?'orange':'blue')}</div>
  <div class="forge-run-mini"><div><span>7 derniers jours</span><b>${km}</b><small>${im.recent7.length} course(s) importée(s)</small></div><div><span>Sorties longues récentes</span><b>${im.long.length||'—'}</b><small>18 km ou 90 min, sur 3 jours</small></div></div>
  <p>${h(res.advice)}</p><p class="forge-mini">Ces suggestions sont facultatives. Les événements prévus dans l’agenda ne sont pas ajoutés aux kilomètres réellement parcourus.</p>
  <div class="v4-inline"><button type="button" class="btn-secondary" data-forge-open-running>Voir ma courbe kilométrique →</button></div>
 </section>`;
}
const forgeOldCharges=v4RenderCharges;
v4RenderCharges=function(){return forgeRunCoachPanel()+forgeOldCharges();};
const forgeOldReport=v4GetReport;
v4GetReport=function(week){
 const original=forgeOldReport(week),runs=forgeUniqueRuns().filter(x=>x.date>=original.w.start&&x.date<=original.w.end);
 const distance=Math.round(runs.reduce((a,x)=>a+Number(x.distanceKm),0)*100)/100;
 return {...original,runs,distance,hard:original.hard||runs.some(x=>Number(x.distanceKm)>=18||Number(x.durationMin)>=90)};
};
function forgeRunningChart(weeks){
 const has=weeks.filter(x=>x.km!==null);
 if(!has.length)return '<div class="empty">Aucune activité de course importée sur cette période. Ouvre Coach → Garmin pour récupérer tes activités. Les semaines sans données ne sont pas comptées comme 0 km.</div>';
 const width=670,height=265,left=43,right=15,top=23,bottom=213;
 const topKm=Math.max(10,Math.ceil(Math.max(...has.map(x=>x.km))*1.12/5)*5);
 const xx=i=>left+(weeks.length===1?(width-left-right)/2:i*(width-left-right)/(weeks.length-1));
 const yy=km=>bottom-(km/topKm)*(bottom-top);
 const lines=Array.from({length:5},(_,i)=>{const km=topKm*i/4,y=yy(km);return `<line x1="${left}" x2="${width-right}" y1="${y}" y2="${y}" stroke="#354b5f" stroke-dasharray="3 5"/><text x="${left-7}" y="${y+4}" fill="#9fb7c5" text-anchor="end" font-size="11">${v4Fmt(km)}</text>`;}).join('');
 let path='',open=false;
 weeks.forEach((w,i)=>{if(w.km===null){open=false;return}path+=`${open?' L':' M'}${xx(i).toFixed(1)} ${yy(w.km).toFixed(1)}`;open=true;});
 const labels=weeks.map((w,i)=>(i%Math.max(1,Math.ceil(weeks.length/7))===0||i===weeks.length-1)?`<text x="${xx(i)}" y="${height-25}" text-anchor="middle" fill="#9fb7c5" font-size="10">${v4Date(w.from)}</text>`:'').join('');
 const dots=weeks.map((w,i)=>w.km!==null?`<circle cx="${xx(i)}" cy="${yy(w.km)}" r="5" stroke="#142c35" stroke-width="2" fill="#8df0d0"><title>Semaine du ${v4Date(w.from)} : ${v4Fmt(w.km)} km importés, ${w.entries.length} sortie(s)</title></circle>`:'').join('');
 return `<div class="forge-run-graph"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Courbe des distances de course importées par semaine, du lundi au dimanche, en kilomètres. Les semaines sans données ne sont pas tracées."><text x="${left}" y="14" fill="#bdd2dc" font-size="11">km / semaine</text>${lines}<path d="${path}" fill="none" stroke="#8cf0cc" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>${dots}${labels}</svg></div>`;
}
function forgeRunSection(){
 const weeks=forgeRunningWeeks(forgeRunPeriod),runs=forgeUniqueRuns();
 const kmTotal=weeks.reduce((a,w)=>a+(w.km??0),0),weeksKnown=weeks.filter(w=>w.km!==null).length;
 const latest=weeks.filter(w=>w.km!==null).at(-1);
 const thisWeek=weeks.at(-1),current=thisWeek?.km!==null&&thisWeek?.km!==undefined?`${v4Fmt(thisWeek.km)} km`:'—';
 const duplicated=Object.values(v4.garminRuns||{}).filter(x=>x?.type==='running').length-runs.length;
 return `<section id="forge-running-history" class="panel forge-running-history">
 <div class="panel-header"><div><span class="eyebrow">COURSE À PIED · GARMIN</span><h3>Évolution des kilomètres courus</h3></div>${statusTag('Distance réellement importée','blue')}</div>
 <p class="forge-mini">Kilomètres par semaine civile (lundi → dimanche), calculés à partir de tes activités Garmin et des CSV importés. Les semaines sans données apparaissent comme des valeurs manquantes, pas comme des semaines à 0 km.</p>
 <div class="forge-run-controls"><label for="forge-run-period">Période affichée</label><select id="forge-run-period" aria-label="Choisir la période du graphique">${[8,12,16,24].map(x=>`<option value="${x}" ${forgeRunPeriod===x?'selected':''}>${x} semaines</option>`).join('')}</select><button type="button" class="btn-secondary" data-forge-run-sync>↻ Actualiser Garmin</button></div>
 <div class="forge-run-statgrid"><div class="forge-run-stat"><span>Semaine en cours</span><strong>${current}</strong><small>${thisWeek?.entries.length||0} sortie(s) enregistrée(s)</small></div><div class="forge-run-stat"><span>Distance importée (${forgeRunPeriod} sem.)</span><strong>${weeksKnown?v4Fmt(Math.round(kmTotal*10)/10)+' km':'—'}</strong><small>${weeksKnown} semaine(s) avec des données</small></div><div class="forge-run-stat"><span>Dernière semaine renseignée</span><strong>${latest?v4Fmt(latest.km)+' km':'—'}</strong><small>${latest?'Depuis le '+v4Date(latest.from):'Aucune sortie disponible'}</small></div></div>
 ${forgeRunningChart(weeks)}
 <details class="forge-run-details"><summary>Voir les valeurs semaine par semaine</summary><div class="table-scroll"><table class="compare-table"><thead><tr><th>Semaine du</th><th>Distance</th><th>Sorties</th></tr></thead><tbody>${weeks.map(w=>`<tr><td>${v4Date(w.from)}</td><td>${w.km===null?'Données absentes':v4Fmt(w.km)+' km'}</td><td>${w.entries.length||'—'}</td></tr>`).join('')}</tbody></table></div></details>
 <p class="forge-mini">Seules les activités déjà importées sont visibles : Garmin récupère actuellement les 30 dernières activités. L'historique peut être incomplet. ${duplicated>0?`${duplicated} doublon(s) apparent(s) ignoré(s) dans les calculs, sans supprimer les données. `:''}Les sorties prévues dans l'agenda ne comptent pas dans la courbe.</p>
 </section>`;
}
const forgeOldJournal=renderJournal;
renderJournal=function(){
 const prior=forgeOldJournal();
 const anchor='<div class="h2line"><h2>Historique détaillé</h2>';
 const intro='<div class="panel"><div class="panel-header"><h3>Comparaison avec les objectifs</h3>';
 const quick='<div class="forge-run-quick"><span>Course à pied · distances Garmin</span><button type="button" class="btn-secondary" data-forge-run-jump>Voir la courbe des kilomètres ↓</button></div>';
 const enhanced=prior.includes(intro)?prior.replace(intro,quick+intro):prior;
 return enhanced.includes(anchor)?enhanced.replace(anchor,forgeRunSection()+anchor):enhanced+forgeRunSection();
};
document.addEventListener('change',e=>{
 if(e.target?.id==='forge-run-period'){
  forgeRunPeriod=Math.max(8,Math.min(24,Number(e.target.value)||12));render();
 }
});
document.addEventListener('click',async e=>{
 if(e.target.closest('[data-forge-open-running]')||e.target.closest('[data-forge-run-jump]')){
  state.page='journal';render();
  const chart=document.getElementById('forge-running-history');if(chart)chart.scrollIntoView({block:'start',behavior:'smooth'});
  return;
 }
 if(!e.target.closest('[data-forge-run-sync]'))return;
 const button=e.target.closest('[data-forge-run-sync]');
 if(!cloudAuth?.token){notify('Connecte ton compte FORGE dans Mes données pour actualiser Garmin.');return}
 if(!navigator.onLine){notify('Hors connexion : données de course déjà enregistrées disponibles.');return}
 button.disabled=true;button.textContent='Actualisation…';
 try{
  const r=await callCloud('garminFetch');let count=0;
  for(const x of r.activities||[]){if(!x.id||!x.date||x.type!=='running')continue;
   v4.garminRuns['api-'+x.id]={...x,id:'api-'+x.id,origin:'api',updatedAt:new Date().toISOString()};count++;
  }
  saveDB();render();notify(`${count} course(s) Garmin retrouvée(s), courbe et recommandations actualisées.`);
 }catch(err){button.disabled=false;button.textContent='↻ Actualiser Garmin';notify('Import Garmin impossible : '+err.message)}
});

/* FORGE V5 · Compagnon d'entraînement et académie. Ajout non destructif aux versions antérieures. */
if(!DB.v5 || typeof DB.v5 !== 'object') DB.v5={};
const v5=DB.v5;
for(const name of ['checkins','runningPlan','runningSessions','mobilityLog','lessonProgress','raceChecks','testSchedule','measurements','trainingNotes','nutritionNotes'])if(!v5[name]||typeof v5[name]!=='object')v5[name]={};
if(!v5.preferences||typeof v5.preferences!=='object')v5.preferences={};
v5.preferences={runningDays:3,weeklyKm:'',priority:'equilibre',runPace:'',goalNote:'',...v5.preferences};
if(!v5.race||typeof v5.race!=='object')v5.race={name:'',date:'',distance:'',goal:'',fuelGrams:60};
let v5tab='today',v5GuideGroup='all',v5Lesson='progression',v5RunWeek=state.week,v5MobilityDuration=10,v5MobilityFocus='complet';
const v5Iso=()=>v4Today();
const v5Stamp=()=>new Date().toISOString();
const v5N=(v,d=0)=>Number.isFinite(+v)?+v:d;
const v5Km=n=>`${v4Fmt(n)} km`;
const v5Date=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')?new Date(s+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'}):'—';
const v5SourceLinks={acsm:'https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/',ioc:'https://bjsm.bmj.com/content/50/17/1030',issn:'https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153/',who:'https://www.who.int/initiatives/behealthy/physical-activity',garmin:'https://developer.garmin.com/gc-developer-program/personal/personal-api/',nhs:'https://leedscommunityhealthcare.nhs.uk/our-services-a-z/musculoskeletal-msk/return-to-activity-or-sport-after-injury/',fuel:'https://pmc.ncbi.nlm.nih.gov/articles/PMC6628334/'};
const v5SafeLink=(url,label)=>`<a href="${h(url)}" target="_blank" rel="noopener noreferrer">${h(label)} ↗</a>`;
const v5TodayValue=()=>v5.checkins[v5Iso()]||{};
function v5Save(){saveDB()}
function v5Week(){return DATA.weeks[state.week-1]||DATA.weeks[0]}
function v5ActualRuns(days=7){const now=v5Iso(),from=forgeRunShift(now,-days+1);return forgeUniqueRuns().filter(x=>x.date>=from&&x.date<=now)}
function v5TodayState(){
 const recent=v5ActualRuns(3),runs7=v5ActualRuns(7),c=v5TodayValue(),r=getReadiness();
 const fat=v5N(c.fatigue||r.fatigue),sleep=v5N(c.sleep||r.sleep),soreness=v5N(c.soreness||r.soreness),pain=v5N(c.pain);
 const long=recent.filter(x=>v5N(x.distanceKm)>=18||v5N(x.durationMin)>=90);
 const recentKm=runs7.reduce((a,x)=>a+v5N(x.distanceKm),0);
 const severe=pain>=6||fat>=9||soreness>=9;
 const moderate=long.length>0||fat>=7||(sleep>0&&sleep<6)||soreness>=7||(pain>=3&&pain<6);
 const caution=severe?'stop':moderate?'adapt':'normal';
 const known=!!(recent.length||runs7.length||Object.keys(c).length||Object.values(r).some(x=>x!==''&&x!=null));
 const reason=severe?'Un signal important est renseigné : réduire ou interrompre l’effort et faire évaluer une douleur inhabituelle si nécessaire.':long.length?`Sortie longue dans les 72 h (${long.map(x=>v5Km(x.distanceKm)).join(', ')}) : évite de programmer une séance jambes exigeante sans récupération suffisante.`:pain>=3?'Douleur déclarée : ne force pas le mouvement douloureux.':fat>=7?'Fatigue élevée : maintenir la régularité en abaissant le volume ou l’intensité.':sleep>0&&sleep<6?'Sommeil court : privilégier la technique et une intensité contrôlée.':soreness>=7?'Courbatures importantes : priorité au mouvement facile et à la récupération.':known?'Aucun signal élevé dans les données fournies ; adapte selon le ressenti et la technique.':'Données de récupération incomplètes : indique ton état pour obtenir une recommandation plus précise.';
 return {recent,runs7,recentKm,c,r,fat,sleep,soreness,pain,long,caution,known,reason};
}
function v5GoalSession(){const week=v5Week();const mandatory=week.workouts.filter(s=>!s.optional);const current=mandatory.find(s=>!sessionDone(week.n,s.key))||mandatory[0]||week.workouts[0];const st=v5TodayState();let proposed=current;
 if(current&&/bas|jambes/i.test((current.focus||'')+' '+current.title)&&st.caution!=='normal')proposed=mandatory.find(x=>x.key!==current.key&&!sessionDone(week.n,x.key)&&!/bas|jambes/i.test((x.focus||'')+' '+x.title))||current;
 return {week,current,proposed,state:st,changed:proposed!==current};
}
function v5TodayHero(){const x=v5GoalSession(),w=x.week,st=x.state,run=st.runs7.length;return `<section class="v5-hero"><div class="v5-kicker">FORGE V5 · TON COMPAGNON</div><div class="v5-hero-head"><div><h2>Ton entraînement du jour</h2><p>${v5Date(v5Iso())} · Semaine ${w.n} · ${h(w.name)}</p></div><span class="v5-indicator ${st.caution}">${st.caution==='stop'?'Prudence':st.caution==='adapt'?'À adapter':st.known?'À confirmer':'Données à compléter'}</span></div><div class="v5-stats"><div><strong>${run?v5Km(st.recentKm):'—'}</strong><span>7 derniers jours (activités enregistrées)</span></div><div><strong>${st.sleep?st.sleep+' h':'—'}</strong><span>Dernier sommeil saisi</span></div><div><strong>${st.fat?st.fat+'/10':'—'}</strong><span>Fatigue ressentie</span></div></div><div class="v5-recommend"><span class="v5-label">SÉANCE PROPOSÉE · À VALIDER</span><h3>${h(x.proposed?.title||'Séance au choix')}</h3><p>${h(st.reason)} ${x.changed?'Le haut du corps est proposé à la place du bas du corps ; ton programme original reste intact.':''}</p><div class="v5-actions"><button class="btn" data-v5="start-strength" data-week="${w.n}" data-session="${h(x.proposed?.key||'A')}">Ouvrir cette séance →</button><button class="btn-secondary" data-v5-tab="recovery">Renseigner ma récupération</button></div></div></section>`}
function v5TodayPage(){const w=v5Week(),todo=DATA.targets.map(t=>t.title).slice(0,4);const v=v5TodayValue();const next=programWeeks().filter(x=>x.n>=state.week).flatMap(x=>x.workouts.filter(y=>!y.optional).map(y=>({w:x,s:y}))).find(x=>!sessionDone(x.w.n,x.s.key));return `${v5TodayHero()}<div class="v5-grid"><section class="panel"><h3>Comment tu te sens ?</h3><p class="forge-mini">À remplir en quelques secondes. Aucune mesure n’est déduite de Garmin si elle n’est pas disponible.</p><div class="v5-form-grid"><label>Fatigue (1–10)<input id="v5-fatigue" type="number" min="1" max="10" placeholder="—" value="${h(v.fatigue??'')}"></label><label>Sommeil (h)<input id="v5-sleep" type="number" step="0.5" min="0" max="16" placeholder="—" value="${h(v.sleep??'')}"></label><label>Courbatures (1–10)<input id="v5-soreness" type="number" min="1" max="10" placeholder="—" value="${h(v.soreness??'')}"></label><label>Douleur (0–10)<input id="v5-pain" type="number" min="0" max="10" placeholder="0 si aucune" value="${h(v.pain??'')}"></label></div><button class="btn" data-v5="save-checkin">Enregistrer mon état</button><p class="v5-fine">Une douleur nouvelle, aiguë ou croissante justifie de stopper le mouvement et de demander un avis adapté. Ce questionnaire n'établit pas de diagnostic.</p></section><section class="panel"><h3>Ton plan de la journée</h3><div class="v5-mini-list"><div><span>Prochaine séance du cycle</span><b>${next?'S'+next.w.n+' · '+h(next.s.title):'Séances principales terminées'}</b></div><div><span>Course sur 7 jours</span><b>${forgeUniqueRuns().length?v5Km(v5TodayState().recentKm):'Données à importer'}</b></div><div><span>Programme</span><b>${programLength()} semaines · 16 originales</b></div><div><span>Compétition</span><b>${v5.race.name&&v5.race.date?h(v5.race.name)+' · '+v5Date(v5.race.date):'Aucune à renseigner'}</b></div></div><div class="v5-actions"><button class="btn-secondary" data-v5-tab="running">Programme running</button><button class="btn-secondary" data-v5-tab="mobility">Routine mobilité</button></div></section></div><section class="panel"><h3>Les 4 objectifs de force</h3><div class="v5-target-list">${DATA.targets.map(t=>{const rec=bestMetric(t.key),tested=rec?.tested?.value;return `<div class="v5-target"><b>${h(t.title)}</b><strong>${tested!=null?v4Fmt(tested):'—'} / ${t.target}</strong><span>${tested!=null?'Résultat testé':'Aucune référence testée dans FORGE'}</span></div>`}).join('')}</div><p class="v5-fine">Les estimations de 1RM et les anciennes performances déclarées ne sont pas présentées comme des tests confirmés.</p></section>`}
const v5RunTemplates=[
 {id:'easy',title:'Endurance facile',type:'run-easy',rpe:'3–4/10',blocks:[{name:'Mise en route très souple',sec:8*60},{name:'Endurance à aisance respiratoire',sec:30*60},{name:'Retour au calme',sec:5*60}],cue:'Tu peux parler par phrases complètes. Le rythme dépend du terrain, de la météo et du niveau du jour.'},
 {id:'tempo',title:'Seuil / tempo contrôlé',type:'run-quality',rpe:'6–7/10',blocks:[{name:'Footing facile et éducatifs simples',sec:12*60},{name:'Tempo 1 · contrôlé',sec:8*60},{name:'Récupération trottée',sec:3*60},{name:'Tempo 2 · contrôlé',sec:8*60},{name:'Récupération trottée',sec:3*60},{name:'Tempo 3 · contrôlé',sec:8*60},{name:'Retour au calme',sec:10*60}],cue:'Effort soutenu mais maîtrisé, sans sprint. Renonce au tempo si récupération insuffisante.'},
 {id:'interval',title:'Intervalles courts',type:'run-quality',rpe:'7–8/10 sur les fractions',blocks:[{name:'Footing facile et mobilité',sec:12*60},...Array.from({length:6},(_,i)=>[{name:'Fraction rapide '+(i+1),sec:60},{name:'Récupération souple '+(i+1),sec:120}]).flat(),{name:'Retour au calme',sec:10*60}],cue:'Accélération progressive avec technique relâchée. Une fraction rapide n’est pas un sprint maximal.'},
 {id:'long',title:'Sortie longue facile',type:'run-long',rpe:'3–4/10',blocks:[{name:'Départ très facile',sec:10*60},{name:'Endurance confortable',sec:50*60},{name:'Retour au calme',sec:5*60}],cue:'La durée est un modèle modifiable, pas un objectif obligatoire. Ajuste à ton historique réel et teste ton ravitaillement.'},
 {id:'recovery',title:'Footing récupération',type:'run-easy',rpe:'2–3/10',blocks:[{name:'Marche / trot très facile',sec:7*60},{name:'Course souple si confortable',sec:18*60},{name:'Retour au calme',sec:5*60}],cue:'Si des douleurs ou une fatigue importante persistent, privilégie le repos ou la marche.'}
];
function v5RunningStatus(w){const week=DATA.weeks[w-1];if(w===1)return {mode:'rest',text:'Semaine de récupération post-trail : aucune séance de course imposée. Reprise selon les symptômes et le confort.'};if(w===2)return {mode:'return',text:'Reprise progressive : 2 à 3 sorties courtes très faciles uniquement si la récupération le permet.'};if([8,12,16,17,21,24].includes(w))return {mode:'light',text:'Semaine de charge musculaire allégée ou de test : favorise la continuité en course sans ajout d’intensité.'};return {mode:'normal',text:'Répartition indicative pour coordonner endurance, qualité sans récupération ; modifier selon tes données réelles et tes disponibilités.'}}
function v5RunningPlan(w){const pref=v5.preferences,days=Math.max(2,Math.min(4,v5N(pref.runningDays,3))),km=Number(pref.weeklyKm)>0?Number(pref.weeklyKm):null,stat=v5RunningStatus(w),wdata=DATA.weeks[w-1],quality=w%2?'tempo':'interval';let slots=[];
 if(stat.mode==='rest')slots=[{id:'recovery',day:6,optional:true,part:1}];
 else if(stat.mode==='return')slots=[{id:'recovery',day:1,part:.5},{id:'easy',day:3,part:.5}];
 else if(days===4)slots=[{id:'easy',day:1,part:.25},{id:stat.mode==='light'?'easy':quality,day:3,part:.2},{id:'recovery',day:5,part:.15},{id:'long',day:6,part:.4}];
 else slots=[{id:'easy',day:1,part:.33},{id:stat.mode==='light'?'easy':quality,day:3,part:.22},{id:'long',day:6,part:.45}];
 const saved=v5.runningPlan[w]||{};
 return {stat,slots:slots.map((x,i)=>({...x,template:v5RunTemplates.find(t=>t.id===x.id),date:forgeRunShift(wdata.start,x.day),distance:km?Math.round(km*x.part*10)/10:null,...(saved[i]||{})})),km,wdata};
}
const v5RunPlanTitle=x=>x.id==='tempo'?'Tempo contrôlé':x.id==='interval'?'Intervalles':x.template?.title||'Repos';
function v5RunningPage(){const p=v5RunningPlan(v5RunWeek),impact=v5TodayState();const weekly=forgeRunningWeeks(8);const withRuns=weekly.filter(w=>w.entries.length>0);return `<section class="panel forge-log-panel"><div class="panel-header"><h3>Noter une sortie de course</h3><span class="pill">Après la séance</span></div><p>Enregistre uniquement ce que tu as réellement effectué, sans chronomètre ni suivi en direct.</p><div class="forge-quick-grid"><label>Date de la sortie<input id="forge-run-date" type="date" required value="${v5Iso()}"></label><label>Type de séance<select id="forge-run-type"><option value="easy">Endurance facile</option><option value="long">Sortie longue</option><option value="tempo">Tempo</option><option value="interval">Fractionné</option><option value="other">Autre</option></select></label><label>Distance parcourue (km)<input type="number" id="forge-run-km" inputmode="decimal" min="0.1" max="300" step="0.01" placeholder="Ex. 10.5" required></label><label>Durée réelle (min)<input type="number" id="forge-run-min" inputmode="numeric" min="1" max="1440" step="1" placeholder="Ex. 55" required></label><label>Effort ressenti / 10<select id="forge-run-rpe"><option value="">Non renseigné</option><option value="2">2 · Très facile</option><option value="3">3 · Facile</option><option value="4">4 · Modéré</option><option value="5">5</option><option value="6">6</option><option value="7">7 · Difficile</option><option value="8">8</option><option value="9">9</option><option value="10">10 · Maximum</option></select></label><label>Notes et sensations<input id="forge-run-notes" maxlength="240" placeholder="Fatigue, parcours, sensations…"></label></div><button class="btn forge-save-run" type="button" data-v5="manual-run-save">Enregistrer ma sortie</button><p class="forge-mini">L’historique des séances et les données Garmin restent accessibles dans Suivi.</p></section><div class="v5-grid"><section class="panel"><h3>Créer ma semaine running</h3><p class="forge-mini">Les séances de course sont des suggestions. Aucune allure ni kilométrage n'est inventé sans référence ou choix de ta part.</p><div class="v5-form-grid"><label>Semaine du cycle<select id="v5-runweek">${programWeeks().map(w=>`<option value="${w.n}" ${w.n===v5RunWeek?'selected':''}>S${w.n} · ${h(w.name)}</option>`).join('')}</select></label><label>Nombre de sorties<select id="v5-rundays"><option value="3" ${v5.preferences.runningDays==3?'selected':''}>3 sorties</option><option value="4" ${v5.preferences.runningDays==4?'selected':''}>4 sorties</option></select></label><label>Volume hebdomadaire choisi (km)<input id="v5-runkm" type="number" min="5" max="200" step="1" placeholder="Facultatif" value="${h(v5.preferences.weeklyKm||'')}"></label><label>Allure EF validée (min/km)<input id="v5-runpace" placeholder="ex. 5:20, facultatif" value="${h(v5.preferences.runPace||'')}"></label></div><button class="btn-secondary" data-v5="save-runprefs">Actualiser mon plan</button><p class="v5-fine">${h(p.stat.text)}</p>${p.km?`<p class="v5-fine">Répartition d'un volume choisi : <b>${v5Km(p.km)}</b> / semaine. Ce n’est pas une cible validée automatiquement.</p>`:'<p class="v5-fine">Aucune cible kilométrique fixée : les distances restent volontairement non renseignées.</p>'}</section><section class="panel"><h3>Guide des intensités</h3><div class="v5-mini-list"><div><span>Facile</span><b>RPE 2–4 · parler sans gêne</b></div><div><span>Tempo</span><b>RPE 6–7 · contrôlé</b></div><div><span>Intervalles</span><b>RPE 7–8 · récupération nécessaire</b></div><div><span>Sortie longue</span><b>Durée adaptée à l’historique</b></div></div><p class="v5-fine">Les allures exactes nécessitent un test ou des performances fiables ; la fréquence cardiaque est influencée par l'environnement et la fatigue.</p></section></div><section class="panel"><div class="panel-header"><h3>Planning course · semaine ${p.wdata.n}</h3>${statusTag('Non effectué tant que non validé','blue')}</div><div class="v5-run-cards">${p.slots.map((x,i)=>`<article class="v5-run-card"><div class="v5-row"><b>${h(x.template?.title||v5RunPlanTitle(x))}</b><span class="v5-chip">${v5Date(x.date)}</span></div><p>Intensité ${h(x.template?.rpe||'facile')} ${x.optional?'· facultatif':''}</p><div class="v5-row"><strong>${x.distance?v5Km(x.distance):'Distance à définir'}</strong><span>Modifiable</span></div><div class="v5-actions"><button class="btn-secondary" data-v5="go-running" data-type="${h(x.id)}">Voir mon carnet</button><button class="btn-secondary" data-v5="add-run-calendar" data-date="${h(x.date)}" data-type="${h(x.template?.type||'run-easy')}">Ajouter à l'agenda</button></div></article>`).join('')}</div></section><section class="panel"><h3>Suivi des huit dernières semaines</h3><p>${withRuns.length?`${withRuns.length} semaine(s) avec au moins une activité importée.`:'Aucune activité importée sur cette période.'}</p>${forgeRunningChart(weekly)}<div class="v5-actions"><button class="btn-secondary" data-nav="journal">Voir le suivi complet</button><button class="btn-secondary" data-v5-tab="race">Planifier une course</button></div></section>`}
function v5TrainingPage(){const st=v5TodayState(),w=v5Week(),g=v5GoalSession(),goal=DATA.targets.map(t=>{const best=bestMetric(t.key),test=best?.tested?.value;const result=best?.best?.value;return {t,test,result}});const wRuns=forgeRunningWeeks(5),current=wRuns.at(-1),last=wRuns.at(-2);return `<div class="v5-grid"><section class="panel"><h3>Équilibrer la semaine</h3><p>${h(st.reason)}</p><div class="v5-mini-list"><div><span>Km recensés, 7 jours</span><b>${st.runs7.length?v5Km(st.recentKm):'Donnée absente'}</b></div><div><span>Sorties longues sur 72 h</span><b>${st.long.length}</b></div><div><span>Séance de force ciblée</span><b>${h(g.current?.title||'—')}</b></div><div><span>Séance conseillée</span><b>${h(g.proposed?.title||'—')}</b></div></div><div class="v5-actions"><button class="btn" data-v5="start-strength" data-week="${w.n}" data-session="${h(g.proposed?.key||'A')}">Ouvrir la séance</button><button class="btn-secondary" data-nav="agenda">Réorganiser l'agenda</button></div><p class="v5-fine">Les recommandations ne remplacent pas un bilan médical et ne prédisent pas les blessures.</p></section><section class="panel"><h3>Ton suivi de progression</h3>${goal.map(x=>`<div class="v5-lift-goal"><div class="v5-row"><b>${h(x.t.title)}</b><strong>${x.test!=null?v4Fmt(x.test)+' / '+x.t.target:'— / '+x.t.target}</strong></div><div class="v5-progress"><span style="width:${x.test!=null?Math.max(0,Math.min(100,Math.round(x.test/x.t.target*100))):0}%"></span></div><small>${x.test!=null?'Performance testée':'Valeur encore à confirmer par test'}</small></div>`).join('')}<button class="btn-secondary" data-v5="go-coach-tests">Renseigner les tests</button></section></div><section class="panel"><h3>Vérifier les tendances de charge</h3><p>Une hausse rapide du kilométrage peut mériter davantage de récupération. Ce n’est ni un seuil universel ni une prédiction de blessure.</p><div class="v5-grid v5-stat-grid"><div class="v5-metric"><span>Semaine courante</span><strong>${current?.km!=null?v5Km(current.km):'—'}</strong></div><div class="v5-metric"><span>Semaine précédente</span><strong>${last?.km!=null?v5Km(last.km):'—'}</strong></div><div class="v5-metric"><span>Volume de force</span><strong>${v4Fmt(v4GetReport(state.week).volume)} kg</strong></div><div class="v5-metric"><span>Séances validées</span><strong>${v4GetReport(state.week).primary.length} / 3</strong></div></div><div class="v5-actions"><button class="btn-secondary" data-v5-tab="running">Plan course à pied</button><button class="btn-secondary" data-v5-tab="recovery">Récupération</button></div></section><section class="panel"><h3>Mes prochains tests</h3><p class="forge-mini">Programme des dates à titre de rappel, sans remplacer la logique des semaines 8, 12 et 16.</p><div class="v5-form-grid"><label>Prochain test force<input type="date" id="v5-test-date" value="${h(v5.testSchedule.nextDate||'')}"></label><label>Objectif principal<select id="v5-test-type"><option value="bench" ${v5.testSchedule.type==='bench'?'selected':''}>Développé couché</option><option value="squat" ${v5.testSchedule.type==='squat'?'selected':''}>Squat</option><option value="dead" ${v5.testSchedule.type==='dead'?'selected':''}>Soulevé de terre</option><option value="pullups" ${v5.testSchedule.type==='pullups'?'selected':''}>Tractions</option></select></label></div><button class="btn-secondary" data-v5="save-test">Planifier le rappel</button><p class="v5-fine">Un test maximal est à réaliser seulement lorsque tu es suffisamment récupéré, avec une technique et un environnement adaptés.</p></section>`}
const v5MobilityMoves={
 complet:[['Respiration diaphragmatique','Respirer calmement, côtes mobiles, sans bloquer.'],['Chat-vache lent','Alterner doucement mobilité thoracique, sans forcer les lombaires.'],['Rotation thoracique','À quatre pattes, ouvrir le haut du dos sans tirer sur le cou.'],['Mobilité chevilles','Genou vers l’avant, talon posé, amplitude confortable.'],['Fente fléchisseur de hanche','Bassin stable, étirement léger, sans cambrer.'],['Épaules au mur','Glisser les bras sans douleur ni haussement excessif.'],['Squat assisté confortable','Se tenir à un support, contrôler la profondeur.']],
 haut:[['Respiration lente','Détendre les épaules, respirer régulièrement.'],['Cercles d’épaules','Petits puis grands cercles, sans douleur.'],['Rotation thoracique','Coude vers le plafond, bassin stable.'],['Glissement des bras au mur','Dos neutre et amplitudes tolérées.'],['Ouverture pectorale douce','Ne pas forcer l’avant de l’épaule.'],['Élastique léger : ouverture','Écarter les mains sans tirer sur la nuque.']],
 bas:[['Marche très facile','Démarrer sans chercher d’intensité.'],['Chevilles au mur','Talon au sol, mouvement fluide.'],['Fente hanches douce','Bassin stable, fessier légèrement engagé.'],['Hinge sans charge','Hanches en arrière, colonne neutre.'],['Rotation hanches','Explorer les amplitudes sans douleur.'],['Squat assisté','Amplitude confortable, mains à un support.']],
 coureur:[['Marche ou trot léger','Commencer doucement.'],['Montées de genoux lentes','Placement du bassin stable, sans impact important.'],['Chevilles dynamiques','Bascule avant/arrière en appui.'],['Fentes arrière contrôlées','Petit pas, genou aligné.'],['Mobilité de hanche','Rotation de hanche debout en appui.'],['Mollets en montée lente','Monter puis redescendre doucement si confortable.'],['Retour au calme','Marcher puis respirer sans hâte.']]
};
function v5MobilityPage(){const moves=v5MobilityMoves[v5MobilityFocus]||v5MobilityMoves.complet;const seconds=v5MobilityDuration*60/moves.length;return `<div class="v5-grid"><section class="panel"><h3>Ma routine de mobilité</h3><p>Une routine courte, répétable et adaptée à l'entraînement du jour. La mobilité ne doit pas provoquer de douleur vive.</p><div class="v5-form-grid"><label>Durée<select id="v5-mob-min">${[5,10,20].map(n=>`<option value="${n}" ${n===v5MobilityDuration?'selected':''}>${n} minutes</option>`).join('')}</select></label><label>Zone<select id="v5-mob-focus">${[['complet','Corps complet'],['haut','Haut du corps'],['bas','Bas du corps']].map(([id,t])=>`<option value="${id}" ${id===v5MobilityFocus?'selected':''}>${t}</option>`).join('')}</select></label></div><div class="v5-mini-list">${moves.map(([name,desc],i)=>`<div class="v5-mob-line"><div><b>${i+1}. ${h(name)}</b><small>${h(desc)}</small></div><strong>~${Math.round(seconds/5)*5} s</strong></div>`).join('')}</div><button class="btn" data-v5="mob-done">Marquer cette routine comme réalisée</button></section><section class="panel"><h3>Ton suivi mobilité</h3><p>${Object.keys(v5.mobilityLog).filter(k=>k.startsWith(v5Iso())).length?'Routine enregistrée aujourd’hui.':'Aucune routine enregistrée aujourd’hui.'}</p><p>${Object.values(v5.mobilityLog).filter(x=>x?.date>=forgeRunShift(v5Iso(),-6)).length} routine(s) sur les 7 derniers jours.</p><div class="v5-note">Si une douleur s'aggrave pendant ou après un mouvement, stoppe l'exercice concerné et consulte un professionnel de santé si nécessaire.</div><p class="v5-fine">Source : ${v5SafeLink(v5SourceLinks.nhs,'NHS · Reprise de l’activité')}</p></section></div>`}
function v5RecoveryPage(){const d=v5TodayValue(),recent=Object.entries(v5.checkins).filter(([date])=>date>=forgeRunShift(v5Iso(),-13)&&date<=v5Iso()).sort((a,b)=>a[0].localeCompare(b[0])),avg=key=>{const nums=recent.map(([,v])=>Number(v[key])).filter(x=>x>0);return nums.length?Math.round(nums.reduce((a,b)=>a+b,0)/nums.length*10)/10:null};return `${v5TodayHero()}<div class="v5-grid"><section class="panel"><h3>Journal de récupération</h3><p class="forge-mini">Les valeurs viennent uniquement de tes déclarations et des séances Garmin importées.</p><div class="v5-form-grid"><label>Fatigue 1–10<input id="v5-fatigue" type="number" min="1" max="10" value="${h(d.fatigue??'')}"></label><label>Sommeil (h)<input id="v5-sleep" type="number" min="0" max="16" step="0.5" value="${h(d.sleep??'')}"></label><label>Courbatures 1–10<input id="v5-soreness" type="number" min="1" max="10" value="${h(d.soreness??'')}"></label><label>Douleur 0–10<input id="v5-pain" type="number" min="0" max="10" value="${h(d.pain??'')}"></label></div><button class="btn" data-v5="save-checkin">Enregistrer et actualiser le conseil</button></section><section class="panel"><h3>Tendance sur 14 jours</h3><div class="v5-mini-list"><div><span>Fatigue moyenne renseignée</span><b>${avg('fatigue')??'—'}${avg('fatigue')?'/10':''}</b></div><div><span>Sommeil moyen renseigné</span><b>${avg('sleep')??'—'}${avg('sleep')?' h':''}</b></div><div><span>Courbatures moyennes</span><b>${avg('soreness')??'—'}${avg('soreness')?'/10':''}</b></div><div><span>Jours déclarés</span><b>${recent.length}</b></div></div><p class="v5-fine">Pas de score de récupération médical ou de risque de blessure : seulement des tendances descriptives, à interpréter avec ton ressenti.</p></section></div>`}
const v5Lessons=[
 {id:'progression',cat:'force',title:'Progresser sans forcer à chaque séance',time:5,intro:'La progression utilise les charges, répétitions, séries et semaines de récupération. Une séance difficile n’est pas forcément une séance productive.',steps:['Valide d’abord les répétitions prévues avec une technique stable.','Si le RIR est au niveau prévu, envisage une hausse modeste, puis réévalue.','Conserve une charge ou réduis le volume si la récupération se dégrade.'],question:'Un exercice est devenu trop difficile alors que tu dors mal. Que faire ?',options:['Augmenter le poids malgré tout','Réévaluer la charge et la récupération','Supprimer la semaine entière'],answer:1,source:'acsm'},
 {id:'rir',cat:'force',title:'Comprendre le RIR et le RPE',time:4,intro:'RIR : répétitions que tu estimes encore possibles en gardant une technique acceptable. RPE : effort ressenti.',steps:['RIR 3 signifie environ trois répétitions supplémentaires possibles.','Le RIR est une estimation, pas une mesure instrumentale.','Note-le avec les charges pour contextualiser tes performances.'],question:'RIR 2 correspond à…',options:['Deux séries à effectuer','Environ deux répétitions encore possibles','Deux minutes de repos'],answer:1,source:'acsm'},
 {id:'squat',cat:'force',title:'Squat : une exécution contrôlée',time:5,intro:'Une trajectoire et une amplitude adaptées à ta morphologie permettent de travailler avec une technique reproductible.',steps:['Installe les sécurités du rack et garde les appuis stables.','Inspire, gaine, puis descends en contrôlant les genoux et le tronc.','Remonte sans perdre l’équilibre, sans chercher une amplitude douloureuse.'],question:'Quel repère est prioritaire ?',options:['Un mouvement stable et sans douleur','Une profondeur identique pour tous','Une charge maximale à chaque séance'],answer:0,source:'acsm'},
 {id:'bench',cat:'force',title:'Développé couché et sécurité',time:5,intro:'Un placement stable et un pareur pour les charges exigeantes facilitent la pratique.',steps:['Pieds au sol, omoplates rapprochées, prise symétrique.','Contrôle la descente et maintiens une trajectoire régulière.','Utilise des supports de sécurité ou un pareur pour les charges lourdes.'],question:'À l’approche d’une charge maximale…',options:['Supprimer les séries d’approche','Utiliser un pareur ou des sécurités','Décoller volontairement les pieds'],answer:1,source:'acsm'},
 {id:'deadlift',cat:'force',title:'Soulevé de terre : charnière de hanche',time:5,intro:'La mécanique de hanches et une progression adaptée comptent davantage que la recherche d’une charge rapide.',steps:['Barre proche des jambes, appuis répartis et tronc gainé.','Pousse le sol et étends les hanches avec contrôle.','Évite la perte de position sous la fatigue ; arrête la série si la technique se détériore.'],question:'Quel comportement aide à progresser ?',options:['Augmenter de 20 kg sans référence','Répéter une technique stable et documenter les séries','Tirer en accélérant avec des à-coups'],answer:1,source:'acsm'},
 {id:'volume',cat:'force',title:'Volume, intensité et récupération',time:5,intro:'Plus de séries ne signifie pas automatiquement plus de progrès : la fatigue et la qualité doivent guider la dose.',steps:['Différencie les séries d’échauffement des séries de travail.','Observe les tendances des répétitions, RIR et performances.','Prévois des semaines plus faciles quand le contexte l’exige.'],question:'Les séries d’échauffement doivent-elles être comptées comme les séries lourdes ?',options:['Toujours', 'Non : elles ont une fonction différente', 'Jamais s’échauffer'],answer:1,source:'acsm'},
 {id:'recovery',cat:'force',title:'Lire les signaux de récupération',time:5,intro:'Fatigue, qualité du sommeil, douleur et performance dessinent un tableau utile, sans diagnostic automatique.',steps:['Note des valeurs cohérentes dans le temps.','Distingue une douleur nouvelle de simples courbatures.','Réduis ou arrête l’exercice si une douleur s’aggrave et recherche un avis adapté si elle persiste.'],question:'Un score de récupération prédit-il une blessure ?',options:['Oui avec certitude','Non, il oriente seulement la discussion','Uniquement en hiver'],answer:1,source:'nhs'},
 {id:'protein',cat:'nutrition',title:'Les protéines pour un sportif',time:4,intro:'La quantité totale quotidienne et la régularité de l’alimentation sont des repères importants.',steps:['Repère ISSN pour la plupart des personnes actives : environ 1,4 à 2,0 g/kg/j.','Répartis les protéines sur les repas selon tes habitudes.','Évite de compter uniquement sur des compléments.'],question:'Pour 80 kg, un repère 1,4–2,0 g/kg représente environ…',options:['20–40 g/j','112–160 g/j','400–600 g/j'],answer:1,source:'issn'},
];
let v5GuideSearch='';
function v5GuidePage(){const categories=[['all','Tous'],['force','Musculation'],['nutrition','Nutrition']];const list=v5Lessons.filter(l=>(v5GuideGroup==='all'||l.cat===v5GuideGroup)&&[l.title,l.intro,...l.steps].join(' ').toLowerCase().includes(v5GuideSearch.toLowerCase()));const chosen=v5Lessons.find(l=>l.id===v5Lesson)||v5Lessons[0],completed=Object.values(v5.lessonProgress).filter(x=>x?.passed).length;return `<div class="v5-grid"><section class="panel"><div class="panel-header"><h3>Académie FORGE</h3>${statusTag(`${completed}/${v5Lessons.length} acquis`,'blue')}</div><p>Des leçons courtes, des consignes de terrain et un quiz. Les enseignements s’appuient sur les sources indiquées, sans remplacer un accompagnement professionnel.</p><label>Rechercher une notion<input id="v5-lesson-search" placeholder="Ex. squat, endurance, fatigue" value="${h(v5GuideSearch)}"></label><div class="v5-topic-filters">${categories.map(([id,n])=>`<button class="v5-filter ${v5GuideGroup===id?'on':''}" data-v5-group="${id}">${n}</button>`).join('')}</div><div class="v5-lessons">${list.map(l=>`<button class="v5-lesson ${chosen.id===l.id?'selected':''}" data-v5-lesson="${l.id}"><span><b>${h(l.title)}</b><small>${l.time} min · ${v5.lessonProgress[l.id]?.passed?'Validée':'À découvrir'}</small></span><span>${v5.lessonProgress[l.id]?.passed?'✓':'›'}</span></button>`).join('')||'<p>Aucun cours trouvé pour ces mots.</p>'}</div></section><section class="panel v5-lesson-detail"><div class="v5-kicker">FICHE PÉDAGOGIQUE · ${chosen.time} MIN</div><h2>${h(chosen.title)}</h2><p>${h(chosen.intro)}</p><h3>À retenir</h3><ol>${chosen.steps.map(s=>`<li>${h(s)}</li>`).join('')}</ol><div class="v5-quiz"><h3>Vérifie ta compréhension</h3><p>${h(chosen.question)}</p>${chosen.options.map((o,i)=>`<label class="v5-choice"><input type="radio" name="v5-quiz-answer" value="${i}">${h(o)}</label>`).join('')}<button class="btn" data-v5="quiz-check" data-id="${chosen.id}">Valider ma réponse</button><p id="v5-quiz-result" role="status" class="v5-fine"></p></div><p class="v5-fine">Source de référence : ${v5SafeLink(v5SourceLinks[chosen.source],{acsm:'ACSM 2026',ioc:'Consensus CIO',nhs:'NHS',issn:'ISSN',fuel:'Nutrition endurance',who:'OMS'}[chosen.source]||'Source')}</p><div class="v5-actions"><button class="btn-secondary" data-v5="lesson-next">Leçon suivante →</button></div></section></div><section class="panel"><h3>Explorer la technique en vidéo</h3><p>La bibliothèque d'exercices de FORGE V4 conserve ses consignes et ses schémas. Les liens ci-dessous ouvrent une recherche externe de démonstrations ; ces vidéos ne sont pas validées individuellement.</p><div class="v5-tech-grid">${['Développé couché barre','Squat barre','Soulevé de terre roumain','Tractions strictes'].map(t=>`<a class="v5-tech-link" target="_blank" rel="noopener noreferrer" href="https://www.youtube.com/results?search_query=${encodeURIComponent(t+' exécution technique sport')}">${h(t)} <span>Rechercher une démonstration ↗</span></a>`).join('')}</div><button class="btn-secondary" data-v5="open-v4-tech">Ouvrir les fiches techniques V4</button></section>`}
function v5NutritionPage(){const weight=Number(DB.weight)||80,choice=v5.nutritionNotes[v5Iso()]||{},time=Number(choice.longDuration)||0,protein=[Math.round(weight*1.4),Math.round(weight*2)],fuel=Number(v5.race.fuelGrams)||60,ref=time>90?Math.round(time/60*fuel):null;return `<div class="v5-grid"><section class="panel"><h3>Mon alimentation au quotidien</h3><div class="v5-metric"><span>Repère protéique ISSN pour ${v4Fmt(weight)} kg</span><strong>${protein[0]}–${protein[1]} g/j</strong><small>1,4–2,0 g/kg/j, selon besoins et contexte. Ce n'est pas une obligation quotidienne chiffrée au gramme près.</small></div><div class="v5-mini-list"><div><span>Jour force</span><b>Repas réguliers, apports suffisants</b></div><div><span>Jour running intense</span><b>Glucides disponibles avant et après</b></div><div><span>Jour repos</span><b>Nutrition équilibrée et récupération</b></div></div><button class="btn-secondary" data-v5="open-nutrition-v4">Ouvrir mon journal nutrition</button></section><section class="panel"><h3>Planifier une séance longue</h3><p>Choisis une durée réelle ou envisagée. Le ravitaillement dépend de tes essais et de tes conditions.</p><div class="v5-form-grid"><label>Durée prévue (min)<input id="v5-long-duration" type="number" min="30" max="900" step="10" placeholder="Facultatif" value="${h(choice.longDuration||'')}"></label><label>Glucides tolérés (g/h)<input id="v5-fuel-rate" type="number" min="0" max="120" step="5" value="${h(v5.race.fuelGrams||60)}"></label></div><div class="v5-metric"><span>Quantité calculée sur la durée choisie</span><strong>${ref!==null?ref+' g':'—'}</strong><small>${ref!==null?'Calcul arithmétique, pas une prescription. Prévois les réserves et les ravitaillements.':'Saisis une durée supérieure à 90 minutes.'}</small></div><button class="btn-secondary" data-v5="nutrition-calc">Calculer et conserver</button><p class="v5-fine">Hydrate-toi selon les conditions, l’effort et ta tolérance ; évite une stratégie imposant de boire au-delà de tes besoins.</p></section></div><section class="panel"><h3>Apprendre le ravitaillement</h3><p>Les recommandations pour les efforts prolongés distinguent la durée, l'intensité et la capacité digestive. Les produits doivent être essayés en entraînement.</p><p>Sources : ${v5SafeLink(v5SourceLinks.issn,'ISSN · Protéines')} · ${v5SafeLink(v5SourceLinks.fuel,'Revue nutrition endurance')}</p></section>`}
const v5RaceChecklist=[['course','Consignes officielles, parcours, horaires et ravitaillements vérifiés'],['gear','Chaussures, vêtements, éclairage et équipement obligatoires testés'],['fuel','Stratégie de glucides et boissons testée en conditions similaires'],['travel','Trajet, stationnement, hébergement et horaires organisés'],['safety','Météo, alternatives et contacts utiles vérifiés'],['rest','Planning des derniers entraînements et récupération adapté']];
function v5RacePage(){const race=v5.race,valid=/^\d{4}-\d{2}-\d{2}$/.test(race.date||''),days=valid?Math.ceil((dd(race.date)-dd(v5Iso()))/86400000):null,complete=v5RaceChecklist.filter(([id])=>v5.raceChecks[(race.date||'')+':'+id]?.done).length;return `<div class="v5-grid"><section class="panel"><h3>Ma prochaine compétition</h3><div class="v5-form-grid"><label>Nom de l'épreuve<input id="v5-race-name" maxlength="80" placeholder="Ex. semi-marathon" value="${h(race.name||'')}"></label><label>Date<input id="v5-race-date" type="date" value="${h(race.date||'')}"></label><label>Distance (km)<input id="v5-race-km" type="number" min="1" max="500" step="0.1" value="${h(race.distance||'')}"></label><label>Objectif personnel<textarea id="v5-race-goal" rows="2" placeholder="Finir en forme, chrono visé…">${h(race.goal||'')}</textarea></label></div><button class="btn" data-v5="race-save">Enregistrer ma course</button></section><section class="panel"><h3>Compte à rebours</h3><div class="v5-big-count">${days===null?'—':days>=0?days:'Terminée'}${days!==null&&days>=0?'<small> jours</small>':''}</div><p>${h(race.name||'Aucune course définie')}</p><p class="forge-mini">${days!==null&&days<=7&&days>=0?'Dernière semaine : garder de la fraîcheur et éviter les changements non testés.':days!==null&&days<0?'Tu peux conserver cette épreuve dans l’historique et préparer la suivante.':'Complète la date pour afficher le décompte.'}</p><button class="btn-secondary" data-v5="race-calendar" ${!valid||!race.name?'disabled':''}>Ajouter un rappel .ics</button></section></div><section class="panel"><div class="panel-header"><h3>Checklist avant départ</h3>${statusTag(`${complete}/${v5RaceChecklist.length} vérifiés`,'blue')}</div><div class="v5-checks">${v5RaceChecklist.map(([id,label])=>`<label><input type="checkbox" data-v5-check="${id}" ${v5.raceChecks[(race.date||'')+':'+id]?.done?'checked':''}>${h(label)}</label>`).join('')}</div><p class="v5-fine">Les éléments non cochés restent « à vérifier » : FORGE ne prétend pas connaître les consignes propres à ta course.</p></section><section class="panel"><h3>Stratégie de compétition</h3><p>Établis la stratégie à partir d’une durée réaliste, de ravitaillements confirmés, de ton matériel et des aliments déjà tolérés. Ton ancien programme de trail n’est pas réutilisé sans validation.</p><div class="v5-actions"><button class="btn-secondary" data-v5-tab="nutrition">Préparer mon ravitaillement</button><button class="btn-secondary" data-v5-tab="running">Organiser ma semaine</button></div></section>`}
function v5ReportsPage(){const report=v4GetReport(state.week),week=report.w,dist=forgeUniqueRuns().filter(x=>x.date>=week.start&&x.date<=week.end),km=dist.reduce((a,x)=>a+Number(x.distanceKm),0),tests=Object.values(v4.tests).filter(x=>x&&x.date>=week.start&&x.date<=week.end),checks=Object.values(v5.checkins).filter(x=>x&&x.date>=week.start&&x.date<=week.end);return `<section class="panel"><div class="panel-header"><h3>Bilan sport combiné · semaine ${week.n}</h3>${statusTag('Mesures et déclarations','blue')}</div><div class="v5-grid v5-stat-grid"><div class="v5-metric"><span>Musculation validée</span><strong>${report.primary.length} / 3</strong><small>+ ${report.logs.filter(x=>x.session==='D').length} facultative(s)</small></div><div class="v5-metric"><span>Kilomètres de course enregistrés</span><strong>${dist.length?v5Km(km):'—'}</strong><small>${dist.length?dist.length+' sortie(s)':'Aucune activité enregistrée'}</small></div><div class="v5-metric"><span>Séries enregistrées</span><strong>${report.sets}</strong><small>${v4Fmt(report.volume)} kg de charge externe cumulée</small></div><div class="v5-metric"><span>Tests confirmés</span><strong>${tests.length}</strong><small>${checks.length} état(s) de récupération déclaré(s)</small></div></div><h3>Priorité à travailler</h3><p>${h(v4ReportPriority(report))}</p><div class="v5-note">${h(v5TodayState().reason)}</div><button class="btn-secondary" data-v5="print-bilan">Imprimer ce bilan / PDF</button><div class="v5-actions"><button class="btn-secondary" data-nav="journal">Mes graphiques complets</button><button class="btn-secondary" data-v5="go-coach-tests">Mes tests de force</button></div></section><section class="panel"><h3>État de tes connaissances</h3><p>${Object.values(v5.lessonProgress).filter(x=>x.passed).length} / ${v5Lessons.length} fiches validées au quiz.</p><button class="btn-secondary" data-v5-tab="guide">Continuer à apprendre</button></section>`}
const v5Tabs=[['today','Aujourd’hui','◉'],['running','Running','↗'],['force','Force','▦'],['recovery','Récupération','♡'],['mobility','Mobilité','◇'],['nutrition','Nutrition','◍'],['guide','Académie','▤'],['race','Courses','⚑'],['reports','Bilans','⌁']];
function v5Page(){const view={today:v5TodayPage,running:()=>v5RunningPage(),force:v5TrainingPage,recovery:v5RecoveryPage,mobility:v5MobilityPage,nutrition:v5NutritionPage,guide:v5GuidePage,race:v5RacePage,reports:v5ReportsPage};const content=view[v5tab]||view.today;
 return `<div class="v5-page"><div class="page-heading"><div><span class="eyebrow">FORGE V5 · COMPAGNON</span><h1>Mon carnet de sport</h1><p>Programme, séances, résultats et récupération réunis sur ${programLength()} semaines. Aucun chronomètre de course.</p></div></div><div class="v5-tabs" aria-label="Parcours du compagnon">${v5Tabs.map(([id,title,icon])=>`<button type="button" data-v5-tab="${id}" class="v5-tab ${v5tab===id?'current':''}" aria-pressed="${v5tab===id}"><span aria-hidden="true">${icon}</span>${h(title)}</button>`).join('')}</div><div class="v5-content">${content()}</div><div class="v5-footer">FORGE accompagne ta pratique, sans diagnostic, garantie de performance ou décision automatique. Sources : ${v5SafeLink(v5SourceLinks.acsm,'ACSM 2026')} · ${v5SafeLink(v5SourceLinks.ioc,'CIO · charge')} · ${v5SafeLink(v5SourceLinks.issn,'ISSN')} · ${v5SafeLink(v5SourceLinks.who,'OMS')}</div></div>`;
}
// Conserver et enrichir le chemin de navigation historique : aucune suppression d'écran V4.
const v5NavDesktop=document.querySelector('.desktop-nav');
const v5NavMobile=document.querySelector('.mobile-nav');

if(false&&v5NavMobile&&!v5NavMobile.querySelector('[data-nav="companion"]'))v5NavMobile.querySelector('[data-nav="dashboard"]').insertAdjacentHTML('afterend','<button data-nav="companion" class="mobile-link"><span>✦</span>Compagnon</button>');
const v5FormerAugment=augmentPage;
augmentPage=function(){v5FormerAugment();if(state.page==='companion'){el.innerHTML=v5Page();document.title='FORGE | Compagnon V5'}else if(state.page==='dashboard'){
 const heading=el.querySelector('.page-heading')||el.firstElementChild;
 if(heading)heading.insertAdjacentHTML('beforebegin',`<div class="v5-dashboard-banner"><div><span class="v5-label">NOUVEAU · FORGE V5</span><b>Un compagnon, pas seulement un programme</b><p>Séance du jour, running, fatigue, mobilité et cours pratiques en un seul endroit.</p></div><button class="btn" data-nav="companion">Ouvrir mon compagnon →</button></div>`);
 }else if(state.page==='journal'){
 const line=el.querySelector('.h2line');if(line)line.insertAdjacentHTML('beforebegin','<button class="btn-secondary v5-journal" data-nav="companion" data-v5-jump="reports">Mon bilan combiné course + force →</button>');
 }else if(state.page==='conseils'){
 const heading=el.querySelector('.page-heading');if(heading)heading.insertAdjacentHTML('afterend',`<div class="v5-dashboard-banner"><div><span class="v5-label">GUIDE PÉDAGOGIQUE</span><b>Apprendre, pratiquer, vérifier</b><p>15 fiches et mini-quiz sur la force, la course, le ravitaillement et la récupération.</p></div><button class="btn" data-v5-tab="guide">Ouvrir l'Académie →</button></div>`);
 }};
// Fusion non destructive des enregistrements V5 après une restauration / synchronisation cloud.
const v5OldMerge=mergeDB;
mergeDB=function(remote){const existing=JSON.parse(JSON.stringify(DB.v5||{}));v5OldMerge(remote);const remote5=remote?.v5||{};const saved={...remote5,...existing};for(const key of ['checkins','runningPlan','runningSessions','mobilityLog','lessonProgress','raceChecks','testSchedule','measurements','trainingNotes','nutritionNotes']){
 if(key==='testSchedule'){saved.testSchedule={...(remote5.testSchedule||{}),...(existing.testSchedule||{})};continue;}
 const rm=remote5[key]||{},lm=existing[key]||{},map={...rm};for(const [id,item]of Object.entries(lm)){
  const old=rm[id];if(old===undefined||!old||new Date(item?.updatedAt||item?.recordedAt||0)>=new Date(old?.updatedAt||old?.recordedAt||0))map[id]=item;
 }saved[key]=map;
 }saved.preferences={...(remote5.preferences||{}),...(existing.preferences||{})};const a=remote5.race||{},b=existing.race||{};saved.race=new Date(a.updatedAt||0)>new Date(b.updatedAt||0)?a:b;
 for(const key of Object.keys(v5))delete v5[key];Object.assign(v5,saved);DB.v5=v5;v5Save();};
function v5CurrentNav(tab){v5tab=tab;state.page='companion';render();window.scrollTo({top:0,behavior:'instant'})}
function v5SaveCheckin(){const d=v5Iso();const fields=[['fatigue',1,10],['sleep',0,16],['soreness',1,10],['pain',0,10]];const entry={date:d,updatedAt:v5Stamp()};for(const [key,min,max] of fields){const node=document.getElementById('v5-'+key),s=node?.value;if(s===undefined)return;if(s===''){entry[key]='';continue}const n=Number(s);if(!Number.isFinite(n)||n<min||n>max){notify('Vérifie '+key+' : valeur hors plage.');return}entry[key]=n}v5.checkins[d]=entry;v5Save();render();notify('État du jour enregistré. Les recommandations ont été actualisées.');}
function v5SaveRunPrefs(){const kmInput=document.getElementById('v5-runkm')?.value||'',km=kmInput?Number(kmInput):'';if(km!==''&&(!Number.isFinite(km)||km<5||km>200)){notify('Volume cible invalide (5 à 200 km, ou vide).');return}v5.preferences.weeklyKm=km;v5.preferences.runningDays=Number(document.getElementById('v5-rundays')?.value)||3;v5.preferences.runPace=document.getElementById('v5-runpace')?.value?.slice(0,15)||'';v5.preferences.updatedAt=v5Stamp();v5Save();render();notify('Préférences running enregistrées.');}
function v5AddCalendar(btn){const date=btn.dataset.date,type=btn.dataset.type;const tmpl=v5RunTemplates.find(t=>t.type===type)||v5RunTemplates[0];if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;if(!DB.calendar[date])DB.calendar[date]=[];
 if(DB.calendar[date].some(e=>e.type===type&&e.source==='v5-plan')){notify('Cette proposition est déjà dans ton agenda.');return}
 DB.calendar[date].push({type,source:'v5-plan',note:`Séance suggérée FORGE V5 · ${tmpl.title}`,addedAt:v5Stamp()});v5Save();notify('Séance ajoutée au calendrier, non marquée comme réalisée.');}
function v5MarkMobility(){const id=v5Iso()+'-'+Date.now();v5.mobilityLog[id]={date:v5Iso(),focus:v5MobilityFocus,duration:v5MobilityDuration,updatedAt:v5Stamp()};v5Save();render();notify('Routine de mobilité ajoutée au suivi.');}
function v5SaveRace(){const name=document.getElementById('v5-race-name')?.value?.trim().slice(0,80)||'',date=document.getElementById('v5-race-date')?.value||'',distance=document.getElementById('v5-race-km')?.value||'',goal=document.getElementById('v5-race-goal')?.value?.trim().slice(0,350)||'';if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date)){notify('Date de compétition invalide.');return}if(distance&&!(Number(distance)>=1&&Number(distance)<=500)){notify('Distance invalide.');return}v5.race={...v5.race,name,date,distance,goal,updatedAt:v5Stamp()};v5Save();render();notify('Compétition enregistrée.');}
function v5RaceICS(){const race=v5.race;if(!race.name||!race.date)return;const clean=s=>String(s||'').replace(/\\/g,'\\\\').replace(/[;,]/g,'\\$&').replace(/\r?\n/g,'\\n');const d=race.date.replace(/-/g,''),end=forgeRunShift(race.date,1).replace(/-/g,'');const str=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//FORGE//Competition//FR','BEGIN:VEVENT','UID:forge-'+d+'@forge-musculation','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z','DTSTART;VALUE=DATE:'+d,'DTEND;VALUE=DATE:'+end,'SUMMARY:'+clean(race.name),'DESCRIPTION:'+clean(race.goal||'Épreuve sportive'),'END:VEVENT','END:VCALENDAR'].join('\r\n');dl(str,'FORGE-course-'+d+'.ics','text/calendar;charset=utf-8');}
function v5StoreNutrition(){const d=v5Iso(),min=document.getElementById('v5-long-duration')?.value||'',fuel=Number(document.getElementById('v5-fuel-rate')?.value);if(min&&!(Number(min)>=30&&Number(min)<=900)){notify('Durée invalide.');return}if(!Number.isFinite(fuel)||fuel<0||fuel>120){notify('Glucides : indique entre 0 et 120 g/h.');return}v5.nutritionNotes[d]={date:d,longDuration:min?Number(min):'',fuelGrams:fuel,updatedAt:v5Stamp()};v5.race.fuelGrams=fuel;v5Save();render();notify('Calcul et repères conservés.');}
function v5QuizCheck(btn){const lesson=v5Lessons.find(x=>x.id===btn.dataset.id),picked=document.querySelector('input[name="v5-quiz-answer"]:checked'),out=document.getElementById('v5-quiz-result');if(!lesson||!out)return;if(!picked){out.textContent='Sélectionne une réponse.';return}const passed=Number(picked.value)===lesson.answer;v5.lessonProgress[lesson.id]={passed,updatedAt:v5Stamp(),lastAnswer:Number(picked.value)};v5Save();out.textContent=passed?'Bonne réponse. Leçon validée.':'À revoir : '+lesson.options[lesson.answer]+'. Relis les points clés.';out.style.color=passed?'#9bedd0':'#ffd4a2';}
function v5PrintReport(){const section=document.querySelector('.v5-content');if(!section)return;const win=window.open('','_blank');if(!win){notify('Autorise les fenêtres pour imprimer ton bilan.');return}win.document.write('<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>FORGE · Bilan</title><style>body{font-family:Arial,sans-serif;color:#13253a;margin:35px}button,.v5-actions,.v5-quiz{display:none}section{border:1px solid #ddd;padding:20px;margin:10px 0}.v5-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}strong{font-size:19px}.v5-metric{padding:10px;border:1px solid #ddd}</style><style>@media(max-width:800px){.mobile-nav.hybrid-mobile-nav{grid-template-columns:repeat(4,1fr)!important}}</style></head><body><h1>FORGE · Bilan de la semaine</h1>'+section.innerHTML+'</body></html>');win.document.close();win.focus();setTimeout(()=>win.print(),250);}
function v5CoachTests(){v4tab='tests';setPage('coach')}
function v5OpenV4Tech(){v4tab='technique';setPage('coach')}
function v5SafeNumber(str,min,max){if(str===''||str==null)return null;const n=Number(str);return Number.isFinite(n)&&n>=min&&n<=max?n:null}
// Un seul système de délégation ; il n'interfère pas avec la saisie et les événements V4.
document.addEventListener('click',e=>{
 const tab=e.target.closest('[data-v5-tab]');if(tab){e.preventDefault();v5CurrentNav(tab.dataset.v5Tab);return}
 const lesson=e.target.closest('[data-v5-lesson]');if(lesson){v5Lesson=lesson.dataset.v5Lesson;render();return}
 const group=e.target.closest('[data-v5-group]');if(group){v5GuideGroup=group.dataset.v5Group;render();return}
 const btn=e.target.closest('[data-v5]');if(!btn)return;const action=btn.dataset.v5;
 if(action==='start-strength'){state.week=Number(btn.dataset.week)||state.week;state.session=btn.dataset.session||'A';saveUI();setPage('programme');return}
 if(action==='save-checkin'){v5SaveCheckin();return}
 if(action==='save-runprefs'){v5SaveRunPrefs();return}
 if(action==='add-run-calendar'){v5AddCalendar(btn);return}
 if(action==='go-running'){v5CurrentNav('running');document.querySelector('.forge-log-panel')?.scrollIntoView({behavior:'smooth',block:'start'});return}
if(action==='manual-run-save'){
 const date=document.getElementById('forge-run-date')?.value||'', km=Number(document.getElementById('forge-run-km')?.value), minutes=Number(document.getElementById('forge-run-min')?.value);
 const type=document.getElementById('forge-run-type')?.value||'easy', rpe=document.getElementById('forge-run-rpe')?.value||'', notes=(document.getElementById('forge-run-notes')?.value||'').trim().slice(0,240);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date>v5Iso()){notify('Choisis une date de séance valide.');return}
 if(!Number.isFinite(km)||km<=0||km>300){notify('Renseigne une distance réelle entre 0 et 300 km.');return}
 if(!Number.isFinite(minutes)||minutes<1||minutes>1440){notify('Renseigne une durée réelle entre 1 et 1440 minutes.');return}
 const name=({easy:'Endurance facile',long:'Sortie longue',tempo:'Tempo',interval:'Fractionné',other:'Autre sortie'})[type]||'Course à pied',id='user-'+Date.now();
 v5.runningSessions[id]={id,workout:type,date,distanceKm:km,durationMin:minutes,rpe:rpe||null,notes,recordedAt:v5Stamp(),updatedAt:v5Stamp(),source:'Saisie manuelle'};
 v4.garminRuns['manual-'+id]={id:'manual-'+id,date,type:'running',distanceKm:km,durationMin:minutes,origin:'manual',name,rpe:rpe||null,notes,updatedAt:v5Stamp()};
 v5Save();render();notify('Sortie enregistrée dans ton carnet.');return;
}
 if(action==='mob-done'){v5MarkMobility();return}
 if(action==='race-save'){v5SaveRace();return}
 if(action==='race-calendar'){v5RaceICS();return}
 if(action==='quiz-check'){v5QuizCheck(btn);return}
 if(action==='lesson-next'){const i=v5Lessons.findIndex(x=>x.id===v5Lesson);v5Lesson=v5Lessons[(i+1)%v5Lessons.length].id;render();return}
 if(action==='go-coach-tests'){v5CoachTests();return}
 if(action==='open-v4-tech'){v5OpenV4Tech();return}
 if(action==='open-nutrition-v4'){v4tab='nutrition';setPage('coach');return}
 if(action==='nutrition-calc'){v5StoreNutrition();return}
 if(action==='save-test'){const date=document.getElementById('v5-test-date')?.value||'',type=document.getElementById('v5-test-type')?.value||'bench';if(date&&!/^\d{4}-\d{2}-\d{2}$/.test(date)){notify('Date invalide.');return}v5.testSchedule={nextDate:date,type,updatedAt:v5Stamp()};v5Save();notify('Rappel de test enregistré.');return}
 if(action==='print-bilan'){v5PrintReport();return}
});
document.addEventListener('change',e=>{
 const t=e.target;if(t?.id==='v5-runweek'){v5RunWeek=Math.max(1,Math.min(16,Number(t.value)||state.week));render();return}
 if(t?.id==='v5-mob-min'){v5MobilityDuration=Number(t.value)||10;render();return}
 if(t?.id==='v5-mob-focus'){v5MobilityFocus=t.value;render();return}
 if(t?.matches?.('[data-v5-check]')){const key=(v5.race.date||'')+':'+t.dataset.v5Check;v5.raceChecks[key]={done:t.checked,updatedAt:v5Stamp()};v5Save();return}
});
document.addEventListener('input',e=>{if(e.target?.id==='v5-lesson-search'){const pos=e.target.selectionStart;v5GuideSearch=e.target.value;render();const t=document.getElementById('v5-lesson-search');if(t){t.focus();try{t.setSelectionRange(pos,pos)}catch{}}}});
/* FORGE V5.1 – Programmateur de séances pour Garmin, sans fausse synchronisation cloud. */
if(!v5.garminExports || typeof v5.garminExports !== 'object') v5.garminExports={};
let fwWeek=state.week;
const fwDays=['Lundi','Mardi','Mercredi','Jeudi','Vendredi','Samedi','Dimanche'];
const fwDatePlus=(iso,n)=>forgeRunShift(iso,n);
const fwDayLabel=iso=>{const d=new Date(iso+'T12:00:00');return fwDays[(d.getDay()+6)%7]};
const fwClock=iso=>`${fwDayLabel(iso)} ${iso.slice(8,10)}/${iso.slice(5,7)}`;
function fwBase(w){const week=DATA.weeks[w-1];
 const strength=week.workouts.map((session,i)=>({id:'S'+session.key,type:'strength',title:session.title,subtitle:session.focus,optional:!!session.optional,session,defaultDate:fwDatePlus(week.start,[0,2,4,5][i]),duration:week.start==="2026-11-23"?20:60}));
 return {week,entries:strength};}
function fwStore(w){const key=String(w);if(!v5.garminExports[key]||typeof v5.garminExports[key]!=='object')v5.garminExports[key]={updatedAt:v5Stamp(),items:{}};
 if(!v5.garminExports[key].items ||typeof v5.garminExports[key].items!=='object')v5.garminExports[key].items={};return v5.garminExports[key]}
function fieldRuns(){
 let book={};try{book=JSON.parse(localStorage.getItem('sillage-v1'))||{}}catch{}
 return (window.PLAN||[]).map(s=>({...s,...book.edits?.[s.id]})).filter(s=>s.type==='course'&&s.minutes>0&&!/^repos/i.test(s.title)&&!['Annulée','Report à prévoir'].includes(s.status));
}
function fieldWeekCalendar(start){
 const end=DuoField.shift(start,6),within=d=>d>=start&&d<=end;
 const rows=fieldRuns().filter(s=>within(s.date)).map(s=>({id:'run-'+s.id,day:s.date,time:'08:00',title:'Sillage · '+s.title,min:Number(s.minutes)}));
 for(const week of programWeeks())for(const x of fwSchedule(week.n).entries){
  const explicit=Object.entries(DB.calendar||{}).filter(([day,events])=>day>=week.start&&day<=week.end&&events.some(e=>e.type===x.session.key)).map(([day])=>day);
  const days=explicit.length?explicit:[x.date];
  for(const day of days.filter(within))rows.push({id:'forge-'+week.n+'-'+x.id+(days.length>1?'-'+day:''),day,title:'FORGE · '+x.title,time:'18:00',min:Number(x.duration)||60,optional:x.optional&&!explicit.length&&!x.enabled});
 }
 DuoField.calendar(rows.sort((a,b)=>(a.day+a.time).localeCompare(b.day+b.time)),start);
}
function fieldLegs(){
 const w=wk(),s=currentWorkout(),entry=fwSchedule(w.n).entries.find(e=>e.session.key===s.key),ex=exFiltered(s).filter(e=>e.id==='squat');
 if(!entry||!ex.length)return;
 const b=DuoField.modal('Adapter ma semaine de force'),key=keyFor(w.n,s.key),active=DB.program?.squatAdjust?.[key]===true;
 const scheduled=Object.entries(DB.calendar||{}).find(([d,ev])=>d>=w.start&&d<=w.end&&ev.some(e=>e.type===s.key))?.[0]||entry.date;
 const runs=fieldRuns().filter(r=>r.date>=DuoField.shift(w.start,-2)&&r.date<=DuoField.shift(w.end,3)&&(/longue|trail/i.test(r.title)||Number(r.minutes)>=75));
 const nr=ex[0].planned_sets;
 b.innerHTML='<p>'+h(s.title)+' · '+h(scheduled)+'</p><p>'+ (runs.length?'Sorties longues à proximité : '+runs.map(r=>h(r.date)+' · '+h(r.title)).join(' / '):'Aucune sortie longue repérée autour de cette semaine.')+'</p><form><label>Déplacer cette séance au<input type="date" name="date" min="'+w.start+'" max="'+w.end+'" value="'+scheduled+'" required></label><p>Volume conservé · squat : '+nr+' série(s).</p><button>Confirmer le déplacement</button></form><hr><p>Garder le jour prévu · '+h(ex[0].name)+' : '+nr+' → '+(active?ex[0].fieldBaseSets:Math.max(1,nr-1))+' série(s). Les autres exercices gardent leur volume.</p><button data-volume '+(!active&&nr<=1?'disabled':'')+'>'+(active?'Rétablir les séries prévues':'Retirer une série de squat')+'</button><p role="status"></p>';
 b.querySelector('form').onsubmit=e=>{e.preventDefault();const day=new FormData(e.target).get('date');if(day===scheduled){b.querySelector('[role=status]').textContent='Choisis un autre jour de la semaine.';return}
  DB.calendar??={};if(DB.calendar[scheduled])DB.calendar[scheduled]=DB.calendar[scheduled].filter(ev=>ev.type!==s.key);
  DB.calendar[day]??=[];if(!DB.calendar[day].some(ev=>ev.type===s.key))DB.calendar[day].push({type:s.key,addedAt:new Date().toISOString()});
  fwUpdate(w.n,entry.id,{date:day});b.closest('dialog').close();render();notify('Séance déplacée au '+day);};
 b.querySelector('[data-volume]').onclick=()=>{DB.program.squatAdjust??={};DB.program.squatAdjust[key]=!active;DB.program.updatedAt=new Date().toISOString();if(saveDB()){b.closest('dialog').close();render();notify(active?'Volume initial rétabli.':'Volume de squat ajusté pour cette séance.')}};
}
document.addEventListener('click',ev=>{const btn=ev.target.closest('[data-field-week],[data-field-legs]');if(!btn)return;if(btn.hasAttribute('data-field-legs'))fieldLegs();else fieldWeekCalendar(wk().start)});
window.addEventListener('load',()=>{const day=new URLSearchParams(location.search).get('calendrier');if(/^\d{4}-\d\d-\d\d$/.test(day)&&Number.isFinite(Date.parse(day)))fieldWeekCalendar(day)});

function fwSchedule(w){const base=fwBase(w),saved=v5.garminExports[String(w)]?.items||{};return {...base,entries:base.entries.map(e=>({...e,date:saved[e.id]?.date||e.defaultDate,duration:saved[e.id]?.duration||e.duration,enabled:!!saved[e.id]?.enabled}))}}
function fwUpdate(w,id,patch){const entry=fwBase(w).entries.find(x=>x.id===id);if(!entry)return;const store=fwStore(w);store.items[id]={date:entry.defaultDate,duration:entry.duration,enabled:false,...store.items[id],...patch};store.updatedAt=v5Stamp();saveDB();}
function fwEscText(text){return String(text||'').replace(/[\\;,]/g,x=>'\\'+x).replace(/\r?\n/g,'\\n')}
function fwFileName(text){return String(text).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9._-]+/g,'-').replace(/^-|-$/g,'').slice(0,75)}
function fwIcs(entries){const now=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');let rows=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//FORGE//Seances programmees//FR','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
 for(const e of entries){const day=e.date.replace(/-/g,''),end=fwDatePlus(e.date,1).replace(/-/g,'');const notes=e.type==='running'?`${e.subtitle}. Effort programme, non effectue.`:`Musculation : ${e.session.exercises.length} exercices disponibles, format ${e.duration} minutes. Seance programmee, non effectuee.`;
 rows.push('BEGIN:VEVENT','UID:forge-'+fwFileName(e.id+'-'+e.date)+'@forge-musculation-dylan.vercel.app','DTSTAMP:'+now,'DTSTART;VALUE=DATE:'+day,'DTEND;VALUE=DATE:'+end,'SUMMARY:'+fwEscText('FORGE · '+e.title),'DESCRIPTION:'+fwEscText(notes),'END:VEVENT')}
 rows.push('END:VCALENDAR');return rows.join('\r\n')+'\r\n';}
// FIT Protocol: en-tête 14 octets, messages FileId(0), Workout(26), WorkoutStep(27), CRC16.
const fwEncoder=new TextEncoder();
function fwFit(workout){const inRun=workout.type==='running';const steps=[];
 if(inRun){const t=workout.slot.template;if(!t||!t.blocks?.length)throw Error('Séance running sans blocs validés');for(const [i,b] of t.blocks.entries()){const name=b.name||'Course';const intensity=/retour au calme/i.test(name)?3:/récupération|marche|trottée/i.test(name)?1:/mise en route|footing facile|départ très facile/i.test(name)?2:0;
  const sec=Math.round(Number(b.sec));if(!Number.isFinite(sec)||sec<1)continue;
  steps.push({name,notes:'RPE '+t.rpe+'. '+(t.cue||''),durationType:0,durationValue:sec*1000,intensity});}}
 else{const s=workout.session;const available=exFiltered(s,workout.duration);if(!available.length)throw Error('Séance sans exercice exportable');
  for(const e of available){const n=Math.min(8,Math.max(1,Number(e.planned_sets)||Number(e.sets)||1));const text=String(e.planned_reps||e.reps||'');const parsed=text.match(/\d+/g)||[];const isTime=/\bmin\b|\bs\b/i.test(text);const timeMatch=text.match(/(\d+)\s*-?\s*(?:\d+)?\s*(min|s)\b/i);const count=parsed.length?Number(parsed[0]):null;
   const baseNotes=`${e.name}. ${text}; RIR ${e.planned_rir??'—'}. ${e.cue||''}`;
   for(let i=0;i<n;i++){
    let durationType=5,durationValue=0;
    if(isTime&&timeMatch){durationType=0;durationValue=Number(timeMatch[1])*(timeMatch[2]==='min'?60000:1000)}
    else if(count&&/^(\d+)(?:[-–]\d+)?(?:\s*\/\s*(?:jambe|bras|côté|cote))?/i.test(text)){durationType=29;durationValue=count}
    steps.push({name:`${e.name} ${i+1}/${n}`,notes:baseNotes,durationType,durationValue,intensity:0});
    if(i<n-1){const r=String(e.rest||'');const m=r.match(/(\d+)\s*(min|s)/i);if(m){const seconds=Number(m[1])*(m[2].toLowerCase()==='min'?60:1);if(seconds>0)steps.push({name:'Repos',notes:'Repos entre les series de '+e.name,durationType:0,durationValue:seconds*1000,intensity:1})}}
   }
  }}
 if(!steps.length)throw Error('Séance non convertible en FIT');if(steps.length>150)throw Error('Séance trop longue pour cet export');
 const text=(v,n)=>{const bytes=fwEncoder.encode(String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,''));const a=new Uint8Array(n);a.set(bytes.slice(0,n-1));return [...a]};
 const u16=n=>[n&255,(n>>8)&255],u32=n=>[n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255];
 const fields=(arr)=>arr.flatMap(x=>[x[0],x[1],x[2]]);
 const fid=[[0,1,0],[1,2,0x84],[2,2,0x84],[3,4,0x8c],[4,4,0x86]];
 const wkt=[[4,1,0],[11,1,0],[6,2,0x84],[8,64,7]];
 const step=[[254,2,0x84],[0,64,7],[1,1,0],[2,4,0x86],[3,1,0],[4,4,0x86],[7,1,0],[10,96,7]];
 const body=[];
 const definition=(id,global,defs)=>body.push(0x40|id,0,0,global&255,(global>>8)&255,defs.length,...fields(defs));
 const record=(id,bytes)=>body.push(id,...bytes);
 definition(0,0,fid);
 const stamp=Math.floor((Date.now()-Date.UTC(1989,11,31))/1000);
 const hash=Array.from(fwEncoder.encode(workout.id+workout.date)).reduce((n,c)=>((n*33)^c)>>>0,5381)||1;
 record(0,[5,...u16(255),...u16(1),...u32(hash),...u32(stamp)]);
 definition(1,26,wkt);
 const title=`FG ${workout.date.slice(5).replace('-','/')} ${workout.type==='running'?'RUN ':''}${workout.title}`;
 record(1,[inRun?1:10,inRun?0:20,...u16(steps.length),...text(title,64)]);
 definition(2,27,step);
 for(let i=0;i<steps.length;i++){const s=steps[i];record(2,[...u16(i),...text(s.name,64),s.durationType,...u32(s.durationValue),2,...u32(0),s.intensity,...text(s.notes,96)])}
 const table=[0x0,0xCC01,0xD801,0x1400,0xF001,0x3C00,0x2800,0xE401,0xA001,0x6C00,0x7800,0xB401,0x5000,0x9C01,0x8801,0x4400];
 const crc=bytes=>{let c=0;for(const b of bytes){c=(c>>4)^table[(c&15)^(b&15)];c=(c>>4)^table[(c&15)^(b>>4)]}return c};
 const header=[14,0x20,0,0,...u32(body.length),46,70,73,84];header.push(...u16(crc(header)));
 const data=[...header,...body];const c=crc(data);data.push(...u16(c));return new Uint8Array(data);}
function fwZip(rows){const chunks=[],central=[];let offset=0;const u16=n=>[n&255,(n>>>8)&255],u32=n=>[n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255];
 const table=new Uint32Array(256);for(let i=0;i<256;i++){let x=i;for(let j=0;j<8;j++)x=x&1?(x>>>1)^0xEDB88320:x>>>1;table[i]=x>>>0;}
 const crc=bytes=>{let x=0xFFFFFFFF;for(const b of bytes)x=table[(x^b)&255]^(x>>>8);return (x^0xFFFFFFFF)>>>0;};
 for(const f of rows){const name=fwEncoder.encode(f.name);const bytes=typeof f.data==='string'?fwEncoder.encode(f.data):f.data;const c=crc(bytes);const local=new Uint8Array([0x50,0x4b,0x03,0x04,...u16(20),...u16(0x800),0,0,0,0,0,0,...u32(c),...u32(bytes.length),...u32(bytes.length),...u16(name.length),0,0,...name]);
 chunks.push(local,bytes);const cent=new Uint8Array([0x50,0x4b,0x01,0x02,...u16(20),...u16(20),...u16(0x800),0,0,0,0,0,0,...u32(c),...u32(bytes.length),...u32(bytes.length),...u16(name.length),0,0,0,0,0,0,0,0,0,0,0,0,...u32(offset),...name]);central.push(cent);offset+=local.length+bytes.length;}
 const centralSize=central.reduce((a,x)=>a+x.length,0);const end=new Uint8Array([0x50,0x4b,0x05,0x06,0,0,0,0,...u16(rows.length),...u16(rows.length),...u32(centralSize),...u32(offset),0,0]);return new Blob([...chunks,...central,end],{type:'application/zip'});}
function fwDownload(data,name,type){const blob=data instanceof Blob?data:new Blob([data],{type});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500)}
function fwSelected(){return fwSchedule(fwWeek).entries.filter(e=>e.enabled)}
function fwExplain(){return `FORGE - Seances pour Garmin (edition V5.1)\n\nCes fichiers sont des entrainements STRUCTURES prevus, pas des activites terminees.\nLa cle API personnelle Garmin ne permet pas ici un envoi automatique vers le calendrier Garmin Connect.\n\nPour transferer sur une fēnix compatible :\n1. Extraire les fichiers FIT depuis ce ZIP sur un ordinateur.\n2. Relier la montre en USB et ouvrir GARMIN/NewFiles (si disponible).\n3. Copier les FIT dans ce dossier, deconnecter proprement puis verifier dans Entrainement > Mes entrainements sur la montre.\n4. Les jours sont inscrits dans les noms et le fichier FORGE-agenda.ics, mais Garmin ne les planifie PAS automatiquement.\n5. Les fiches de musculation FIT contiennent des series / repetitions et repos, avec des noms personnalises. La compatibilite et l'affichage des mouvements Garmin varient selon le firmware.\n6. Il peut etre necessaire de recreer le programme dans Garmin Connect si la montre ne l'accepte pas.\n\nSources : https://developer.garmin.com/fit/cookbook/encoding-workout-files/ ; https://developer.garmin.com/gc-developer-program/enterprise/training-api/\n`;}
function fwExport(action,id){try{const selected=fwSelected();if(action==='fit'){const target=fwSchedule(fwWeek).entries.find(e=>e.id===id);if(!target)return;const data=fwFit(target);window.duoGarminFile(data,fwFileName('FORGE-'+target.date+'-'+target.title)+'.fit',{id:'forge-week-'+fwWeek+'-'+target.id,date:target.date,title:target.title,type:'WeightTraining'});return;}
 if(!selected.length){notify('Sélectionne au moins une séance et un jour.');return}
 if(action==='ics'){fwDownload(fwIcs(selected),`FORGE-agenda-semaine-${fwWeek}.ics`,'text/calendar');notify('Agenda .ics téléchargé (n’envoie pas les séances à Garmin).');return}
 const rows=[];for(const entry of selected){rows.push({name:fwFileName(`FORGE_${entry.date}_${entry.type==='running'?'RUN':'FORCE'}_${entry.title}`)+'.fit',data:fwFit(entry)});}
 rows.push({name:'FORGE-agenda.ics',data:fwIcs(selected)});rows.push({name:'LIRE-AVANT-TRANSFERT.txt',data:fwExplain()});
 fwDownload(fwZip(rows),`FORGE-Garmin-semaine-${fwWeek}-${selected.length}-seances.zip`,'application/zip');notify(`${selected.length} séance(s) FIT préparée(s), avec agenda et instructions.`);
 }catch(err){console.error('FORGE FIT export',err);notify('Export impossible : '+err.message)}}
function fwPage(){const {week,entries}=fwSchedule(fwWeek),count=entries.filter(e=>e.enabled).length;return `<section class="panel fw-hero"><span class="eyebrow">FORGE V5.1 · GARMIN FĒNIX 7X</span><h2>Choisis tes séances et leurs jours</h2><p>Planifie les entraînements de musculation de la semaine. FORGE produit des fichiers <b>.FIT structurés</b> ; Garmin ne permet pas l'envoi automatique par ta clé API personnelle. Sur iPhone, choisis une séance puis partage son FIT ou enregistre-le dans Fichiers.</p><div class="fw-toolbar"><label>Semaine du programme<select id="fw-week">${programWeeks().map(w=>`<option value="${w.n}" ${w.n===fwWeek?'selected':''}>S${w.n} · ${h(w.start)} → ${h(w.end)}</option>`).join('')}</select></label><div class="fw-count"><b>${count} séance${count>1?'s':''}</b><span>sélectionnée${count>1?'s':''}</span></div></div><div class="fw-actions"><button type="button" class="btn-secondary" data-fw-action="all">Tout sélectionner</button><button type="button" class="btn-quiet" data-fw-action="none">Tout décocher</button></div></section>
 <section class="panel fw-list"><h3>Séances disponibles · ${h(week.start)} au ${h(week.end)}</h3><p class="forge-mini">Ajuste les jours ; les dates sont limitées à cette semaine. Aucun entraînement n'est marqué comme effectué.</p><div class="fw-entries">${entries.map(e=>`<article class="fw-entry ${e.enabled?'fw-active':''}"><div class="fw-entry-title"><label class="fw-check"><input type="checkbox" data-fw-toggle="${e.id}" ${e.enabled?'checked':''}><span><b>${e.type==='running'?'Course':'Musculation'} · ${h(e.title)}</b><small>${h(e.subtitle||'')} ${e.optional?'· Facultative':''}</small></span></label><span class="v5-chip">${h(fwClock(e.date))}</span></div><div class="fw-entry-options"><label>Jour de la séance<input type="date" data-fw-date="${e.id}" value="${h(e.date)}" min="${week.start}" max="${week.end}"></label>${e.type==='strength'?`<label>Format<select data-fw-duration="${e.id}">${[30,45,60,90,120].map(d=>`<option value="${d}" ${d===e.duration?'selected':''}>${d} min</option>`).join('')}</select></label>`:`<div class="fw-detail">${e.slot.template?.blocks?.length||0} étapes chronométrées · ${e.duration} min</div>`}<button type="button" class="btn-secondary fw-one" data-fw-one="${e.id}">Télécharger .FIT</button></div></article>`).join('')}</div></section>
 <section class="panel"><div class="panel-header"><h3>Exporter tes séances Garmin</h3>${statusTag('FIT ou archive ZIP','blue')}</div><p>Tu peux préparer un fichier ZIP avec les séances choisies, leur agenda .ics et les instructions de transfert. Les fichiers <b>.FIT</b> contiennent les séries et repos en musculation. Les jours servent au classement : ils ne s'inscrivent pas automatiquement dans le calendrier de la montre.</p><div class="fw-actions"><button type="button" class="btn" data-fw-action="zip" ${count?'':'disabled'}>Télécharger ${count||'les'} séance${count>1?'s':''} (.ZIP)</button><button type="button" class="btn-secondary" data-fw-action="ics" ${count?'':'disabled'}>Agenda (.ICS)</button></div></section>
 <section class="panel"><h3>Comment installer les séances sur ta fēnix 7X ?</h3><ol class="v4-steps"><li>Télécharge le ZIP, puis décompresse-le sur un ordinateur.</li><li>Branche la montre avec son câble USB et ouvre le dossier <code>GARMIN/NewFiles</code> si ce dossier est accessible.</li><li>Copie les fichiers <code>.FIT</code> et déconnecte la montre en sécurité.</li><li>Dans l'activité Musculation, consulte <b>Entraînement → Mes entraînements</b>. Vérifie l'affichage des étapes avant de démarrer.</li></ol><p class="v5-fine">Important : les noms et exercices de musculation personnalisés peuvent ne pas être reconnus de la même manière par tous les firmwares. L'export FIT est validé au format, mais sa lecture sur ton appareil reste à tester.</p></section>`;}
// Onglet dédié, placé dans le compagnon et raccourcis depuis Running et Garmin.
v5Tabs.push(['watch','Montre Garmin','◈']);
const fwOriginalPage=v5Page;
v5Page=function(){if(v5tab!=='watch')return fwOriginalPage();return `<div class="v5-page"><div class="page-heading"><div><span class="eyebrow">FORGE V5.1 · COMPAGNON</span><h1>Mes séances sur Garmin</h1><p>Choisir les jours, la durée et les séances à exporter.</p></div></div><div class="v5-tabs" aria-label="Parcours du compagnon">${v5Tabs.map(([id,title,icon])=>`<button type="button" data-v5-tab="${id}" class="v5-tab ${v5tab===id?'current':''}" aria-pressed="${v5tab===id}"><span aria-hidden="true">${icon}</span>${h(title)}</button>`).join('')}</div><div class="v5-content">${fwPage()}</div></div>`};
const fwOriginalAugment=augmentPage;
augmentPage=function(){fwOriginalAugment();if(state.page==='companion'&&v5tab==='running'){const area=el.querySelector('.v5-content');area?.insertAdjacentHTML('afterbegin',`<section class="panel fw-banner"><div><b>Exporter vers ta fēnix 7X</b><p>Choisis les séances de running et de musculation, leurs jours et prépare les fichiers Garmin.</p></div><button type="button" class="btn" data-fw-open>Préparer mes exports →</button></section>`)}if(state.page==='coach'&&v4tab==='garmin'){const area=el.querySelector('.page-heading');area?.insertAdjacentHTML('afterend',`<section class="panel fw-banner"><div><b>Mes séances à mettre sur la montre</b><p>Exports FIT par jour, en complément de l'import de tes activités Garmin.</p></div><button type="button" class="btn" data-fw-open>Choisir les séances →</button></section>`)}if(state.page==='agenda'){const area=el.querySelector('.page-heading');area?.insertAdjacentHTML('afterend','<button type="button" class="btn-secondary" data-fw-open>Exporter ma semaine sur Garmin →</button>')}};
document.addEventListener('change',e=>{const t=e.target;if(t?.id==='fw-week'){fwWeek=Number(t.value)||state.week;render();return}let id=t?.dataset?.fwToggle,field='enabled';if(!id){id=t?.dataset?.fwDate;field='date'}if(!id){id=t?.dataset?.fwDuration;field='duration'}if(!id)return;
 const week=DATA.weeks[fwWeek-1];let value=field==='enabled'?t.checked:field==='duration'?Number(t.value):t.value;
 if(field==='date'&&(value<week.start||value>week.end)){notify('Choisis un jour de la semaine affichée.');render();return}
 fwUpdate(fwWeek,id,{[field]:value});render();});
document.addEventListener('click',e=>{const btn=e.target.closest('[data-fw-open],[data-fw-action],[data-fw-one]');if(!btn)return;if(btn.hasAttribute('data-fw-open')){v5CurrentNav('watch');return}if(btn.dataset.fwOne){fwExport('fit',btn.dataset.fwOne);return}const a=btn.dataset.fwAction;
 if(a==='all'||a==='none'){for(const entry of fwBase(fwWeek).entries)fwUpdate(fwWeek,entry.id,{enabled:a==='all'});render();return}
 if(a==='zip'||a==='ics')fwExport(a);
});
const fwPrevMerge=mergeDB;
mergeDB=function(remote){const current=JSON.parse(JSON.stringify(v5.garminExports||{}));fwPrevMerge(remote);const external=remote?.v5?.garminExports||{};const merged={...external};for(const [w,entry] of Object.entries(current)){if(!merged[w]||new Date(entry.updatedAt||0)>=new Date(merged[w].updatedAt||0))merged[w]=entry}v5.garminExports=merged;saveDB()};
window.FORGE_GARMIN_EXPORT={version:'5.1',encodeFit:fwFit,getCandidates:fwSchedule,createIcs:fwIcs,createZip:fwZip};

window.FORGE_V5={version:'5.0',getReadiness:v5TodayState,getRunningPlan:v5RunningPlan,getRunCount:()=>forgeUniqueRuns().length,getCourseCount:()=>v5Lessons.length};



/* FORGE V5.2 HYBRIDE — uniquement présentation et navigation, sans modifier DB ni API */
const hybOverlay=document.getElementById('hybrid-more-overlay');
const hybMoreButton=document.querySelector('.hybrid-mobile-nav [data-hybrid="more"]');
let hybPriorFocus=null;
function hybMore(open){
 if(!hybOverlay)return;
 const yes=!!open;
 if(yes){hybPriorFocus=document.activeElement;hybOverlay.hidden=false;hybOverlay.setAttribute('aria-hidden','false');document.body.classList.add('hybrid-more-lock');hybMoreButton?.setAttribute('aria-expanded','true');hybOverlay.querySelector('[data-hybrid="dismiss"]')?.focus({preventScroll:true});}
 else{hybOverlay.hidden=true;hybOverlay.setAttribute('aria-hidden','true');document.body.classList.remove('hybrid-more-lock');hybMoreButton?.setAttribute('aria-expanded','false');if(hybPriorFocus?.isConnected)hybPriorFocus.focus({preventScroll:true});hybPriorFocus=null;}
}
function hybOpen(mode){
 if(mode==='more'){hybMore(hybOverlay.hidden);return}
 if(mode==='dismiss'){hybMore(false);return}
 hybMore(false);
 const tabs={running:'running',strength:'force',today:'today',academy:'guide',recovery:'recovery',mobility:'mobility',nutrition:'nutrition',race:'race',reports:'reports',watch:'watch'};
 if(tabs[mode]){v5tab=tabs[mode];setPage('companion');return}
 const pages={home:'dashboard',tracking:'journal',programme:'programme',agenda:'agenda',coach:'coach',advice:'conseils',settings:'reglages'};
 if(pages[mode])setPage(pages[mode]);
}
function hybActive(){
 const current=state.page==='dashboard'?'home':state.page==='journal'?'tracking':state.page==='companion'&&v5tab==='running'?'running':state.page==='companion'&&v5tab==='force'?'strength':'more';
 document.querySelectorAll('.hybrid-mobile-nav .hybrid-mobile-link').forEach(btn=>{let on=state.page==='programme'?btn.dataset.nav==='programme':btn.dataset.hybrid===current;btn.classList.toggle('active',on);if(on)btn.setAttribute('aria-current','page');else btn.removeAttribute('aria-current')});
 document.querySelectorAll('.desktop-nav [data-hybrid]').forEach(btn=>{const on=(btn.dataset.hybrid==='running'&&state.page==='companion'&&v5tab==='running')||(btn.dataset.hybrid==='strength'&&state.page==='companion'&&v5tab==='force')||(btn.dataset.hybrid==='academy'&&state.page==='companion'&&v5tab==='guide')||(btn.dataset.hybrid==='watch'&&state.page==='companion'&&v5tab==='watch');btn.classList.toggle('active',on)});
 const companionLink=document.querySelector('.desktop-nav [data-nav="companion"]');if(companionLink&&state.page==='companion')companionLink.classList.toggle('active',!['running','force','guide','watch'].includes(v5tab));
 if(state.page==='companion')el.dataset.hybridView=v5tab;else delete el.dataset.hybridView;
}
function hybHome(){
 const week=wk(),readiness=v5TodayState(),goals=v5GoalSession();
 const number=Number(week.n)||1,done=weekDone(number),planned=week.workouts.filter(x=>!x.optional).length;
 const runCount=readiness.runs7?.length||0,runKm=runCount?Number(readiness.recentKm||0):null;
 const kmLabel=runKm===null?'—':runKm.toLocaleString('fr-FR',{maximumFractionDigits:1});
 const next=goals.proposed?.title||goals.current?.title||'Consulter ton programme';
 const reason=readiness.known?(readiness.caution==='normal'?'Plan modifiable selon tes sensations.':'Prends en compte ta récupération avant de valider ta séance.'):'Renseigne ton état de récupération pour affiner le conseil.';
 return `<section class="hybrid-home" aria-label="Tableau de bord hybride">
  <div class="hybrid-home-header"><div><div class="hybrid-home-eyebrow">FORGE / MUSCULATION</div><h1>Force <span class="hybrid-join">&</span> Endurance</h1><p>Deux disciplines. Une préparation cohérente.</p></div><span class="hybrid-week-chip">Semaine ${String(number).padStart(2,'0')} / ${programLength()}</span></div>
  <div class="hybrid-sport-grid">
    <section class="hybrid-sport-card hybrid-sport-run"><div class="hybrid-sport-top"><span class="hybrid-sport-kicker">RUNNING</span><span class="hybrid-sport-glyph" aria-hidden="true">↗</span></div><strong class="hybrid-sport-value">${kmLabel} <small>${runKm===null?'':'km'}</small></strong><span class="hybrid-sport-description">${runCount?`${runCount} sortie${runCount>1?'s':''} enregistrée${runCount>1?'s':''}`:'Aucune activité récente recensée'}</span><span class="hybrid-sport-meta">Distance enregistrée · 7 derniers jours</span><div class="hybrid-sport-actions"><button type="button" class="hybrid-sport-action" data-hybrid="running">Voir mon running →</button><span class="hybrid-sport-foot">ENDURANCE</span></div></section>
    <section class="hybrid-sport-card hybrid-sport-strength"><div class="hybrid-sport-top"><span class="hybrid-sport-kicker">MUSCULATION</span><span class="hybrid-sport-glyph" aria-hidden="true">▦</span></div><strong class="hybrid-sport-value">${done} <small>/ ${planned}</small></strong><span class="hybrid-sport-description">${planned?'Séances principales validées':'Semaine de récupération'}</span><span class="hybrid-sport-meta">Cycle de force · S${number} · +1 optionnelle</span><div class="hybrid-sport-actions"><button type="button" class="hybrid-sport-action" data-hybrid="strength">Voir ma musculation →</button><span class="hybrid-sport-foot">FORCE</span></div></section>
  </div>
  <section class="hybrid-next"><div class="hybrid-next-copy"><span class="hybrid-next-label">TON COACH AUJOURD’HUI</span><strong>${h(next)}</strong><p>${h(reason)}</p></div><button type="button" data-hybrid="today">Ouvrir le guide →</button></section>
  <div class="hybrid-quick" aria-label="Accès rapides"><button type="button" class="hybrid-quicklink" data-hybrid="programme">▤ Programme</button><button type="button" class="hybrid-quicklink" data-hybrid="academy">▣ Académie</button><button type="button" class="hybrid-quicklink" data-hybrid="watch">◉ Montre Garmin</button></div>
 </section>`;
}
const hybOldAugment=augmentPage;
augmentPage=function(){hybOldAugment();if(state.page==='dashboard'&&!el.querySelector('.hybrid-home'))el.insertAdjacentHTML('afterbegin',hybHome());hybActive();};
document.addEventListener('click',event=>{const trigger=event.target.closest('[data-hybrid]');if(!trigger)return;event.preventDefault();hybOpen(trigger.dataset.hybrid)});
hybOverlay?.addEventListener('click',e=>{if(e.target===hybOverlay)hybMore(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!hybOverlay?.hidden)hybMore(false);if(e.key==='Tab'&&!hybOverlay?.hidden){const all=[...hybOverlay.querySelectorAll('button:not([disabled])')];if(!all.length)return;const first=all[0],last=all.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
window.addEventListener('resize',()=>{if(window.innerWidth>800&&!hybOverlay.hidden)hybMore(false)},{passive:true});

document.getElementById('todayLabel').textContent=today.toLocaleDateString('fr-FR',{day:'numeric',month:'long',year:'numeric'});
render();
/* FORGE FLEX V5.3 : adaptable workouts and compound personal records.
  Only adjustments to planned sets and display; existing training logs and 16-week cycle remain untouched. */
function flexPref(){return FLEX.modes[keyFor(state.week,state.session)]?.mode||'normal'}
function flexCondition(){
 const r=getReadiness(),v=v5TodayState(),wkNum=wk().n;
 const hasInput=Object.values(r).some(x=>x!==''&&x!==null&&x!==undefined)||Object.keys(v.c||{}).length>0;
 const fatigue=Number(v.fat)||0,recovery=Number(r.recovery)||0,sleep=Number(v.sleep)||0;
 if([1,2,8,12,16,17,21,24].includes(wkNum)||wkNum>24)return {ok:false,reason:'Semaine de reprise, récupération, allègement ou tests : conserve le volume prévu.'};
 if(v.caution==='stop'||v.caution==='adapt'||v.long.length)return {ok:false,reason:'Fatigue, douleur ou course longue récente : évite le mode challenge.'};
 if((fatigue>=6)||(recovery>0&&recovery<6)||(sleep>0&&sleep<6))return {ok:false,reason:'Récupération insuffisante ou incertaine : conserve une difficulté modérée.'};
 if(!hasInput)return {ok:false,reason:'Renseigne d’abord la fatigue et la récupération dans la section Coach pour activer le mode challenge.'};
 return {ok:true,reason:'Signaux renseignés compatibles avec une option de volume modérément supérieur ; vérifie l’échauffement.'};
}
function duoLight(){
 const x=Bilan.latest();
 if(!(x?.score>=6)||FLEX.modes[keyFor(state.week,state.session)]?.updatedAt>=x.at)return false;
 const date=new Date().toLocaleDateString('sv-SE');
 const week=programWeeks().find(w=>w.start<=date&&date<=w.end);
 if(!week||week.n!==state.week)return false;
 const tasks=Object.entries(DB.calendar||{}).filter(([day])=>day>=date&&day<=week.end).sort(([a],[b])=>a.localeCompare(b)).flatMap(([,list])=>Array.isArray(list)?list:[]);
 const next=tasks.map(t=>week.workouts.find(s=>s.key===t.type&&!sessionDone(week.n,s.key))).find(Boolean)||week.workouts.find(s=>!s.optional&&!sessionDone(week.n,s.key));
 return next?.key===state.session;
}
function flexEffectiveMode(){if(duoLight())return 'leger';const intended=flexPref();return intended==='challenge'&&!flexCondition().ok?'normal':intended}
function flexPanel(){
 const s=currentWorkout(),ex=exFiltered(s),mode=flexEffectiveMode(),wanted=flexPref(),ready=flexCondition(),sets=ex.reduce((n,e)=>n+e.planned_sets,0),base=ex.reduce((n,e)=>n+e.flexBaseline,0),short=state.duration<=30;
 return `<section class="flex-panel" id="forge-flex-panel"><div class="flex-kicker">FORGE · SÉANCE MODULABLE</div><p>${Bilan.summary()} ${duoLight()?"Volume allégé automatiquement.":""}</p><h3>Adapte l'entraînement à ton temps et à ta forme</h3><p class="flex-muted">Conserve les 16 semaines initiales et prolonge ton cycle jusqu’à 52 semaines. Sélectionne un format et ajuste le nombre de séries ; seules les valeurs prévues changent, jamais tes résultats validés.</p>
 <div class="flex-layout"><div><strong>Temps disponible</strong><div class="flex-set">${DATA.durationOptions.map(d=>`<button type="button" class="flex-chip ${d===state.duration?'active':''}" data-duration="${d}" aria-pressed="${d===state.duration}">${d} min</button>`).join('')}</div></div>
 <div><strong>Niveau de séance</strong><div class="flex-set">${[['leger','Allégé'],['normal','Normal'],['challenge','Challenge +']].map(([k,v])=>`<button type="button" class="flex-chip ${wanted===k?'active':''}" data-flex-mode="${k}" aria-pressed="${wanted===k}">${v}</button>`).join('')}</div></div></div>
 <div class="flex-status"><span><b>${ex.length} exercices • ${sets} séries</b> prévues${sets!==base?' · '+(sets>base?'+':'')+(sets-base)+' série(s) par rapport au format normal':''}</span>
 <span>${mode==='leger'?'Allégé : moins de séries et au moins 3 répétitions en réserve.':mode==='challenge'?'Challenge : au maximum 1 série supplémentaire sur certains mouvements prioritaires, RIR ≥2.':'Normal : programmation habituelle, charge adaptée à la technique.'}</span>
 ${wanted==='challenge'&&!ready.ok?`<span class="flex-warning">Challenge demandé mais non activé : ${h(ready.reason)}</span>`:''}
 ${short?'<span class="flex-warning">Format express : prévois malgré tout l’échauffement, surtout avant un mouvement lourd ; la durée réelle peut dépasser l’indication.</span>':''}
 <span class="flex-muted">Les séances très chargées, les semaines allégées et les sorties longues ne déclenchent jamais automatiquement une difficulté supérieure.</span></div>
 <div class="flex-actions"><button type="button" class="btn-secondary" data-flex-print="1">Imprimer la séance adaptée / PDF</button><button type="button" class="btn-secondary" data-nav="coach">Voir mes charges proposées</button></div></section>`;
}
const flexOriginalProgramme=renderProgramme;
renderProgramme=function(){return flexOriginalProgramme().replace('<div class="session-detail">','<button type="button" class="btn-secondary" data-plate-tool>Charger ma barre</button>'+(exFiltered(currentWorkout()).some(e=>e.id==='squat')?'<button class="btn-secondary" data-field-legs>Adapter ma semaine de force</button>':'')+flexPanel()+'<div class="session-detail">')};

/* FORGE V5.4 — Durée configurable 16 / 20 / 24 semaines. */
function cycleGoals(){return DuoInsights.past(DB.program.history)+'<form class="cycle-config" id="forge-goals-form"><h3>🎯 Mes objectifs de force</h3><p>Les cibles modifient les repères de progression, pas les charges réalisées ni les tests passés.</p><div class="cycle-fields">'+DATA.targets.map(t=>'<label>'+h(t.title)+' · '+(t.key==='pullups'?'rép.':'kg')+'<input name="'+h(t.key)+'" type="number" min="1" max="'+(t.key==='pullups'?100:500)+'" step="'+(t.key==='pullups'?1:0.5)+'" required value="'+t.target+'"></label>').join('')+'</div><button type="submit">Enregistrer mes objectifs</button></form>'}
document.addEventListener("submit",function onForgeGoal(e){if(e.target.id!=='forge-goals-form')return;e.preventDefault();const g=window.DuoCycle.goals(Object.fromEntries(new FormData(e.target)),defaultGoals);if(Object.keys(g).length!==defaultGoals.length)return;DB.program={...DB.program,history:DuoInsights.history(DB.program,{weeks:programLength(),label:DATA.targets.map(t=>t.title+' '+t.target+(t.key==='pullups'?' rép.':' kg')).join(' · '),goals:{...(DB.program.goals||{})}}),goals:g,updatedAt:new Date().toISOString()};applyGoals();saveDB();render();notify('Objectifs actualisés. Les résultats restent conservés.')});
function programControl(compact=false){
 const n=programLength(),end=programWeeks().at(-1).end;
 return `<section class="program-extend" id="forge-program-duration" aria-label="Durée de mon programme">
  <div class="program-extend-header"><div><div class="flex-kicker">FORGE · CONFIGURATION DU CYCLE</div><h3>Durée de mon programme</h3><p>Les semaines 1 à 16 restent identiques. Les semaines 17 à 24 ajoutent un cycle progressif. Au-delà, blocs de consolidation et décharge, sans test maximal automatique. Masquer une période ne supprime jamais tes données.</p></div><span class="program-extend-count">${n}<small>semaines</small></span></div>
  <div class="program-length-options" role="group" aria-label="Choisir le nombre de semaines">${window.DuoCycle.forgeLengths.map(v=>`<button type="button" data-program-weeks="${v}" class="program-length-btn ${n===v?'active':''}" aria-pressed="${n===v}">${v} sem.</button>`).join('')}</div>
  <div class="program-track" aria-label="Cycle original et extension"><span class="program-track-initial" style="flex:16">16 semaines originales</span>${n>16?`<span class="program-track-extra" style="flex:${n-16}">+${n-16} sem.</span>`:''}</div>
  <p class="program-extend-foot">Fin prévue : <strong>${fullDate(end)}</strong>. ${n>16?'S17 transition · S18–20 construction · S21 décharge · S22–23 force · S24 bilan ; S25 et suivantes : consolidation et décharges.':'Cycle initial, sans modification des résultats historiques.'}</p>
  ${compact?'':'<div class="program-stage-list"><span>S17 · Relance</span><span>S18–20 · Consolidation</span><span>S21 · Décharge</span><span>S22–23 · Force</span><span>S24 · Tests facultatifs</span></div>'}
 </section>`;
}
const previousProgrammeLength=renderProgramme;
renderProgramme=function(){const view=previousProgrammeLength();return view.replace('<div class="panel"><div class="panel-header"><h3>Parcours de progression','<details class="simple-settings"><summary>🎯 Objectifs et durée du cycle</summary>'+programControl()+cycleGoals()+'</details>'+'<div class="panel"><div class="panel-header"><h3>Parcours de progression');};
const previousSettingsLength=renderReglages;
renderReglages=function(){const view=previousSettingsLength();return view.replace('<div class="grid-2 large-stack">',programControl(true)+cycleGoals()+'<div class="grid-2 large-stack">');};
const prevMergeProgram=mergeDB;
mergeDB=function(remote){prevMergeProgram(remote);if(remote?.program){const own=DB.program||{weeks:24},incoming=remote.program; if(new Date(incoming.updatedAt||0)>new Date(own.updatedAt||0)){DB.program={...own,...incoming,weeks:window.DuoCycle.length(incoming.weeks,window.DuoCycle.forgeLengths,24),updatedAt:incoming.updatedAt};applyGoals();state.week=Math.min(state.week,programLength());v4Week=Math.min(v4Week,programLength());v5RunWeek=Math.min(v5RunWeek,programLength());fwWeek=Math.min(fwWeek,programLength());saveUI();saveDB();}}};
document.addEventListener('click',event=>{const button=event.target.closest('[data-program-weeks]');if(!button)return;event.preventDefault();const chosen=Number(button.dataset.programWeeks);if(!window.DuoCycle.forgeLengths.includes(chosen))return;
 if(programLength()===chosen)return;
 saveDraft();DB.program={...DB.program,history:DuoInsights.history(DB.program,{weeks:programLength(),label:DATA.targets.map(t=>t.title+' '+t.target+(t.key==='pullups'?' rép.':' kg')).join(' · ')}),weeks:chosen,updatedAt:new Date().toISOString()};
 if(state.week>chosen)state.week=chosen;
 v4Week=Math.min(v4Week,chosen);v5RunWeek=Math.min(v5RunWeek,chosen);fwWeek=Math.min(fwWeek,chosen);
 saveDB();saveUI();render();notify('Programme réglé sur '+chosen+' semaines. Tes séances restent conservées.');
});

const flexCompounds=[
 ['military','Développé militaire (barre)','kg'],['rowbar','Rowing barre','kg'],
 ['weightedpull','Tractions lestées','lest'],['weighteddips','Dips lestés','lest'],
 ['incline','Développé incliné (barre)','kg'],['frontsquat','Front squat','kg'],
 ['rdl','Soulevé de terre roumain','kg'],['hipthrust','Hip thrust','kg'],
 ['closebench','Développé couché prise serrée','kg'],['split','Fente bulgare (charge totale)','kg'],
 ['custom','Autre polyarticulaire','kg']
];
function flexMetrics(){const list=Object.values(FLEX.records||{}).filter(x=>x&&Number.isFinite(Number(x.load))&&Number(x.load)>=0&&Number(x.reps)>=1&&Number(x.reps)<=10&&/^\d{4}-\d{2}-\d{2}$/.test(String(x.date||'')));
 return list.map(x=>({ ...x,weighted:['weightedpull','weighteddips'].includes(x.metric),isMax:x.method==='max'&&x.reps===1,
 score:Number(x.reps)===1?Number(x.load):Number(x.load)*(1+Number(x.reps)/30)}));
}
function flexBest(group){const items=flexMetrics().filter(x=>x.metric===group).sort((a,b)=>b.score-a.score);
 if(!items.length)return null;const tested=items.filter(x=>x.isMax).sort((a,b)=>b.load-a.load)[0];return {best:items[0],tested,items:items.sort((a,b)=>a.date.localeCompare(b.date))};}
function flexSummaryCards(){const custom=[...new Map(flexMetrics().filter(x=>x.metric.startsWith('custom:')).map(x=>[x.metric,x.label])).entries()];
 const picks=[...flexCompounds.filter(x=>x[0]!=='custom'),...custom].map(([id,label])=>({id,label,res:flexBest(id)})).filter(x=>x.res);
 if(!picks.length)return '<p class="flex-muted">Aucun record supplémentaire encore enregistré. Choisis un polyarticulaire et note une série réellement réalisée.</p>';
 return '<div class="flex-record-results">'+picks.map(({id,label,res})=>{const weighted=res.best.weighted,unit=weighted?'kg de lest':'kg';const tested=res.tested;
 const best=res.best,estimate=weighted?'':best.reps>1?' · 1RM estimé '+(Math.round(best.load*(1+best.reps/30)*10)/10).toLocaleString('fr-FR')+' kg':' · charge sur 1 rép.';
 const goal=Number(FLEX.goals?.[id]?.value)||0,progress=goal>0&&tested?Math.round(tested.load/goal*100):null;
 return `<article class="flex-pr"><div class="flex-pr-line"><div><b>${h(label)}</b><small>Meilleure série : ${h(best.load)} ${unit} × ${best.reps} rép.${weighted?' (lest seul)':estimate}</small><small>${tested?'Maximum confirmé : '+tested.load+' '+unit:'Aucun maximum réellement testé'}${goal?' · Objectif '+goal+' '+unit:''}</small>${progress!=null?`<small>${progress}% de l’objectif mesuré</small>`:''}</div><span style="font-size:11px;color:#9bd7c3">${h(best.date)}</span></div></article>`;
 }).join('')+'</div>';
}
function flexRecordsSection(full=true){const rows=Object.values(FLEX.records||{}).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))).slice(0,10);
 if(!full)return `<section class="panel" id="flex-record-summary"><div class="panel-header"><h3>Records polyarticulaires complémentaires</h3><button class="btn-secondary" type="button" data-flex-open-records="1">Enregistrer un maximum</button></div>${flexSummaryCards()}</section>`;
 return `<section class="panel" id="flex-record-section"><div class="panel-header"><div><span class="eyebrow">SUIVI DE FORCE</span><h3>Mes autres records polyarticulaires</h3></div></div>
 <p>Note des séries réellement réalisées. Une série de 2 à 10 répétitions peut fournir une estimation indicative de 1RM ; seul un vrai test maximal à 1 répétition est marqué « maximum confirmé ». Pour les tractions et dips lestés, le poids indiqué correspond uniquement au lest ajouté.</p>
 <div class="flex-records"><div class="flex-record-card"><h3>Ajouter un résultat ou un objectif</h3><form id="flex-record-form">
 <label>Exercice<select name="metric">${flexCompounds.map(x=>`<option value="${x[0]}">${h(x[1])}</option>`).join('')}</select></label>
 <label>Si « Autre » : nom du mouvement<input name="customName" maxlength="65" placeholder="Ex. rowing unilatéral haltère"/></label>
 <div style="display:grid;grid-template-columns:1fr 1fr;gap:9px"><label>Charge / lest ajouté (kg)<input name="load" type="number" min="0" max="500" step="0.5" required/></label><label>Répétitions<input name="reps" type="number" min="1" max="10" step="1" value="5" required/></label></div>
 <label>Nature du résultat<select name="method"><option value="serie">Série réalisée (1 à 10 rép.)</option><option value="max">Maximum réellement testé (1 répétition)</option></select></label>
 <label>Date<input type="date" name="date" value="${v4Today()}" required/></label>
 <label>Objectif personnel facultatif (kg ou lest)<input name="goal" type="number" min="0" max="500" step="0.5" placeholder="Aucun objectif défini"/></label>
 <label>Notes (amplitude, technique, RIR)<input name="notes" maxlength="140" placeholder="Ex. 2 RIR, contrôle complet"/></label>
 <button class="btn" type="submit">Enregistrer le résultat</button></form>
 <p class="flex-muted">L'estimation Epley est indicative ; pas de maximum extrapolé pour les tractions et dips lestés. Aucune mesure n'est créée sans ton enregistrement.</p></div>
 <div class="flex-record-card"><h3>Records et évolution</h3>${flexSummaryCards()}</div></div>
 <h3 style="margin-top:17px">Historique récent</h3>${rows.length?`<div class="flex-record-results">${rows.map(x=>`<div class="flex-pr flex-pr-line"><div><strong>${h(x.label||x.metric)}</strong><small>${h(x.date)} · ${h(x.load)} kg × ${h(x.reps)} rép. · ${x.method==='max'?'Maximum déclaré':'Série validée'}</small></div><button type="button" class="btn-quiet" data-flex-delete="${h(x.id)}">Supprimer</button></div>`).join('')}</div>`:'<p class="flex-muted">Aucun test enregistré pour le moment.</p>'}</section>`;
}
const flexPreviousV4Tests=v4RenderTests;
v4RenderTests=function(){return flexPreviousV4Tests()+flexRecordsSection(true)};
const flexPreviousJournal=renderJournal;
renderJournal=function(){return flexPreviousJournal()+flexRecordsSection(false)};
// Navigation retains all legacy pages, while providing a shortcut from Suivi.
document.addEventListener('click',function(e){
 const b=e.target.closest('[data-flex-mode],[data-flex-delete],[data-flex-print],[data-flex-open-records]');if(!b)return;
 if(b.hasAttribute('data-flex-mode')){const mode=b.dataset.flexMode;if(!['leger','normal','challenge'].includes(mode))return;saveDraft();FLEX.modes[keyFor(state.week,state.session)]={mode,updatedAt:new Date().toISOString()};saveDB();render();notify('Mode de séance mis à jour.');return;}
 if(b.hasAttribute('data-flex-delete')){const id=b.dataset.flexDelete;if(!Object.hasOwn(FLEX.records,id))return;if(confirm('Supprimer ce résultat supplémentaire ?')){delete FLEX.records[id];saveDB();render()}return;}
 if(b.hasAttribute('data-flex-open-records')){v4tab='tests';setPage('coach');return;}
 if(b.hasAttribute('data-flex-print')){flexPrint();return;}
});
document.addEventListener('submit',function(e){if(e.target.id!=='flex-record-form')return;e.preventDefault();const f=new FormData(e.target),metric=String(f.get('metric')||'');if(!flexCompounds.some(x=>x[0]===metric))return;
 const custom=String(f.get('customName')||'').trim();if(metric==='custom'&&(custom.length<3||custom.length>65)){notify('Donne un nom au mouvement personnalisé.');return}
 const idMetric=metric==='custom'?'custom:'+custom.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g,'-').slice(0,65):metric;
 const label=metric==='custom'?custom:flexCompounds.find(x=>x[0]===metric)[1];const load=Number(f.get('load')),reps=Number(f.get('reps')),method=String(f.get('method')),date=String(f.get('date')||'');
 if(!Number.isFinite(load)||load<0||load>500||!Number.isInteger(reps)||reps<1||reps>10||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!['serie','max'].includes(method)){notify('Vérifie la charge, les répétitions et la date.');return}
 if(method==='max'&&reps!==1){notify('Un maximum testé correspond à une seule répétition.');return}
 if(metric!=='custom'&&!['weightedpull','weighteddips'].includes(metric)&&load<=0){notify('Indique une charge positive pour ce mouvement.');return}
 const goalRaw=String(f.get('goal')||'').trim(),goal=goalRaw===''?null:Number(goalRaw);
 if(goalRaw!==''&&(!Number.isFinite(goal)||goal<=0||goal>500)){notify('Objectif invalide : indique une charge entre 0,5 et 500 kg.');return}
 const id='flex-'+Date.now()+'-'+Math.random().toString(36).slice(2,7);FLEX.records[id]={id,metric:idMetric,label,load,reps,method,date,notes:String(f.get('notes')||'').slice(0,140),updatedAt:new Date().toISOString()};
 if(goal!=null)FLEX.goals[idMetric]={value:goal,updatedAt:new Date().toISOString()};saveDB();render();notify('Résultat polyarticulaire enregistré.');
});
function flexPrint(){const s=currentWorkout(),list=exFiltered(s),mode=flexEffectiveMode(),w=wk();let old=document.getElementById('forge-flex-print-root');if(old)old.remove();
 const printable=`<div><h1>FORGE · Séance ${h(s.key)} — ${h(s.title)}</h1><p>Semaine ${w.n} · ${state.duration} minutes indicatives · Niveau ${h(mode)} · ${list.length} mouvements</p><p><b>Échauffement :</b> ${h(s.warmup)}</p><table><thead><tr><th>Exercice</th><th>Séries × répétitions</th><th>Repos</th><th>RIR</th><th>Conseil</th></tr></thead><tbody>${list.map(ex=>`<tr><td>${h(state.venue==='domicile'&&w.mode==='salle'?ex.home:ex.name)}</td><td>${ex.planned_sets} × ${h(ex.planned_reps)}</td><td>${h(ex.rest)}</td><td>${h(ex.planned_rir)}</td><td>${h(ex.cue)}</td></tr>`).join('')}</tbody></table><p>Retour au calme : 5 à 8 minutes selon l'état du jour. Reste maître des charges. Aucune série n'est obligatoire en cas de douleur.</p></div>`;
 const div=document.createElement('div');div.id='forge-flex-print-root';div.innerHTML=printable;div.style.display='none';document.body.appendChild(div);window.print();setTimeout(()=>div.remove(),2000);
}
const flexPreviousMerge=mergeDB;
mergeDB=function(remote){flexPreviousMerge(remote);if(!remote?.flex)return;
 for(const kind of ['records','modes','goals'])for(const [id,item] of Object.entries(remote.flex[kind]||{})){
  if(!FLEX[kind][id]||new Date(item?.updatedAt||0)>new Date(FLEX[kind][id]?.updatedAt||0))FLEX[kind][id]=item;
 }saveDB();
};
/* FORGE · Pré-course du 18 au 20 novembre 2026 — séance au choix, sans déplacer les 24 semaines */
const PRETRAIL={
 '2026-11-18':{day:'Mercredi 18 novembre',offset:'J−3',defaults:'gym45',options:[{id:'combo',label:'Course + salle · 45–55 min',duration:'45–55 min au total',kind:'COMBINÉ · COURSE + SALLE',instructions:['Course : 15–20 min de footing plat, très facile (effort 2–3/10), sans côte ni accélération','Transition : 3–5 min de marche tranquille et hydratation habituelle','Salle : 5 min de mobilité douce des épaules et du dos','Salle : 12–18 min de haut du corps léger, exercices déjà maîtrisés : tirage horizontal 2 × 10, développé guidé 2 × 8, face pull 1–2 × 12 ; rester à au moins 5 répétitions de l’échec','Fin : 5 min de retour au calme, sans étirements forcés'],warning:'Une seule séance combinée, pas deux entraînements complets. Aucun travail des jambes, charges lourdes ou série à l’échec. En cas de fatigue, remplace par repos.'},{id:'gym60',label:'Salle récupération active · 55–60 min',duration:'55–60 min',kind:'SALLE · LÉGER',instructions:['10 min de marche très lente sur tapis plat, sans essoufflement','8 min de mobilité douce des épaules, du haut du dos et des chevilles','20 min maximum de haut du corps très léger : 2 tours, tirage horizontal × 10, développé guidé × 8 et face pull × 12 ; 60–90 s de repos ; garde au moins 5 répétitions en réserve','12 min de marche de récupération ou de mobilité très douce','8–10 min de retour au calme et respiration sans effort'],warning:'60 minutes sur place, pas 60 minutes de musculation. Stop si fatigue ou douleur. Aucune charge lourde, aucun exercice nouveau, ni jambes chargées.'},{id:'gym45',label:'Salle activation · 40–45 min',duration:'40–45 min',kind:'SALLE · LÉGER',instructions:['8 min de marche facile sur plat','7 min de mobilité douce, sans étirements profonds','15 min de haut du corps léger : 2 séries simples de tirage poulie, développé guidé et face pull ; pas de séries à l’échec ; ≥ 5 répétitions en réserve','10 min de marche relâchée et 5 min de respiration'],warning:'Se limiter à des exercices familiers, sans courbatures recherchées. Ne pas essayer de progresser à J−3.'},
  {id:'easy',label:'Footing très facile · 20–30 min',duration:'20–30 min',kind:'RUNNING',instructions:['3 min de marche ou trot très lent','17 à 24 min sur terrain plat à allure de conversation, effort 2–3/10','3 min de retour au calme ; éventuellement 2 × 10 s de relâchement si tu en as l’habitude'],warning:'Pas de fractionné, côte ou accélération maximale.'},
  {id:'upper',label:'Activation haut du corps · 20–25 min',duration:'20–25 min',kind:'SALLE',instructions:['5 min de mobilisation des épaules et du dos','2 tours faciles : 8–10 pompes, 10–12 tirages poulie/TRX, 12 rotations externes à l’élastique, 20 s de gainage','RIR ≥ 5 ; charges légères, sans essoufflement ni courbature recherchée'],warning:'Pas de développé couché lourd, tractions maximales, jambes chargées ou exercice nouveau.'},
  {id:'rest',label:'Récupération · repos ou marche',duration:'0–20 min',kind:'RÉCUPÉRATION',instructions:['Repos ou marche souple 10–20 min','Respiration calme et quelques mouvements habituels de mobilité'],warning:'Si fatigue, douleur ou sommeil insuffisant : préfère cette option.'}
 ]},
 '2026-11-19':{day:'Jeudi 19 novembre',offset:'J−2',defaults:'mobility',options:[{id:'combo',label:'Course + mobilité en salle · 25–35 min',duration:'25–35 min au total',kind:'COMBINÉ · RÉCUPÉRATION',instructions:['Course : 10–15 min de footing très facile sur terrain plat, uniquement si tu cours habituellement à J−2','Transition : marche très lente 2–3 min','Salle : 10–12 min de mobilité douce des épaules, du dos et des chevilles, sans résistance et sans étirements profonds','Fin : 3–5 min de respiration calme ou marche relâchée'],warning:'Jeudi, pas de véritable musculation, même du haut du corps. Si tu ressens une fatigue, supprime le footing et préfère le repos.'},{id:'gym40',label:'Salle récupération · 30–40 min',duration:'30–40 min',kind:'SALLE · RÉCUPÉRATION',instructions:['10 min de marche très facile sur tapis plat','10 min de mobilité douce : épaules, haut du dos, hanches et chevilles, sans forcer','5–8 min d’élastique ou poulie très légère, sans exercice de jambes, uniquement si cela est habituel','5–12 min de retour au calme, respiration ou marche tranquille'],warning:'À J−2, plafonner à 40 min ; privilégier la marche et la mobilité. Si jambes lourdes ou fatigue, repos.'},
  {id:'mobility',label:'Marche + mobilité légère · 15–25 min',duration:'15–25 min',kind:'RÉCUPÉRATION',instructions:['Marche facile 8–12 min','Mobilité douce 5–8 min : chevilles, hanches, épaules et dos','Finir dès que les jambes paraissent plus souples, sans forcer les amplitudes'],warning:'Pas d’étirements intenses ni de travail excentrique.'},
  {id:'easy',label:'Footing d’entretien · 15–20 min',duration:'15–20 min',kind:'RUNNING',instructions:['3 min de trot très lent','12–14 min à allure de conversation sur plat','2–3 min de marche ; finir avec l’impression de n’avoir presque rien fait'],warning:'Choix uniquement si les jambes sont fraîches et si tu as l’habitude de courir à J−2.'},
  {id:'rest',label:'Repos complet',duration:'0 min',kind:'REPOS',instructions:['Aucune séance programmée','Privilégier repos, repas habituels et préparation logistique'],warning:'Ne compense pas une séance manquée.'}
 ]},
 '2026-11-20':{day:'Vendredi 20 novembre',offset:'J−1',defaults:'rest',options:[
  {id:'rest',label:'Repos complet · option recommandée',duration:'0 min',kind:'REPOS',instructions:['Aucune séance d’entraînement','Préparer le matériel, les ravitaillements et le déplacement','Favoriser une journée calme et une nuit suffisante'],warning:'Un jour de repos ne fait pas perdre ta forme.'},
  {id:'wake',label:'Déverrouillage léger · 8–12 min',duration:'8–12 min',kind:'MOBILITÉ',instructions:['5 min de marche très douce','3–7 min de rotations de chevilles, hanches, épaules et mobilité du dos','Terminer sans fatigue ni étirement poussé'],warning:'Pas de musculation, accélérations, sauts ni footing imposé.'}
 ]}
  ,
 '2026-11-21':{day:'Samedi 21 novembre',offset:'JOUR J',defaults:'race',options:[
  {id:'race',label:'75 km · Préparation départ 8 h',duration:'Avant 8 h + épreuve',kind:'JOUR DE COURSE · 75 KM',instructions:['Avant le départ : vérifier ton matériel, tes gels et ta montre, sans courir inutilement','3 à 5 min de marche et mobilité très douce seulement si nécessaire, sans échauffement fatigant','Départ 8 h au Château de Chenonceau : partir prudemment et contrôler les sensations','Pendant la course, suivre ton plan nutrition/hydratation et adapter allure et ravitaillement aux conditions réelles','À l’arrivée : marche très douce si possible, se couvrir et récupérer sans autre séance sportive'],warning:'Le trail est déjà ton effort majeur. Aucun entraînement de musculation ou footing supplémentaire le samedi.'},
  {id:'reassess',label:'Douleur ou maladie · réévaluer le départ',duration:'Selon ton état',kind:'SÉCURITÉ / RÉÉVALUATION',instructions:['En cas de fièvre, maladie aiguë, malaise ou douleur inhabituelle : ne pas partir dans la précipitation','Privilégier le repos, demander un avis médical si nécessaire et prévenir l’organisation si tu renonces','Ne pas compenser par une séance de sport ou un échauffement plus long'],warning:'Un formulaire de suivi ne remplace pas une évaluation médicale. La priorité est ta sécurité.'}
 ]}

};
if(!v5.preTrail||typeof v5.preTrail!=='object')v5.preTrail={};
function preTrailDayKey(){const now=new Date();return now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0')}
function preTrailEnabled(){const local=preTrailDayKey();return local>='2026-11-18'&&local<='2026-11-21'}
function preTrailArchived(){return preTrailDayKey()>='2026-11-22'}
function preTrailChoice(d){const day=PRETRAIL[d],saved=v5.preTrail[d];if(saved?.readiness==='tired'||saved?.readiness==='pain')return day.options.find(x=>x.id==='rest')||day.options.find(x=>x.id==='reassess');return day.options.find(x=>x.id===saved?.choice)||day.options.find(x=>x.id===day.defaults)}
function preTrailCard(){return `<section id="forge-pretrail" class="pretrail-panel"><div class="pretrail-top"><div><span class="eyebrow">AVANT-COMPÉTITION · 18–21 NOVEMBRE</span><h2>Séances modulables avant ton 75 km</h2><p>Tu peux sélectionner « Course + salle » mercredi et « Course + mobilité en salle » jeudi. Il s’agit d’un seul programme court par jour, pas de deux entraînements complets. Vendredi : repos ou mobilité douce. Samedi : départ du 75 km à 8 h. Les 24 semaines restent programmées à partir du 23 novembre.</p></div><span class="pretrail-race">Sam. 21/11 · 8 h</span></div><div class="pretrail-pdfbar"><button type="button" class="pretrail-pdfbutton pretrail-pdfprimary" data-pretrail-pack="selected">↓ PDF · Mes 4 journées sélectionnées</button><button type="button" class="pretrail-pdfbutton" data-pretrail-pack="all">↓ PDF · Toutes les alternatives</button></div><div class="pretrail-grid">${Object.entries(PRETRAIL).map(([date,day])=>{const opt=preTrailChoice(date),entry=v5.preTrail[date]||{};return `<article class="pretrail-day"><div class="pretrail-daytop"><b>${day.day}</b><span>${day.offset}</span></div><label class="pretrail-label" for="pretrail-ready-${date}">Ton état du jour</label><select id="pretrail-ready-${date}" data-pretrail-ready="${date}"><option value="fresh" ${(!entry.readiness||entry.readiness==='fresh')?'selected':''}>En forme, sans douleur</option><option value="tired" ${entry.readiness==='tired'?'selected':''}>Fatigué ou sommeil insuffisant</option><option value="pain" ${entry.readiness==='pain'?'selected':''}>Douleur ou gêne inhabituelle</option></select>${(entry.readiness==='tired'||entry.readiness==='pain')?'<p class="pretrail-alert">Repos ou réévaluation prioritaire : ne pas forcer sur une douleur ou une fatigue marquée.</p>':''}<label class="pretrail-label" for="pretrail-${date}" style="margin-top:12px">Choisis ton option et ta durée</label><select id="pretrail-${date}" data-pretrail-select="${date}" ${(entry.readiness==='tired'||entry.readiness==='pain')?'disabled':''}>${day.options.map(o=>`<option value="${o.id}" ${o.id===opt.id?'selected':''}>${h(o.label)}</option>`).join('')}</select><div class="pretrail-info"><strong>${h(opt.kind)} · ${h(opt.duration)}</strong><ol>${opt.instructions.map(s=>`<li>${h(s)}</li>`).join('')}</ol><p class="pretrail-warning">${h(opt.warning)}</p></div><div class="pretrail-pdfbar pretrail-pdfday"><button type="button" class="pretrail-pdfbutton pretrail-pdfprimary" data-pretrail-pdf="${date}">↓ PDF détaillé de cette option</button><button type="button" class="pretrail-pdfbutton" data-pretrail-pdf-day="${date}">Toutes les options</button></div><label class="pretrail-done"><input type="checkbox" data-pretrail-done="${date}" ${entry.done?'checked':''}> Séance effectuée / journée terminée</label></article>`}).join('')}</div><div class="pretrail-footer"><span>Pas de jambes lourdes, test maximal, fractionné, charge inhabituelle ou séance à l’échec. Aucune option ne garantit l’absence de blessure.</span><a href="https://www.epopeeroyale.fr/75-km/" target="_blank" rel="noopener noreferrer">Infos officielles du 75 km ↗</a></div></section>`}
function preTrailArchiveCard(){const rows=Object.entries(PRETRAIL).map(([date,day])=>{const entry=v5.preTrail[date]||{},opt=preTrailChoice(date);return '<div class="pretrail-archive-row"><div><b>'+h(day.day)+'</b><p>'+h(opt?.label||'Repos')+' · '+(entry.done?'Validée':'Non validée')+'</p></div><button type="button" class="pretrail-pdfbutton" data-pretrail-pdf="'+date+'">↓ PDF détaillé</button></div>'}).join('');return '<section id="forge-pretrail-archive" class="pretrail-archive"><span class="eyebrow">ARCHIVES · 18–21 NOVEMBRE 2026</span><h2>Mes séances avant l’Épopée Royale</h2><p>Séances archivées automatiquement le 22 novembre, conservées avec tes choix et tes validations. Elles ne sont plus affichées sur la page d’accueil.</p><div class="pretrail-pdfbar"><button type="button" class="pretrail-pdfbutton pretrail-pdfprimary" data-pretrail-pack="selected">↓ PDF de mes 4 journées</button><button type="button" class="pretrail-pdfbutton" data-pretrail-pack="all">↓ Toutes les options</button></div>'+rows+'</section>'}
const preTrailOldAugment=augmentPage;
augmentPage=function(){preTrailOldAugment();
 if(preTrailEnabled()){
  if(state.page==='dashboard'){const home=el.querySelector('.hybrid-home'),target=home||el.firstElementChild;if(target)target.insertAdjacentHTML('afterend',preTrailCard());}
  else if(state.page==='companion'&&v5tab==='today'){const target=el.querySelector('.page-heading')||el.firstElementChild;if(target)target.insertAdjacentHTML('afterend',preTrailCard());}
 }else if(preTrailArchived()&&state.page==='journal'){
  const target=el.querySelector('.page-heading')||el.firstElementChild;if(target)target.insertAdjacentHTML('afterend',preTrailArchiveCard());
 }
};
document.addEventListener('change',event=>{const sel=event.target.closest('[data-pretrail-select]');if(sel){const date=sel.dataset.pretrailSelect,day=PRETRAIL[date];if(!day||!day.options.some(x=>x.id===sel.value))return;v5.preTrail[date]={...(v5.preTrail[date]||{}),choice:sel.value,done:false,updatedAt:new Date().toISOString()};saveDB();render();notify('Option enregistrée pour '+day.day+'.');return}
const box=event.target.closest('[data-pretrail-done]');if(box){const date=box.dataset.pretrailDone,day=PRETRAIL[date];if(!day)return;v5.preTrail[date]={...(v5.preTrail[date]||{}),choice:preTrailChoice(date).id,done:box.checked,updatedAt:new Date().toISOString()};saveDB();notify(box.checked?'Journée enregistrée.':'Validation annulée.')}});
document.addEventListener('change',function(event){const sel=event.target.closest('[data-pretrail-ready]');if(!sel)return;const d=sel.dataset.pretrailReady,day=PRETRAIL[d];if(!day||!['fresh','tired','pain'].includes(sel.value))return;const old=v5.preTrail[d]||{};v5.preTrail[d]={...old,readiness:sel.value,choice:sel.value==='fresh'?(old.choice||day.defaults):'rest',done:false,updatedAt:new Date().toISOString()};saveDB();render();notify(sel.value==='fresh'?'État enregistré. Séance facile uniquement.':'Repos prioritaire : état du jour enregistré.');});
window.FORGE_PRETRAIL_DATA=PRETRAIL;
window.FORGE_PRETRAIL_CHOICE=preTrailChoice;
window.FORGE_PRETRAIL_ARCHIVED=preTrailArchived;
const preTrailOldMerge=mergeDB;
mergeDB=function(remote){preTrailOldMerge(remote);for(const [date,item] of Object.entries(remote?.v5?.preTrail||{})){if(!PRETRAIL[date])continue;const mine=v5.preTrail[date];if(!mine||new Date(item?.updatedAt||0)>new Date(mine?.updatedAt||0))v5.preTrail[date]=item;}saveDB()};
// Only strength views are reachable. Existing records retain their original keys.
recommendation=v4PreviousRec;
v4RenderCharges=forgeOldCharges;
renderJournal=()=>forgeOldJournal()+flexRecordsSection(false);
augmentPage=function(){
  v4PreviousAugment();
  if(['programme','coach','reglages'].includes(state.page)) v4Augment();
  if(state.page==='companion'){
    const tools={guide:['Académie de musculation',v5GuidePage],mobility:['Mobilité',v5MobilityPage],watch:['Séances pour ma montre',fwPage]};
    const [title,display]=tools[v5tab]||tools.guide;
    el.innerHTML=pageHeader('FORGE',title,'')+display();
    document.title='FORGE | '+title;
  }
  hybActive();
  const sessionsButton=document.querySelector('.mobile-nav [data-nav="programme"]');
  if(sessionsButton) sessionsButton.classList.toggle('active',state.page==='programme');
};

const bodyGoals = [
  {id:'pullups',name:'Tractions strictes',target:25,unit:'rép.',rule:'Maximum sur une seule série au poids du corps.'},
  {id:'dips',name:'Dips stricts',target:30,unit:'rép.',rule:'Maximum strict au poids du corps, amplitude identique et épaules sans douleur.'},
  {id:'pushups',name:'Pompes',target:80,unit:'rép.',rule:'Maximum sur une seule série, avec la même amplitude à chaque test.'},
  {id:'burpees',name:'Burpees en 1 minute',target:20,unit:'rép.',rule:'Compte les burpees terminés pendant exactement 60 secondes.'},
  {id:'plank',name:'Gainage ventral',target:240,unit:'s',rule:'Durée tenue. Précise ton ressenti pour suivre ton objectif de gainage.'}
];
function bodyRecords(goal){
  return Object.values(DB.bodyweightTests||{}).filter(r=>!r.deleted&&r.exercise===goal.id&&Number.isInteger(r.value)&&r.value>0).sort((a,b)=>a.date.localeCompare(b.date)||a.updatedAt.localeCompare(b.updatedAt));
}
function bodyValue(goal,value){
  return goal.id==='plank'?Math.floor(value/60)+' min '+String(value%60).padStart(2,'0')+' s':value+' '+goal.unit;
}
function bodyChart(goal,records){
  if(!records.length)return '<p class="muted">Enregistre un premier test pour commencer la courbe.</p>';
  const maximum=Math.max(goal.target,...records.map(r=>r.value)), width=520,height=150;
  const x=i=>records.length===1?width/2:35+i*(width-65)/(records.length-1);
  const y=v=>height-25-v/maximum*(height-45);
  return '<svg viewBox="0 0 520 160" role="img" aria-label="Évolution des tests de '+h(goal.name)+'" style="width:100%;max-height:180px"><line x1="30" x2="500" y1="'+y(goal.target)+'" y2="'+y(goal.target)+'" stroke="#d8a16a" stroke-dasharray="5 4"/><polyline points="'+records.map((r,i)=>x(i)+','+y(r.value)).join(' ')+'" fill="none" stroke="#8ddaba" stroke-width="3"/>'+records.map((r,i)=>'<circle cx="'+x(i)+'" cy="'+y(r.value)+'" r="4" fill="#8ddaba"><title>'+h(r.date)+' · '+bodyValue(goal,r.value)+'</title></circle>').join('')+'</svg><p class="micro">Tests dans l’ordre chronologique · Ligne pointillée = objectif. '+h(records[0].date)+' au '+h(records.at(-1).date)+'.</p>';
}
function editBodyGoals(){return '<form class="cycle-config" id="body-goals-form"><h3>🎯 Objectifs au poids du corps</h3><div class="cycle-fields">'+bodyGoals.map(g=>'<label>'+h(g.name)+' · '+h(g.unit)+'<input type="number" name="'+g.id+'" min="1" max="'+(g.id==='plank'?3600:g.id==='pullups'?100:500)+'" step="1" required value="'+g.target+'"></label>').join('')+'</div><button type="submit">Enregistrer mes objectifs</button></form>'}
document.addEventListener("submit",function saveBodyGoals(e){if(e.target.id!=='body-goals-form')return;e.preventDefault();const f=new FormData(e.target),goals={};for(const g of bodyGoals){const n=Number(f.get(g.id));if(!Number.isInteger(n)||n<1||n>(g.id==='plank'?3600:g.id==='pullups'?100:500))return;goals[g.id]=n}DB.program={...DB.program,goals:{...DB.program.goals,pullups:goals.pullups},bodyGoals:goals,updatedAt:new Date().toISOString()};applyGoals();saveDB();render();notify('Objectifs poids du corps actualisés.')});
function maxsCyclePage(){
 const logs=Object.values(DB.maxsSessions||{}).filter(x=>x&&!x.deleted).sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,8);
 const rest=Number.isInteger(DB.maxsGainageRest)?DB.maxsGainageRest:15;
 const lastPull=bodyRecords(bodyGoals.find(g=>g.id==='pullups')).at(-1)?.value;
 const lastPush=bodyRecords(bodyGoals.find(g=>g.id==='pushups')).at(-1)?.value;
 const lastDips=bodyRecords(bodyGoals.find(g=>g.id==='dips')).at(-1)?.value;
 const working=(v,lo,hi)=>Number.isInteger(v)?Math.max(lo,Math.floor(v*.45))+'–'+Math.max(lo,Math.floor(v*.6))+' reps':'5–8 reps, à ajuster pour garder 2–3 reps en réserve';
 return '<section class="panel" id="forge-maxs-cycle"><div class="flex-kicker">FORGE · CYCLE MAXS</div><h2>Agrès + gainage · progression des maxs</h2><p>2 créneaux par semaine, environ 15–20 min chacun, intégrés aux séances haut du corps A et full body C. Ils remplacent une partie des accessoires : ne les ajoute pas par-dessus une séance déjà proche de 90 min. Priorité aux exercices lourds au début de la séance, après échauffement.</p><div class="grid-2"><article class="panel"><h3>A · Force</h3><ul><li>Tractions strictes lestées si technique solide : 3 × 3–5</li><li>Dips stricts (lest si maîtrisés) : 3 × 4–6</li><li>Pompes strictes : 2 × 12–20</li></ul><p>Alterne tractions et dips sur 3 tours, avec 2 min de repos après chaque tour ; termine par 2 séries de pompes. Garde 2–3 répétitions en réserve.</p></article><article class="panel"><h3>B · Répétitions propres</h3><ul><li>Tractions au poids du corps : 3 séries de '+working(lastPull,5,8)+'</li><li>Pompes : 3 séries de '+working(lastPush,8,15)+'</li><li>Dips : 2 × 5–10</li><li>Corde : 5 × 5 brassées, facultatif si disponible</li></ul><p>Repos 60–90 s. Arrête chaque série avant la dégradation de l’amplitude.</p></article></div><div class="panel"><h3>Gainage Swissball · 1 créneau par semaine</h3><p>5 tours : ventral 1 min · costal 30 s de chaque côté · dorsal sur les mains 30 s. Récupération actuelle : '+rest+' s entre positions.</p><form data-maxs-rest><label>Récupération entre positions<select name="rest"><option value="15" '+(rest===15?'selected':'')+'>15 s</option><option value="10" '+(rest===10?'selected':'')+'>10 s</option><option value="5" '+(rest===5?'selected':'')+'>5 s</option><option value="0" '+(rest===0?'selected':'')+'>0 s</option></select></label><button class="btn" type="submit">Enregistrer la récupération</button></form><p>Après une séance validée, réduis de 5 s la récupération. À 0 s, ajoute 5 s de maintien aux quatre positions, d’abord au premier tour, puis aux tours suivants si tu valides.</p></div><div class="panel"><h3>Progression & validation</h3><p>Quand toutes les séries atteignent le haut de la fourchette avec au moins 2 reps en réserve et une technique identique, ajoute 1 rep par série ou 500 g de lest (tractions/dips) la séance suivante. Sinon, conserve la charge ou réduis-la. Toutes les 4 semaines : moitié moins de séries, aucun test maximal. Re-teste les maxs toutes les 4–6 semaines, frais et avec la même technique.</p><p>Dernières références enregistrées : tractions '+(lastPull||'—')+' · pompes '+(lastPush||'—')+' · dips '+(lastDips||'—')+'. Elles servent à ajuster les séries, pas à forcer un pourcentage si la forme du jour est mauvaise.</p><form data-maxs-session><label>Date<input name="date" type="date" required max="'+v4Today()+'" value="'+v4Today()+'"></label><label>Créneau<select name="session"><option value="A">A · Force</option><option value="B">B · Répétitions propres</option><option value="G">G · Swissball</option></select></label><label>Résultat<select name="result"><option value="validated">Validé · toutes les séries propres</option><option value="partial">Partiel · maintenir la progression</option><option value="reduced">Allégé · récupération prioritaire</option></select></label><label>Notes<input name="notes" maxlength="240" placeholder="Charge, reps, RIR, sensations…"></label><button class="btn" type="submit">Enregistrer la séance MAXS</button></form><details><summary>Historique MAXS · '+logs.length+' entrée(s)</summary>'+logs.map(x=>'<div class="history-item"><div><strong>'+h(x.date)+' · '+({A:'Force',B:'Répétitions propres',G:'Swissball'}[x.session]||x.session)+'</strong><p>'+({validated:'Validé',partial:'Partiel',reduced:'Allégé'}[x.result]||'')+' · '+h(x.notes||'')+'</p></div></div>').join('')+'</details></div></section>';
}
function bodyweightPage(){for(const g of bodyGoals){const v=g.id==="pullups"?DATA.targets.find(t=>t.key==="pullups")?.target:DB.program?.bodyGoals?.[g.id];if(Number.isInteger(v)&&v>0&&v<=(g.id==="plank"?3600:g.id==="pullups"?100:500))g.target=v;}
 return pageHeader('Mes tests','Maximums au poids du corps','Enregistre tes résultats réels et compare tes tests dans le temps.')+DuoInsights.strength(allLogs(),DB.bodyweightTests)+editBodyGoals()+maxsCyclePage()+
 '<div class="grid-2">'+bodyGoals.map(goal=>{
 const records=bodyRecords(goal),best=records.length?Math.max(...records.map(r=>r.value)):0,last=records.at(-1);
 const reached=records.some(r=>r.value>=goal.target&&(goal.id!=='plank'||r.feeling==='easy'));
 const progress=Math.min(100,Math.round(best/goal.target*100));
 return '<section class="panel"><h2>'+goal.name+'</h2><p>Objectif <strong>'+bodyValue(goal,goal.target)+(goal.id==='plank'?' faciles':'')+'</strong></p><p>'+goal.rule+'</p><p>'+ (reached?'Objectif atteint':best?'Progression mesurée · '+progress+' %':'Premier test à renseigner')+'</p><div class="progress-track"><div class="progress-fill" style="width:'+progress+'%"></div></div><p>Meilleur test · '+(best?bodyValue(goal,best):'—')+'<br>Dernier test · '+(last?bodyValue(goal,last.value)+' le '+h(last.date):'—')+'</p>'+bodyChart(goal,records)+
 '<form data-body-form="'+goal.id+'"><label>Date<input name="date" type="date" required max="'+v4Today()+'" value="'+v4Today()+'"></label><label>'+ (goal.id==='plank'?'Durée totale en secondes (4 min = 240 s)':'Répétitions réalisées')+'<input name="value" type="number" min="1" max="'+(goal.id==='plank'?86400:10000)+'" step="1" required></label>'+
 (goal.id==='plank'?'<label>Ressenti<select name="feeling" required><option value="">Choisir</option><option value="easy">Facile</option><option value="moderate">Modéré</option><option value="hard">Difficile</option></select></label>':'')+
 '<label>Notes sur le test<input name="notes" maxlength="300" placeholder="Technique, sensations…"></label><button class="btn" type="submit">Enregistrer mon test</button></form><details><summary>Historique · '+records.length+' test(s)</summary>'+
 records.slice().reverse().map(r=>'<div class="history-item"><div><strong>'+h(r.date)+' · '+bodyValue(goal,r.value)+'</strong><p>'+({easy:'Facile',moderate:'Modéré',hard:'Difficile'}[r.feeling]||'')+' '+h(r.notes||'')+'</p></div><button type="button" class="btn-quiet" data-body-delete="'+h(r.id)+'">Supprimer</button></div>').join('')+'</details></section>';
 }).join('')+'</div>';
}
document.addEventListener('submit',function maxsSessionSave(event){
 const form=event.target.closest('[data-maxs-session]');if(!form)return;event.preventDefault();
 const values=new FormData(form),date=String(values.get('date')),session=String(values.get('session')),result=String(values.get('result'));
 if(!date||date>v4Today()||!['A','B','G'].includes(session)||!['validated','partial','reduced'].includes(result))return;
 DB.maxsSessions??={};const id=crypto.randomUUID();
 DB.maxsSessions[id]={id,date,session,result,notes:String(values.get('notes')||''),updatedAt:new Date().toISOString()};
 if(session==='G'&&result==='validated'){const current=Number.isInteger(DB.maxsGainageRest)?DB.maxsGainageRest:15;DB.maxsGainageRest=Math.max(0,current-5);}
 saveDB();render();notify('Séance MAXS enregistrée.');
});
document.addEventListener('submit',function maxsRestSave(event){
 const form=event.target.closest('[data-maxs-rest]');if(!form)return;event.preventDefault();
 const rest=Number(new FormData(form).get('rest'));if(![0,5,10,15].includes(rest))return;
 DB.maxsGainageRest=rest;saveDB();render();notify('Récupération Swissball enregistrée.');
});
document.addEventListener('submit',event=>{
 const form=event.target.closest('[data-body-form]');if(!form)return;
 event.preventDefault();const values=new FormData(form),value=Number(values.get('value')),date=String(values.get('date')),exercise=form.dataset.bodyForm;
 if(!bodyGoals.some(g=>g.id===exercise)||!Number.isInteger(value)||value<=0||!date||date>v4Today())return;
 const id=crypto.randomUUID();
 DB.bodyweightTests??={};
 DB.bodyweightTests[id]={id,exercise,value,date,feeling:String(values.get('feeling')||''),notes:String(values.get('notes')||''),updatedAt:new Date().toISOString()};
 saveDB();render();notify('Test enregistré.');
});
document.addEventListener('click',event=>{
 const button=event.target.closest('[data-body-delete]');
 if(!button||!confirm('Supprimer ce test ?'))return;
 const record=DB.bodyweightTests?.[button.dataset.bodyDelete];if(!record)return;
 record.deleted=true;record.updatedAt=new Date().toISOString();saveDB();render();
});
const mergeBeforeBodyweight=mergeDB;
mergeDB=function(remote){
 const own=structuredClone(DB.bodyweightTests||{});
 mergeBeforeBodyweight(remote);
 for(const [id,record] of Object.entries(remote?.bodyweightTests||{})){
  if(!own[id]||record.updatedAt>own[id].updatedAt)own[id]=record;
 }
 DB.bodyweightTests=own;saveDB();
};
const renderBeforeBodyweight=render;
render=function(){
 document.body.dataset.forgePage=state.page;
 renderBeforeBodyweight();
 if(state.page==='bodyweight'){el.innerHTML=bodyweightPage();document.title='FORGE | Maximums au poids du corps';}
 if(state.page==='dashboard'||state.page==='journal')el.insertAdjacentHTML('afterbegin','<section class="panel"><h2>Mes objectifs au poids du corps</h2><p>25 tractions · 80 pompes · 20 burpees en 1 min · 4 min de gainage faciles</p><button class="btn" data-nav="bodyweight">Mes maximums et mon évolution</button></section>');
};
document.querySelector('.desktop-nav [data-nav="journal"]').insertAdjacentHTML('beforebegin','<button class="nav-item" data-nav="bodyweight">Maximums poids du corps</button>');
document.querySelector('.hybrid-menu-grid').insertAdjacentHTML('beforeend','<button data-nav="bodyweight">Maximums poids du corps</button>');

document.addEventListener('click',function weekPDF(e){const a=e.target.closest('a[href*="pdf/semaines/"]');if(!a)return;const m=a.getAttribute('href').match(/S(\d+)-semaine/);if(m&&Number(m[1])>16){e.preventDefault();const w=DATA.weeks[Number(m[1])-1];if(!w)return;const blocks=w.workouts.flatMap(x=>[[x.title,x.warmup],...x.exercises.map(e=>[e.name,e.planned_sets+' séries · '+e.planned_reps,'Repos : '+e.rest,'RIR : '+e.planned_rir,e.cue])]);window.showMobileSheet({brand:'FORGE',title:'Semaine '+w.n+' · '+w.name,meta:w.start+' – '+w.end,blocks})}});
document.addEventListener('click',event=>{
 if(!event.target.closest('[data-mobile-sheet]'))return;
 const workout=currentWorkout(),week=wk();
 const blocks=[['Échauffement',workout.warmup]];
 for(const ex of exFiltered(workout)){
  const technique=state.venue==='domicile'&&wk().mode==='salle'?{action:ex.cue}:v4Cue(ex);
  blocks.push([ex.name,ex.group,ex.planned_sets+' séries · '+ex.planned_reps,'Repos : '+ex.rest,lastSetText(ex),
   'Répétitions en réserve : '+ex.planned_rir,ex.cue,technique?.setup,technique?.action,technique?.mistake,ex.tempo]);
 }
 blocks.push(['Retour au calme','5 à 8 minutes de mobilité douce selon ton ressenti.']);
 showMobileSheet({brand:'FORGE',title:workout.title,meta:'Semaine '+week.n+' · '+state.duration+' min · '+(week.mode==='salle'?(state.venue==='domicile'?'Maison':'Salle'):week.name),blocks});
});


window.duoOpenCloud=()=>{setPage('reglages');document.querySelector('.forge-cloud')?.scrollIntoView({block:'start'})};
window.duoOpenLift=(n,key,duration,venue)=>{
 const week=DATA.weeks.find(w=>w.n===n);
 if(!week?.workouts.some(s=>s.key===key))return;
 state.week=n;state.session=key;if(DATA.durationOptions.includes(duration))state.duration=duration;
 state.venue=venue==='domicile'?'domicile':'salle';saveUI();setPage('programme');
};


function collectMobileRuns(){
 const incoming=safeLoad('sillage-v1',{}).logs||[];let changed=false;
 for(const a of incoming){
  if(a.type!=='course'||!/^Garmin (FIT|TCX|CSV)$/.test(a.source)||!(a.km>0))continue;
  if(Object.values(v4.garminRuns).some(b=>b.ecotrailId===a.id||(b.date===a.date&&Math.abs(b.distanceKm-a.km)<.02&&Math.abs(b.durationMin-a.minutes)<1)))continue;
  const key='mobile-'+a.id;v4.garminRuns[key]={id:key,ecotrailId:a.id,date:a.date,type:'running',name:a.title,distanceKm:a.km,durationMin:a.minutes,origin:'iphone',updatedAt:new Date().toISOString()};changed=true;
 }
 if(changed){saveDB();render()}
}
window.addEventListener('storage',e=>{if(e.key==='sillage-v1')collectMobileRuns()});
window.addEventListener('diary-restored',collectMobileRuns);
collectMobileRuns();
document.addEventListener('click',e=>{if(!e.target.closest('[data-iphone-fit]'))return;
 const item=fwSchedule(state.week).entries.find(a=>a.id==='S'+state.session);if(!item)return;
 try{window.duoGarminFile(fwFit({...item,duration:state.duration}),fwFileName('FORGE-'+item.date+'-'+item.title)+'.fit',{id:'forge-week-'+state.week+'-'+item.id,date:item.date,title:item.title,type:'WeightTraining'})}catch(err){notify(err.message)}
});


function plannedSheet(w,workout,selected=false){
 const home=state.venue==='domicile'&&w.mode==='salle';
 const session=selected?currentWorkout():home?homeWorkout(workout):workout;
 const exercises=selected?exFiltered(session):session.exercises.slice().sort((a,b)=>a.priority-b.priority);
 const blocks=[['Objectif',session.focus,session.optional?'Facultative':'Principale',w.note],['Échauffement',session.warmup]];if(selected&&(circuitFor(session)?.stop||FLEX.modes[keyFor(w.n,session.key)]?.adaptiveCoach?.recoveryOnly))return {brand:'FORGE',title:'S'+w.n+' · Récupération recommandée',meta:w.start+' – '+w.end,blocks:[['Priorité récupération','Un bilan récent a signalé une douleur. Ne réalise pas les exercices qui la déclenchent.','Repos ou mobilité douce uniquement si indolore. Si la douleur persiste ou augmente, demande un avis médical. Douleur thoracique inquiétante, malaise ou essoufflement important : 15 / 112.'],['Programme','La séance originale reste disponible dans le PDF de référence ; elle ne constitue pas une recommandation pour aujourd’hui.']]};
 (function(){const c=selected&&circuitFor(session);if(c)blocks.push([c.stop?'Récupération':c.format+' · '+c.rounds+' tour(s) · '+c.minutes+' min max',c.text]);})();
 for(const ex of exercises){const technique=home?{action:ex.cue}:v4Cue(ex),name=home?(ex.home||ex.name):ex.name;
 const sets=ex.planned_sets+' série(s) × '+ex.planned_reps,rest=ex.rest&&ex.rest!=='—'&&ex.rest!=='-'?'Repos : '+ex.rest:null,rir=ex.planned_rir!==null&&ex.planned_rir!==undefined&&ex.planned_rir!==''&&ex.planned_rir!=='—'?'RIR : '+ex.planned_rir:null;
 const cue=technique?.action||ex.cue,variation=!home&&w.mode==='salle'&&ex.home&&ex.home!==name?'Alternative maison : '+ex.home:null;
 blocks.push([name,sets,rest,rir,selected&&w.mode==='salle'?lastSetText(ex):null,cue,technique?.mistake?'À éviter : '+technique.mistake:null,variation].filter(x=>x!==null&&x!==undefined&&x!==''));}
 if(w.mode!=='recuperation')blocks.push(['Retour au calme','Mobilité douce selon le ressenti.']);
 return {brand:'FORGE',title:'S'+String(w.n).padStart(2,'0')+' · '+workout.key+' · '+session.title,meta:w.start+' – '+w.end+' · '+(selected?state.duration+' min indicatives': 'Programme de référence')+' · '+(home?'Maison':w.mode==='salle'?'Salle':w.name),blocks};
}
function openForgeBundle(scope,n){const pages=(scope==='all'?programWeeks():[DATA.weeks[n-1]]).filter(Boolean).flatMap(w=>w.workouts.map(s=>plannedSheet(w,s,false)));if(!pages.length)return;window.showMobileSheet({brand:'FORGE',title:scope==='all'?'Programme · '+programLength()+' semaines':'Semaine '+n,meta:pages.length+' séances · programme de référence',blocks:[['Contenu','Une fiche par séance, exercices complets, sans adaptation quotidienne.','Pour le format et la forme du jour, utilise l’export de la séance sélectionnée.']],pages});}
renderWeekButtons=function(){return '<div class="simple-week"><button type="button" data-week="'+Math.max(1,state.week-1)+'" '+(state.week===1?'disabled':'')+' aria-label="Semaine précédente">‹</button><select id="simple-week-select" aria-label="Choisir la semaine">'+programWeeks().map(w=>'<option value="'+w.n+'" '+(w.n===state.week?'selected':'')+'>S'+String(w.n).padStart(2,'0')+' · '+h(w.name)+'</option>').join('')+'</select><button type="button" data-week="'+Math.min(programLength(),state.week+1)+'" '+(state.week===programLength()?'disabled':'')+' aria-label="Semaine suivante">›</button></div>'};
document.addEventListener('change',e=>{if(e.target.id!=='simple-week-select')return;const n=Number(e.target.value);if(!programWeeks().some(w=>w.n===n))return;saveDraft();state.week=n;state.session='A';saveUI();render();document.querySelector('#simple-week-select')?.focus()});
document.addEventListener('click',e=>{const a=e.target.closest('#quickPdf,[data-mobile-sheet],a[href*="pdf/FORGE-programme"],a[href*="pdf/semaines/"],a[href*="pdf/seances/"]');if(!a)return;e.preventDefault();e.stopImmediatePropagation();if(a.matches('[data-mobile-sheet]')){window.showMobileSheet(plannedSheet(wk(),currentWorkout(),true));return}if(a.id==='quickPdf'){window.showMobileSheet(plannedSheet(wk(),currentWorkout(),true));return}const href=a.getAttribute('href')||'';const session=href.match(/\/seances\/S(\d+)-([A-Z])-(\d+)min\.pdf/i),week=href.match(/\/semaines\/S(\d+)-/i);if(session){const w=DATA.weeks[Number(session[1])-1],s=w?.workouts.find(x=>x.key===session[2]);if(w&&s)window.showMobileSheet(plannedSheet(w,s,false));return}openForgeBundle(week?'week':'all',week?Number(week[1]):state.week)},true);


window.CarnetForce = {
  rows() {
    return programWeeks().flatMap(w=>fwSchedule(w.n).entries.filter(e=>e.session).map(e=>{
      const scheduled=Object.entries(DB.calendar||{}).find(([date,events])=>date>=w.start&&date<=w.end&&events.some(ev=>ev.type===e.session.key));
      return {id:keyFor(w.n,e.session.key), w:w.n, key:e.session.key, entry:e.id, title:e.title,
        date:scheduled?.[0]||e.date, duration:e.duration, optional:e.optional&&!e.enabled&&!scheduled,
        done:!!DB.sessions[keyFor(w.n,e.session.key)]?.completed,
        legs:e.session.exercises.some(ex=>/squat|deadlift|soulevé de terre/i.test(ex.name)),start:w.start,end:w.end};
    }));
  },
  move(row,date) {
    if(row.date===date||date<row.start||date>row.end)return;
    const events=DB.calendar?.[row.date]||[],moving=events.filter(e=>e.type===row.key);
    if(moving.length){DB.calendar[row.date]=events.filter(e=>e.type!==row.key);DB.calendar[date]=[...(DB.calendar[date]||[]),...moving]}
    fwUpdate(row.w,row.entry,{date});render();
  },
  shorten(row,duration){fwUpdate(row.w,row.entry,{duration});render()},
  open(row){state.week=row.w;state.session=row.key;const supported=DATA.durationOptions||[];if(supported.includes(Number(row.duration)))state.duration=Number(row.duration);saveUI();setPage('programme')},
  selected(){return keyFor(state.week,state.session)},
  exercises(){return currentWorkout().exercises.map(e=>({id:e.id,name:e.name,home:e.home,priority:e.priority})).sort((a,b)=>a.priority-b.priority)}
};

render();
})();
;window.addEventListener("weekly20-change",()=>{document.querySelector("[data-nav=programme].active")?.click()});
