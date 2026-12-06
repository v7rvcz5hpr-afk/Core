'use strict';
const $=s=>document.querySelector(s), root=$('#screen'), base=window.PLAN, first='2026-11-23';let last='2027-03-21',weekCount=17;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dt=s=>new Date(s+'T12:00:00'), iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
function plus(s,n){const d=dt(s);d.setDate(d.getDate()+n);return iso(d)}
const fmt=(s,opt)=>dt(s).toLocaleDateString('fr-FR',opt||{day:'numeric',month:'short'});
function read(){try{return JSON.parse(localStorage.getItem('sillage-v1'))||{}}catch{return {}}}
const state=read();state.edits??={};state.logs??=[];state.links??={};state.program??={};weekCount=window.DuoCycle.length(state.program.weeks,window.DuoCycle.runLengths,17);last=plus(first,weekCount*7-1);
function save(){try{localStorage.setItem('sillage-v1',JSON.stringify(state));window.dispatchEvent(new Event('diary-change'))}catch{$('#message').textContent="Stockage indisponible. Exporte ta sauvegarde avant de fermer."}}
function plan(){
 const entries=base.map(x=>({...x,...state.edits[x.id]})).map(x=>window.Weekly20?.run(x)||x);
 const last=Bilan.latest();
 if(!(last?.score>=6))return entries;
 const today=iso(new Date());
 const next=entries.filter(x=>x.type==='course'&&x.minutes>0&&x.date>=today&&x.date<=plus(today,3)&&(!x.status||x.status==='Prévue')).sort((a,b)=>a.date.localeCompare(b.date))[0];
 if(!next||next.overrideAt>=last.at)return entries;
 next.before={title:next.title,minutes:next.minutes};next.minutes=Math.min(next.minutes,last.score>=8?15:30);next.km='';
 next.title=last.score>=8?'Récupération facultative':'Séance facile sur plat';
 next.note=Bilan.summary()+' '+(last.score>=8?'Repos possible ou marche confortable.':'Garder un effort facile, sans intervalles.');
 return entries;
}
function kindOf(s){return /^repos/i.test(s.title)?'Repos':/^marche /i.test(s.title)?'Marche':'Course'}
function counts(list){return ['Course','Marche','Repos'].map(k=>{const n=list.filter(x=>kindOf(x)===k).length;return n?n+' '+(k==='Course'?'sortie'+(n>1?'s':''):k.toLowerCase()):''}).filter(Boolean).join(' · ')||'Aucune séance'}
window.addEventListener('diary-restored',()=>{const fresh=read();Object.assign(state,{edits:{},logs:[],links:{}},fresh);state.program??={};weekCount=window.DuoCycle.length(state.program.weeks,window.DuoCycle.runLengths,17);last=plus(first,weekCount*7-1);const next=window.DuoCycle.running(base,weekCount,state.program.goal);base.splice(0,base.length,...next);w=Math.min(w,weekCount-1);moveDate.max=last;if(!document.querySelector('dialog[open]'))render()});
window.addEventListener('weekly20-change',()=>{if(!document.querySelector('dialog[open]'))render()});
let linking=null;
function complete(key,activity=null){id=key;linking=activity;$('#quick-name').textContent=plan().find(s=>s.id===key).title;$('#quick-fat').value=state.edits[key]?.fatigue||'';$('#quick-win').value=state.edits[key]?.victory||'';$('#quick-log').showModal();$('#quick-fat').focus()}
$('#quick-cancel').onclick=()=>$('#quick-log').close();
$('#quick-form').onsubmit=e=>{e.preventDefault();const prev=state.edits[id]||{},activity=linking;
 const at=prev.completedAt||(activity&&activity.date!==iso(new Date())?new Date(activity.date+'T12:00:00').toISOString():new Date().toISOString());
 const victory=$('#quick-win').value.trim(),chosen=plan().find(x=>x.id===id);
 state.edits[id]={...prev,...(chosen.before?{title:chosen.title,note:chosen.note,minutes:chosen.minutes,km:chosen.km}:{}),status:'Réalisée',completedAt:at,fatigue:$('#quick-fat').value,victory};
 if(activity)state.links[activity.id]=id;
 localStorage.setItem('duo-win-course-'+id,JSON.stringify({text:victory,at:Date.parse(at)}));
 save();$('#quick-log').close();render();$('#message').textContent='Bilan enregistré.'};

window.addEventListener('storage',e=>{if(e.key==='forge-v2-2026'&&!document.querySelector('dialog[open]'))render()});
function weekOf(s){return Math.max(0,Math.min(weekCount-1,Math.floor((Date.parse(s)-Date.parse(first))/604800000)))}
let w=weekOf(iso(new Date())), tab='home', id;
const runLogs = () => state.logs.filter(x => x.type === 'course');
function edit(x){id=x.id;$('#effort').value=x.fatigue||'';$('#original').textContent=x.title+' · '+x.note;$('#title').value=x.title;$('#adaptnote').value=x.note;$('#lighter').hidden=x.type!=='course'||!x.minutes;$('#date').min=first;$('#date').max=last;$('#date').value=x.date;$('#duration').value=x.minutes;$('#distance').value=x.km??'';$('#notes').value=x.notes||'';$('#status').value=x.status||'Prévue';conflict();$('#editor').showModal()}
function conflict(){let day=$('#date').value,other=plan().filter(x=>x.id!==id&&x.date===day&&x.status!=='Annulée');$('#conflict').textContent=other.length?'Déjà prévu ce jour : '+other.map(x=>x.title).join(', '):''}
$('#date').oninput=conflict;$('#close').onclick=()=>$('#editor').close();
$('#form').onsubmit=e=>{e.preventDefault();const date=$('#date').value;state.edits[id]={...state.edits[id],date,overrideAt:new Date().toISOString(),completedAt:$('#status').value==='Réalisée'?(state.edits[id]?.completedAt||new Date().toISOString()):null,fatigue:$('#effort').value,title:$("#title").value,note:$("#adaptnote").value,minutes:Number($('#duration').value),km:$('#distance').value,status:$('#status').value,notes:$('#notes').value};if(state.edits[id].adaptiveCoach){delete state.edits[id].adaptiveCoach;state.edits[id].coachDismissed=true}w=weekOf(date);save();$('#editor').close();returnToSession(id,'Séance mise à jour pour le '+longDate(date)+'.')};
$('#lighter').onclick=()=>{const mins=Math.min(30,Number($('#duration').value)||20);$('#duration').value=mins;$('#distance').value='';$('#title').value='Footing facile sur plat';$('#adaptnote').value='Durée maximale '+mins+' min, à allure de conversation. Écourter si les jambes sont lourdes.'};
const longDate = date => fmt(date,{weekday:'long',day:'numeric',month:'long'});
const pending = session => !session.status || session.status === 'Prévue';
const dateAndName = session => session.title+' du '+longDate(session.date);
function metrics(session) {
  const duration = session.minutes;
  const time = duration >= 60 ? Math.floor(duration / 60)+' h'+(duration % 60 ? ' '+String(duration % 60).padStart(2,'0') : '') : duration ? duration+' min' : '';
  return [time,session.km ? session.km+(String(session.km).includes('km')?'':' km') : ''].filter(Boolean).join(' · ');
}
function nextSessions(entries) {
  const today=iso(new Date());
  const upcoming=entries.filter(s=>pending(s)&&s.date>=today&&(s.minutes>0||s.km)).sort((a,b)=>a.date.localeCompare(b.date));
  if(!upcoming.length)return '<section class="next"><h2>Ma prochaine séance</h2><p>Aucune séance à venir dans le plan.</p></section>';
  const day=upcoming[0].date;
  return '<section class="next"><h2>Ma prochaine séance</h2><p class="nextdate">'+longDate(day)+'</p>'+upcoming.filter(s=>s.date===day).map(s=>'<div><strong>'+esc(s.title)+'</strong> · '+esc(metrics(s))+'<p>'+esc(s.note.split(/\.\s/)[0])+'</p><button data-jump="'+esc(s.id)+'" aria-label="Voir dans le planning : '+esc(dateAndName(s))+'">Voir dans le planning</button></div>').join('')+'</section>';
}
function fieldSession(event){
 const btn=event.target.closest('[data-field-route],[data-field-fuel]');if(!btn)return;
 const key=btn.dataset.fieldRoute||btn.dataset.fieldFuel,s=plan().find(x=>x.id===key)||({...state.edits[key]?.fieldMeta,...state.edits[key]});if(!s)return;
 function persist(patch){
  const before=state.edits[key];state.edits[key]={...before,fieldMeta:{title:s.title,date:s.date,minutes:s.minutes},...patch};
  try{localStorage.setItem('sillage-v1',JSON.stringify(state))}catch(error){if(before)state.edits[key]=before;else delete state.edits[key];throw error}
  window.dispatchEvent(new Event('diary-change'));render();
 }
 if(btn.hasAttribute('data-field-route'))DuoField.routes(s,persist);else DuoField.fuel(s,persist);
}
document.addEventListener('click',fieldSession);
function fieldJournal(){
 const entries=Object.entries(state.edits).filter(([,e])=>e.fuel||e.loop);
 if(!entries.length)return;
 const all=new Map(plan().map(x=>[x.id,x]));
 return '<details class="field-book"><summary>Mes parcours et ravitos testés</summary>'+entries.map(([id,e])=>({...e.fieldMeta,...all.get(id),...e,id,fuel:e.fuel||{}})).sort((a,b)=>String(b.date).localeCompare(String(a.date))).map(s=>DuoField.summary(s)+(s.loop?'<button data-field-route="'+esc(s.id)+'">Revoir le tracé et le GPX</button>':'')+'<button data-field-fuel="'+esc(s.id)+'">Modifier le ravito</button>').join('')+'</details>';
}

function sessionCard(s) {
  const key=esc(s.id), name=esc(dateAndName(s));
  const weatherButton=pending(s)&&s.type==='course'&&kindOf(s)==='Course'&&Number(s.minutes)>0&&s.date>=iso(new Date())?'<button type="button" class="session-weather" data-weather-session="'+esc(s.date)+'" data-weather-duration="'+Number(s.minutes)+'">☀️ Planifier avec la météo</button>':'';
  return '<article class="session '+s.type+'" id="card-'+key+'" tabindex="-1"><span class="label">'+kindOf(s)+' · '+esc(s.status||'Prévue')+'</span><h3>'+esc(s.title)+'</h3><b>'+esc(metrics(s))+'</b>'+weatherButton+(s.type==='course'&&s.minutes>0?'<details class="field-book"><summary>Parcours et ravito</summary><button data-field-route="'+key+'">Trouver un parcours</button><button data-field-fuel="'+key+'">Mon ravito testé</button></details>':'')+ (s.before?'<p class="duo-adjust">Séance prévue · '+esc(s.before.title)+' · '+esc(s.before.minutes)+' min. Proposition · '+esc(s.title)+' · '+esc(s.minutes)+' min. Motif · '+esc(Bilan.summary())+'</p><div class="row"><button data-accept="'+key+'">Appliquer la séance de '+esc(s.minutes)+' min</button><button data-original="'+key+'">Garder le programme initial</button></div>':'')+'<details><summary aria-label="Voir la séance : '+name+'">Voir la séance</summary><p>'+esc(s.note)+'</p>'+(s.notes?'<p>'+esc(s.notes)+'</p>':'')+'</details><button class="simple-run-export" data-run-sheet="'+key+'">📄 Fiche PDF / PNG</button><details class="session-tools"><summary>Autres options</summary><div class="row">'+(s.minutes>0&&kindOf(s)==='Course'?'<button data-watch-run="'+key+'">⌚ Préparer le FIT iPhone</button>':'')+'<button data-pin="'+key+'">Épingler hors ligne</button><button data-edit="'+key+'" aria-label="Adapter '+name+'">Adapter</button></div></details><div class="row session-primary"><button data-move="'+key+'" aria-label="Déplacer '+name+'">Déplacer</button>'+ (pending(s)?'<button data-done="'+key+'" aria-label="Marquer réalisée : '+name+'">Marquer réalisée</button>':'')+'</div></article>';
}
function returnToSession(key,message) {
  render();
  document.getElementById('card-'+key)?.focus();
  $('#message').textContent=message;
}
const moveDate=$('#move-date');
moveDate.min=first;
moveDate.max=last;
function updateMoveContext(){
  const date=moveDate.value;
  if(!moveDate.validity.valid){$('#move-context').textContent='Choisis une date dans la période du programme.';return}
  const others=plan().filter(s=>s.id!==id&&pending(s));
  const sameDay=others.filter(s=>s.date===date);
  const text=sameDay.length?'Déjà prévu : '+sameDay.map(s=>s.title).join(', ')+'.':'Aucune autre séance prévue ce jour.';
  $('#move-context').textContent=text;
}
function moveSession(s){
  id=s.id;
  $('#move-name').textContent=dateAndName(s);
  moveDate.value=s.date;
  updateMoveContext();
  $('#mover').showModal();
  moveDate.focus();
}
moveDate.oninput=updateMoveContext;
$('#move-close').onclick=()=>$('#mover').close();
$('#move-form').onsubmit=e=>{
  e.preventDefault();
  const date=moveDate.value;
  const old=state.edits[id]||{};
  state.edits[id]={...old,date,status:old.status==='Report à prévoir'?'Prévue':old.status};
  w=weekOf(date);
  save();
  $('#mover').close();
  returnToSession(id,'Séance déplacée au '+longDate(date)+'.');
};

function planning(){const start=plus(first,7*w), items=plan().filter(x=>x.date>=start&&x.date<=plus(start,6));const runs=items.filter(x=>x.type==='course'&&!['Annulée','Report à prévoir'].includes(x.status));
root.innerHTML='<details class="cycle-config"><summary>🎯 Modifier mon objectif / durée du cycle</summary>'+runConfig()+DuoInsights.past(state.program.history)+'</details><p class="card">'+Bilan.summary()+'</p>'+nextSessions(plan())+'<div class="week"><h2>Ma semaine</h2><select id="week" aria-label="Choisir la semaine">'+Array.from({length:weekCount},(_,i)=>'<option value="'+i+'" '+(i===w?'selected':'')+'>S'+(i+1)+' · '+fmt(plus(first,7*i))+' – '+fmt(plus(first,7*i+6))+'</option>').join('')+'</select></div><div class="stats"><b>'+counts(runs)+'</b><span>'+runs.reduce((a,x)=>a+(Number(x.minutes)||0),0)+' min prévues¹</span></div>'+Array.from({length:7},(_,i)=>{const d=plus(start,i),day=items.filter(x=>x.date===d);return '<section class="day"><strong>'+fmt(d,{weekday:'short',day:'numeric'})+'</strong><div>'+ (day.length?day.map(sessionCard).join(''):'<span class="muted">Repos</span>')+'</div></section>'}).join('')+'<small>¹ Durées indicatives, hors course sans objectif chrono. Les créneaux de reprise peuvent inclure de la marche.</small>';
root.querySelectorAll('[data-original],[data-accept]').forEach(b=>b.onclick=()=>{const key=b.dataset.original||b.dataset.accept,s=plan().find(x=>x.id===key);state.edits[key]={...state.edits[key],...(b.dataset.accept?{title:s.title,minutes:s.minutes,km:s.km,note:s.note}:{}),overrideAt:new Date().toISOString()};save();render()});
$('#week').onchange=e=>{w=Number(e.target.value);render();$('#week').focus()};const actual=runLogs().filter(a=>a.date>=start&&a.date<=plus(start,6));root.querySelector('.stats').insertAdjacentHTML('afterend',DuoInsights.weekly(runs.filter(s=>kindOf(s)==='Course'),actual)+'<a class="field-calendar" href="/?calendrier='+start+'">Ma semaine dans Calendrier</a>');if(actual.length){const info=document.createElement('p');info.className='card';info.textContent='Journal de la semaine · '+actual.filter(a=>a.type==='course').reduce((s,a)=>s+Number(a.km||0),0).toFixed(1)+' km courus.';root.querySelector('.stats').after(info)}root.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>{const s=plan().find(x=>x.id===b.dataset.jump);w=weekOf(s.date);returnToSession(s.id,'')});root.querySelectorAll('[data-done]').forEach(b=>b.onclick=()=>{const key=b.dataset.done;complete(key)});root.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>moveSession(items.find(s=>s.id===b.dataset.move)));root.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(items.find(x=>x.id===b.dataset.edit)))}
function receive(arr){let n=0;const ids=new Set(state.logs.map(x=>x.id));for(const a of arr){if(a.type!=='course'||!a.id||!/^\d{4}-\d\d-\d\d$/.test(a.date)||ids.has(a.id))continue;state.logs.push(a);ids.add(a.id);n++}try{localStorage.setItem('sillage-v1',JSON.stringify(state))}catch(error){if(n)state.logs.splice(-n);throw error}window.dispatchEvent(new Event('diary-change'));return n}

function journal(){root.innerHTML='<h2>Journal des activités</h2>'+CarnetReview.panel('run',runLogs)+TrainingTools.rotation(runLogs(),state.shoePairs||[])+'<p>Associe une activité importée à la séance correspondante pour comparer le prévu et le réalisé.</p>'+(!runLogs().length?'<article>Aucune activité importée. <button id="goto">Ouvrir les transferts</button></article>':'');
if($('#goto'))$('#goto').onclick=()=>switchTab('transfers');
for(const a of runLogs().sort((a,b)=>b.date.localeCompare(a.date))){let linked=plan().find(x=>x.id===state.links[a.id])||state.edits[state.links[a.id]],opts=plan().filter(x=>x.type===a.type&&x.date>=plus(a.date,-7)&&x.date<=plus(a.date,7)&&!Object.values(state.links).includes(x.id));opts=opts.filter(s=>kindOf(s)==='Course'&&!['Annulée','Report à prévoir'].includes(s.status)).sort((x,y)=>Math.abs(Date.parse(x.date)-Date.parse(a.date))-Math.abs(Date.parse(y.date)-Date.parse(a.date))||Math.abs(x.minutes-a.minutes)-Math.abs(y.minutes-a.minutes));const suggestion=opts.find(s=>s.date===a.date);
const el=document.createElement('article');el.innerHTML='<small>'+fmt(a.date)+' · '+ 'Course' +'</small><h3>'+esc(a.title)+'</h3><p>Réalisé · '+esc(a.minutes)+' min'+(Number(a.km)>0?' · '+esc(a.km)+' km':'')+'</p>'+(linked?'<p>Prévu · '+esc(linked.title)+' · '+linked.minutes+' min</p><button>Dissocier</button>':'<select aria-label="Séance correspondante"><option value="">Séances à ±7 jours</option>'+opts.map(x=>'<option value="'+esc(x.id)+'">'+fmt(x.date)+' · '+esc(x.title)+'</option>').join('')+'</select> <button>Associer</button>');if(suggestion&&!linked){el.querySelector('select').value=suggestion.id;el.querySelector('button').textContent='Confirmer la correspondance suggérée'}el.querySelector('button').onclick=()=>{if(linked){delete state.links[a.id];state.edits[linked.id]={...state.edits[linked.id],status:'Prévue'}}else{const sel=el.querySelector('select').value;if(!sel)return;complete(sel,a);return}save();render()};root.append(el);const shoe=document.createElement('button');shoe.type='button';shoe.textContent=a.shoe?'Paire : '+a.shoe:'Attribuer une paire';el.append(shoe);shoe.onclick=()=>TrainingTools.shoes(a,state.shoePairs||[],name=>{const old=a.shoe,pairs=state.shoePairs;if(name)a.shoe=name;else delete a.shoe;state.shoePairs=[...new Set([...(pairs||[]),name].filter(Boolean))];try{localStorage.setItem('sillage-v1',JSON.stringify(state))}catch(error){if(old)a.shoe=old;else delete a.shoe;state.shoePairs=pairs;throw error}window.dispatchEvent(new Event('diary-change'));render()});const target=document.createElement('div');el.append(target);target.innerHTML=DuoInsights.laps(a,linked);if(linked&&a.laps?.length){import('/garmin-fit.mjs?v=insights1').then(module=>{const stages=module.plannedStages(linked,base.find(s=>s.id===linked.id));target.innerHTML=DuoInsights.laps(a,{stages})}).catch(()=>{})}}}
function runConfig(){const g=state.program.goal||{};return '<form id="run-cycle-form" class="cycle-config"><h3>🎯 Mon objectif et mon cycle</h3><div class="cycle-fields"><label>Nombre de semaines<select name="weeks">'+window.DuoCycle.runLengths.map(n=>'<option value="'+n+'" '+(n===weekCount?'selected':'')+'>'+n+' semaines</option>').join('')+'</select></label><label>Nom de l’objectif<input name="name" maxlength="90" required value="'+esc(g.name||'EcoTrail Paris avec Marine')+'"></label><label>Distance cible (km)<input name="distance" type="number" min="1" max="250" step="0.1" value="'+esc(Object.hasOwn(g,'distance')?(g.distance??''):81.8)+'"></label><label>Date cible<input name="date" type="date" value="'+esc(Object.hasOwn(g,'date')?g.date:'2027-03-20')+'"></label><label>Terrain<select name="terrain">'+['trail','route','mixte'].map(k=>'<option '+(k===(g.terrain||'trail')?'selected':'')+'>'+k+'</option>').join('')+'</select></label><label>Chrono cible facultatif<input name="time" maxlength="30" placeholder="ex. 3 h 30" value="'+esc(g.time||'')+'"></label></div><p>La prolongation ajoute un bloc de continuité prudent après la préparation actuelle ; la cible modifie tes repères, pas les séances passées ni l’épreuve initiale. Un nouveau plan spécifique doit être validé séparément.</p><button type="submit">Enregistrer mon objectif</button></form>'}
document.addEventListener("submit",function onRunGoal(e){if(e.target.id!=='run-cycle-form')return;e.preventDefault();const f=new FormData(e.target),n=window.DuoCycle.length(f.get('weeks'),window.DuoCycle.runLengths,17),distance=Number(f.get('distance'));if(!String(f.get('name')).trim())return;const prior=state.program,previous=prior.goal||{name:'EcoTrail Paris avec Marine',distance:81.8,date:'2027-03-20'};for(const completed of plan().filter(x=>x.status==='Réalisée'||Object.values(state.links).includes(x.id))){state.edits[completed.id]={...completed,...state.edits[completed.id]}}state.program={...prior,history:DuoInsights.history(prior,{label:[previous.name,previous.distance?previous.distance+' km':'',previous.date,previous.time].filter(Boolean).join(' · '),weeks:weekCount,goal:previous}),weeks:n,goal:{name:String(f.get('name')).trim().slice(0,90),distance:distance>0&&distance<=250?distance:null,date:String(f.get('date')||''),terrain:['trail','route','mixte'].includes(f.get('terrain'))?f.get('terrain'):'mixte',time:String(f.get('time')||'').slice(0,30)},updatedAt:new Date().toISOString()};weekCount=n;last=plus(first,n*7-1);const next=window.DuoCycle.running(base,n,state.program.goal);base.splice(0,base.length,...next);w=Math.min(w,n-1);moveDate.max=last;save();render();$('#message').textContent='Objectif et cycle enregistrés. Historique conservé.'});
document.addEventListener('click',event=>{if(event.target.closest('[data-roadbook]'))TrainingTools.roadbook(state.program.goal)});
function profile(){root.innerHTML='<h2>Mes repères</h2><button type="button" data-roadbook>Simuler mes temps de passage</button>'+runConfig()+'<article><h3>Dylan · accompagner Marine</h3><p>77,17 km et 718 m D+ à l’Épopée royale, 7 h 48 officielles déclarées. Marine : 9 h 05. Objectif commun : garder un trot confortable sur la fin.</p><p>10 km en 39 min 19 · semi en 1 h 24 · marathon en 3 h. Footing habituel sur plat à 5 min 10–5 min 20/km, autour de 145 bpm à la ceinture. Sur les chemins, reste capable de parler en phrases entières.</p><p>150,5 km du 26 octobre au 22 novembre, concentrés sur deux épreuves. Jours de course : lundi (40 min maximum), mercredi, vendredi et dimanche.</p></article><article><h3>Décider avant la séance</h3><p>Après l’ultra, commence le trot quand la marche et les escaliers sont confortables. Si une douleur augmente, modifie la foulée ou si une articulation reste gonflée, arrête la course et demande un avis médical ou kiné si cela persiste.</p><p>Jambes lourdes : transforme les côtes du mercredi en footing plat. Après un service éprouvant : raccourcis le footing, puis réévalue au réveil. Les kilomètres manqués ne sont pas à rattraper.</p><a href="https://www.berkshirehealthcare.nhs.uk/advice/return-to-running-programme">Conseils de reprise · NHS</a></article><article><h3>Courir avec Marine</h3><p>Longues communes les 17 et 31 janvier, 7 et 28 février. Marine choisit le rythme, Dylan suit le temps et les ravitos. Répétition générale le 28 février, jusqu’à 3 h, avec retour au trot sur le plat. Utilise les produits déjà tolérés.</p><a href="https://www.ecotrailparis.com/course/trail-80-km">Parcours et informations officielles</a></article>'}
function renderGoalHero(){const g=state.program?.goal,hero=document.querySelector('.hero');if(!hero||!g?.name)return;const title=hero.querySelector('h1'),small=hero.querySelector('small'),p=hero.querySelector('p');if(title){title.textContent=g.name;const sub=document.createElement('span');sub.textContent='Objectif déclaré · cycle '+weekCount+' semaines';title.append(sub)}if(small)small.textContent='MON OBJECTIF PERSONNALISÉ';if(p)p.textContent=[g.date?fmt(g.date,{day:'numeric',month:'long',year:'numeric'}):'',Number.isFinite(g.distance)?g.distance.toLocaleString('fr-FR')+' km':'',g.terrain,g.time?'Cible : '+g.time:''].filter(Boolean).join(' · ')}
function render(){renderGoalHero();document.body.dataset.runPage=tab;if(tab==='home')root.replaceChildren();document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);b.setAttribute('aria-current',b.dataset.tab===tab?'page':'false')});if(tab==='planning')planning();if(tab==='journal'){journal();root.insertAdjacentHTML('beforeend',fieldJournal()||'')}if(tab==='profile')profile();if(tab==='transfers'){root.innerHTML='<h2>Transferts</h2><div id="importer"></div>';window.mountTransfers($('#importer'),receive,()=>{switchTab('journal');const heading=root.querySelector('h2');heading.tabIndex=-1;heading.focus()})}}
function switchTab(t){tab=t;$('#message').textContent='';render();window.scrollTo(0,0)}document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));
function contours(){const c=$('#relief'),ctx=c.getContext('2d');c.width=1000;c.height=250;ctx.strokeStyle='#a9c39b66';ctx.lineWidth=1;for(let i=0;i<46;i++){ctx.beginPath();for(let j=0;j<=240;j++){const t=j*Math.PI/120,r=15+4.6*i,f=1+.12*Math.sin(3*t+.6)+.075*Math.cos(5*t)+.04*Math.cos(7*t+i/26);const x=825+r*1.45*f*Math.cos(t),y=123+r*.78*f*Math.sin(t);if(!j)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.stroke()}}contours();render();

document.addEventListener('click',async event=>{
 const button=event.target.closest('[data-run-sheet],[data-pin]');if(!button)return;
 const run=plan().find(r=>r.id===(button.dataset.runSheet||button.dataset.pin));
 const original=base.find(r=>r.id===run.id);
 const blocks=[];
 if(run.title===original.title&&run.note===original.note){
  const n=(run.title+' '+run.note).match(/(\d+) × (\d+) min/),chain=run.title.match(/(\d+) enchaînements/);
  if(n||chain){
   blocks.push(['Mise en route',run.note.includes('12 min faciles')?'12 minutes en aisance respiratoire.':'Commence en aisance respiratoire dans le temps total prévu.']);
   const count=Number((n||chain)[1]);
   for(let i=1;i<=count;i++){
    const duo=run.title.toLowerCase().includes('duo');
    blocks.push(['Intervalle '+i+' sur '+count,chain?'Monte 2 à 3 min à effort modéré, descends souplement puis cours 4 min sur le plat en pouvant parler.':n[2]+' min '+(duo?'à l’effort prévu en duo sur le terrain de la séance.':'en montée à effort maîtrisé.'),i<count?(chain?'Récupération : trottine 2 min.':duo?(n[2]==='10'?'Récupération : 3 min faciles.':'Récupération en trottinant facilement.'): 'Récupération : redescends tranquillement.'):'Termine en aisance dans la durée prévue.']);
   }
  }else if(run.id==='s01-run3'){blocks.push(['Mise en route','5 min de marche.']);for(let i=1;i<=5;i++)blocks.push(['Intervalle '+i+' sur 5','2 min de trot puis 1 min de marche.']);blocks.push(['Retour au calme','5 min de marche.'])}
 }
 blocks.push(['Consignes de la séance',run.note]);if(run.notes)blocks.push(['Mes notes',run.notes]);
 if(button.dataset.pin){
  try{
   if(!navigator.serviceWorker)throw Error();
   await navigator.serviceWorker.register('/sw.js');
   const cache=await caches.open('forge-carnets-20261124-v1');await cache.add('/sillage/fiches.html');
   const pins=JSON.parse(localStorage.getItem('sillage-pins-v1')||'{}');pins[run.id]={title:run.title,meta:longDate(run.date)+' · '+metrics(run),blocks,at:new Date().toISOString()};localStorage.setItem('sillage-pins-v1',JSON.stringify(pins));
   button.textContent='Épinglée · copie enregistrée';button.after(Object.assign(document.createElement('a'),{href:'/sillage/fiches.html',textContent:' Ouvrir mes épingles'}));
  }catch{button.textContent='Épinglage indisponible · réessayer'}return;
 }
 showMobileSheet({brand:'Sillage',title:run.title,meta:[longDate(run.date),metrics(run)].filter(Boolean).join(' · '),blocks});
});

function linkSignal(){const control=new AbortController();$('#editor').addEventListener('close',()=>control.abort(),{once:true});return control.signal}


;document.addEventListener('click',e=>{const b=e.target.closest('[data-weather-session]');if(!b)return;const detail={date:b.dataset.weatherSession,duration:Number(b.dataset.weatherDuration)};document.querySelector('[data-tab=home]')?.click();requestAnimationFrame(()=>{window.dispatchEvent(new CustomEvent('duo-weather-session',{detail}))})});