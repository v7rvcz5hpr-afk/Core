(()=>{'use strict';
if(document.getElementById('adaptive-coach-v3'))return;
const RUN=location.pathname.startsWith('/sillage'),SPORT=RUN?'course':'musculation';
const KEY='training-page-adaptive-coach-v3',FKEY='forge-v2-2026',SKEY='sillage-v1';
const read=(key,def={})=>{try{return JSON.parse(localStorage.getItem(key))??def}catch{return def}};
const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}};
const today=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
const fmt=v=>{if(!v)return '';const d=new Date(v);return isNaN(d.getTime())?'':d.toLocaleDateString('fr-FR',{day:'numeric',month:'short'})};
const db=()=>{const d=read(KEY);return {entries:Array.isArray(d.entries)?d.entries:[],revision:Number(d.revision)||0}};
function sessions(){
 const f=read(FKEY),s=read(SKEY);
 const strength=Object.entries(f.sessions||{}).filter(([,v])=>v?.completed).map(([id,v])=>({id,sport:'musculation',title:v.title||v.name||'Séance Forge',date:v.completedAt||v.date||''}));
 const running=Object.entries(s.edits||{}).filter(([,v])=>v?.status==='Réalisée').map(([id,v])=>({id,sport:'course',title:v.title||'Séance Sillage',date:v.completedAt||v.date||''}));
 return [...strength,...running].sort((a,b)=>Date.parse(b.date||0)-Date.parse(a.date||0)).slice(0,18);
}
const recent = (entry, days) => {
 const age = Date.now() - Date.parse(entry.at);
 return age >= 0 && age <= days * 86400000;
};
const reference = a => a.session === 'manual' ? a.sport + '|' + (a.day || a.at.slice(0,10)) : a.session;
const latestForSport = () => {const entries=db().entries;const warning=entries.filter(x=>recent(x,2)&&(x.pain>=4||x.rpe>=9||x.energy<=3)).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))[0];return warning||entries.filter(x=>x.sport===SPORT&&recent(x,7)).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))[0]};
function judge(a){
 if(!a)return {factor:1,label:'🧭 En attente de ton premier bilan',tip:'Évalue la difficulté réelle d’une séance pour guider la prochaine.'};
 const shared=db().entries.filter(x=>recent(x,2));if(a.pain>=4||shared.some(x=>x.pain>=4))return {factor:0.55,label:'🛑 Douleur signalée',tip:'Remplace les efforts intenses par de la récupération. Si la douleur persiste, augmente ou modifie tes mouvements, consulte.'};
 if(a.result==='missed'||a.rpe>=9||a.energy<=3||shared.some(x=>x.rpe>=9||x.energy<=3))return {factor:0.70,label:'🔴 Séance trop exigeante',tip:'Allège le volume de la prochaine séance d’environ 30 %, sans travail à l’échec.'};
 if(a.feeling==='harder'||a.rpe>=8||a.energy<=5)return {factor:0.85,label:'🟠 Séance sous-estimée',tip:'Plus dure qu’attendu : prochain volume réduit d’environ 15 %, intensité modérée.'};
 if(a.feeling==='easier'&&a.rpe<=5&&a.result==='hit'&&a.energy>=7){
  const confirmed=db().entries.some(x=>reference(x)!==reference(a)&&x.sport===a.sport&&x.feeling==='easier'&&x.rpe<=5&&x.result==='hit'&&x.pain<4&&recent(x,14));
  const check=read('duo-coach-hub-v1',{}).days?.[today()]||{};const ready=check.pain==='no'&&Number.isFinite(check.fatigue)&&check.fatigue<=4&&Number.isFinite(check.sleep)&&check.sleep>=7&&!shared.some(x=>x.rpe>=8||x.energy<=5);return confirmed&&ready?{factor:1.05,label:'🔵 Charge sous-évaluée : petite progression',tip:'Deux séances faciles réussies : +5 % maximum sur une séance facile, uniquement si tu récupères bien.'}:{factor:1,label:'🔵 Séance plus facile que prévu',tip:'Bonne nouvelle. Confirme ce ressenti une deuxième fois avant d’augmenter la charge.'};
 }
 return {factor:1,label:'🟢 Séance bien calibrée',tip:'Effort cohérent avec le programme. Maintiens la progression actuelle.'};
}
function plannedRuns(){
 const edits=read(SKEY).edits||{};
 return (window.PLAN||[]).map(s=>({...s,...edits[s.id]}))
 .filter(s=>s.type==='course' && (s.minutes>0 || s.adaptiveCoach) && s.date>=today() && (!s.status||s.status==='Prévue'))
 .sort((a,b)=>a.date.localeCompare(b.date));
}
function restoreFields(edit) {
 const result={...edit}, change=edit.adaptiveCoach;
 for(const [key,applied] of Object.entries(change.applied||{minutes:change.duration})){
  if(result[key]!==applied)continue;
  if(Object.hasOwn(change.before||{},key))result[key]=change.before[key];
  else delete result[key];
 }
 delete result.adaptiveCoach;
 return result;
}
function applyToSillage(){
 if(!RUN)return false;
 const a=latestForSport();if(!a)return false;
 const state=read(SKEY);state.edits??={};
 const revision=db().revision;
 let changed=false;
 const upcoming=plannedRuns().filter(s=>{
  const e=state.edits[s.id]||{};
  return !(e.minutes!==undefined&&!e.adaptiveCoach) && !e.coachDismissed && (!e.adaptiveCoach || e.minutes===e.adaptiveCoach.duration);
 }).slice(0,2);
 for(const session of upcoming){
  const old=state.edits[session.id]||{},prior=old.adaptiveCoach;
  if(prior?.revision===revision)continue;
  const baseline=Number(prior?.baseline??session.minutes);
  const baseTitle=window.PLAN.find(s=>s.id===session.id)?.title||session.title;
  const easy=/facile|footing|marche|aisance|endurance|récup|reprise/i.test(baseTitle);
  const {factor,label}=judge(a);
  const duration=factor>1?(easy&&session.date>='2026-12-07'&&!/^extra-s(18|19)-/.test(session.id)?Math.floor(baseline*factor):baseline):factor===1?baseline:factor<.6?0:Math.min(baseline,Math.max(1,Math.round(baseline*factor)));
  if(duration===baseline&&!prior)continue;
  const clean=prior?restoreFields(old):{...old};
  if(duration===baseline){state.edits[session.id]=clean;changed=true;continue}
  const applied={minutes:duration};
  if(old.km===undefined||prior?.applied?.km===old.km)applied.km='';
  if(factor<1 && !old.title && !old.note){
   applied.title=duration?'Sortie facile adaptée':'Récupération';
   applied.note=duration?'Durée adaptée : '+duration+' min en aisance.':'Séance de course suspendue après le bilan.';
  }else if(factor<1&&prior?.applied?.title===old.title&&prior?.applied?.note===old.note){
   applied.title=duration?'Sortie facile adaptée':'Récupération';
   applied.note=duration?'Durée adaptée : '+duration+' min en aisance.':'Séance de course suspendue après le bilan.';
  }
  const before=Object.fromEntries(Object.keys(applied).filter(k=>Object.hasOwn(clean,k)).map(k=>[k,clean[k]]));
  state.edits[session.id]={...clean,...applied,adaptiveCoach:{baseline,duration,revision,label,source:a.id,before,applied}};
  changed=true;
 }
 if(changed&&write(SKEY,state)){window.dispatchEvent(new Event('diary-change'));return true}
 return false;
}
function applyToForge(){
 if(RUN||!Array.isArray(window.FORGE_DATA?.weeks))return false;
 const a=latestForSport(),d=db();if(!a||!d.revision)return false;
 const j=judge(a),f=read(FKEY);f.flex??={};f.flex.modes??={};
 const weeks=window.FORGE_DATA.weeks.slice(0,window.FORGE_PROGRAM_WEEKS?.()||24),day=today(),targets=[];
 const addTarget=(w,x)=>{if(!w||!x||!x.key||f.sessions?.[w.n+'-'+x.key]?.completed)return;const k=w.n+'-'+x.key;if(!targets.some(v=>v.key===k))targets.push({key:k,week:w,workout:x})};
 for(const [date,tasks] of Object.entries(f.calendar||{}).sort((a,b)=>a[0].localeCompare(b[0]))){
  if(date<day||!Array.isArray(tasks))continue;
  const w=weeks.find(w=>w.start<=date&&w.end>=date);if(!w)continue;
  for(const t of tasks)addTarget(w,w.workouts?.find(x=>x.key===t.type));
 }
 if(!targets.length){
  const week=weeks.find(w=>w.start<=day&&w.end>=day)||weeks.find(w=>w.start>=day);
  for(const x of week?.workouts||[])if(!x.optional)addTarget(week,x);
 }
 let changed=false;
 for(const t of targets.slice(0,2)){
  const old=f.flex.modes[t.key]||{};
  if(old.coachDismissed || (old.mode&&!old.adaptiveCoach))continue;
  if(old.adaptiveCoach?.revision===d.revision)continue;
  if(j.factor>=1){
   if(old.adaptiveCoach){delete f.flex.modes[t.key];changed=true;}
   continue;
  }
  // FORGE native "léger": one less set per exercise, higher repetitions in reserve.
  f.flex.modes[t.key]={...old,mode:'leger',updatedAt:new Date().toISOString(),adaptiveCoach:{revision:d.revision,source:a.id,assessment:j.label,recoveryOnly:j.factor<.6}};
  changed=true;
 }
 if(changed){if(!write(FKEY,f))return false;window.dispatchEvent(new Event('diary-change'));}
 return changed;
}

const element=document.createElement('section');element.id='adaptive-coach-v3';
element.innerHTML='<div class="ac-header"><h2>🧠 Mon coach adaptatif</h2><span class="ac-pill">'+(RUN?'🏃 Sillage':'🏋️ Forge')+'</span></div><p>Chaque séance compte : effort réel, réussite, fatigue et récupération servent à recalibrer la suivante.</p><div id="ac-feedback" class="ac-feedback" aria-live="polite"></div><details><summary>📝 Évaluer ma séance</summary><form id="ac-form"><label class="ac-all">Séance<select name="session" id="ac-session"></select></label><label>Effort perçu : <output id="ac-rpe-label">6/10</output><input type="range" min="1" max="10" value="6" name="rpe" id="ac-rpe"></label><label>Différence avec le plan<select name="feeling"><option value="expected">Conforme au prévu</option><option value="harder">Plus difficile</option><option value="easier">Plus facile</option></select></label><label>Objectif<select name="result"><option value="hit">Atteint</option><option value="partial">Partiellement atteint</option><option value="missed">Non atteint</option></select></label><label>Énergie du jour<select name="energy"><option value="8">Très bonne (8/10)</option><option value="6" selected>Correcte (6/10)</option><option value="4">Moyenne (4/10)</option><option value="2">Épuisé (2/10)</option></select></label><label>Douleur inhabituelle<select name="pain"><option value="0">Aucune</option><option value="2">Légère (2/10)</option><option value="4">Significative (4/10)</option><option value="7">Forte (7/10)</option></select></label><label>Récupération<select name="recovery"><option value="good">Bonne</option><option value="average">Moyenne</option><option value="poor">Mauvaise</option></select></label><label class="ac-all">Note du carnet (facultatif)<textarea name="note" maxlength="400" placeholder="Ex. : jambes lourdes, séries faciles, sommeil court"></textarea></label><button class="ac-all" type="submit">✅ Évaluer et réajuster les suivantes</button></form></details><h3>📅 Prochaines consignes du coach</h3><div id="ac-next" class="ac-next" aria-live="polite"></div><small id="ac-message" role="status"></small><small>Les bilans sont enregistrés localement et inclus dans la sauvegarde du carnet si activée. Ajustements prudents, non médicaux. Les durées personnalisées manuellement ne sont pas écrasées. Un bilan ne remplace pas l’avis d’un professionnel en cas de douleur.</small>';
const anchor=document.querySelector('#training-diary');
if(anchor)anchor.append(element);else document.body.append(element);
const $=q=>element.querySelector(q);
function options(){
 const sel=$('#ac-session'),prev=sel.value,items=sessions();sel.replaceChildren();
 const manual=new Option('Séance libre ('+(RUN?'course':'musculation')+')','manual');sel.add(manual);
 items.forEach(x=>sel.add(new Option((x.sport==='course'?'🏃 ':'🏋️ ')+x.title+' '+fmt(x.date),x.sport+'|'+x.id)));
 const mine=items.find(x=>x.sport===SPORT);
 sel.value=[...sel.options].some(x=>x.value===prev)?prev:(mine?mine.sport+'|'+mine.id:'manual');
}
function show(){
 const a=latestForSport(),j=judge(a),elapsed=a?(Date.now()-Date.parse(a.at))/86400000:Infinity,factor=elapsed<=7?j.factor:1;
 const feedback=$('#ac-feedback');feedback.replaceChildren();
 const strong=document.createElement('strong');strong.textContent=j.label;feedback.append(strong);
 const p=document.createElement('p');p.textContent=(!RUN&&a&&j.factor<1&&j.factor>=.6?'Le mode léger ajuste les séries prévues. Consulte le détail dans ta séance.':j.tip)+(a&&elapsed>7?' Bilan ancien : revalide tes sensations.':'');feedback.append(p);
 const wrap=$('#ac-next');wrap.replaceChildren();const runs=RUN?plannedRuns():[];
 const button=(text,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=fn;return b};
 const card=(title,body)=>{const box=document.createElement('article'),h=document.createElement('strong'),p=document.createElement('p');box.className='ac-card';h.textContent=title;p.textContent=body;box.append(h,p);wrap.append(box);return box};
 if(a){const src=sessions().find(s=>s.sport+'|'+s.id===a.session);p.append(' Bilan du '+fmt(a.at)+' · '+(src?.title||'séance libre')+'.')}
 if(RUN){
  for(const x of runs.slice(0,3)){
   const c=x.adaptiveCoach;
   const box=card(fmt(x.date)+' · '+x.title,c?c.baseline+' → '+x.minutes+' min · '+c.label:x.minutes+' min prévues');
   if(c)box.append(button('Annuler cet ajustement',()=>{
    const st=read(SKEY),e=st.edits?.[x.id];if(!e?.adaptiveCoach)return;
    st.edits[x.id]={...restoreFields(e),coachDismissed:true};
    if(write(SKEY,st)){window.dispatchEvent(new Event('diary-change'));location.reload()}
   }));
  }
 }else{
  const f=read(FKEY);
  for(const [key,mode] of Object.entries(f.flex?.modes||{})){
   if(!mode.adaptiveCoach||f.sessions?.[key]?.completed)continue;
   const work=(window.FORGE_DATA?.weeks||[]).flatMap(w=>w.workouts.map(x=>({id:w.n+'-'+x.key,title:x.title}))).find(x=>x.id===key);
   card(work?.title||key,mode.adaptiveCoach.recoveryOnly?'Récupération recommandée : ne réalise pas les exercices douloureux ; réévalue avant de reprendre.':'Mode léger appliqué · une série de moins par exercice, dans la limite du minimum prévu.').append(button('Annuler cet ajustement',()=>{
    const st=read(FKEY);if(!st.flex?.modes?.[key]?.adaptiveCoach)return;st.flex.modes[key]={coachDismissed:true};if(write(FKEY,st)){window.dispatchEvent(new Event('diary-change'));location.reload()}
   }));
  }
  if(!wrap.children.length)card('Prochaine séance',factor>1?'Progression suggérée. La charge reste à choisir dans la séance.':'Séries et charges du programme.');
 }
 
}
$('#ac-rpe').addEventListener('input',e=>$('#ac-rpe-label').textContent=e.target.value+'/10');
$('#ac-form').addEventListener('submit',ev=>{
 ev.preventDefault();const data=new FormData(ev.currentTarget);let sport=SPORT;const ref=String(data.get('session')||'manual');
 if(ref!=='manual')sport=ref.split('|')[0];
 const a={id:'eval-'+Date.now(),at:new Date().toISOString(),sport,session:ref,rpe:Number(data.get('rpe')),feeling:String(data.get('feeling')),result:String(data.get('result')),energy:Number(data.get('energy')),pain:Number(data.get('pain')),recovery:String(data.get('recovery')),note:String(data.get('note')||'').slice(0,400)};
 if(a.recovery==='poor')a.energy=Math.min(a.energy,4);
 a.day=today();const d=db();d.entries=d.entries.filter(x=>x.sport!==a.sport||reference(x)!==reference(a));d.entries.unshift(a);d.entries=d.entries.slice(0,100);d.revision++;
 if(!write(KEY,d)){$('#ac-message').textContent='Impossible d’enregistrer sur cet appareil.';return;}
 $('#ac-message').textContent='✅ Évaluation enregistrée. Plan réévalué.';
 const changed=RUN?applyToSillage():applyToForge();window.dispatchEvent(new Event('diary-change'));show();if(changed)setTimeout(()=>location.reload(),400);
});
window.addEventListener('storage',e=>{if([FKEY,SKEY,KEY].includes(e.key)){options();show()}});
window.addEventListener('diary-change',()=>{options();show()});
options();const changed=RUN?applyToSillage():applyToForge();show();if(changed)setTimeout(()=>location.reload(),300);
})();
