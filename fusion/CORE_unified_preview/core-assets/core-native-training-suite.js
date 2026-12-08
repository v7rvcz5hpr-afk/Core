(()=>{"use strict";
const KEY="core-native-journeys-v1",PLAN_KEY="core-native-sillage-plan-v1",GOAL_KEY="core-native-goals-v1",REC_KEY="core-native-recovery-v1";
const $=id=>document.getElementById(id),today=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const read=(key,fallback)=>{try{const x=JSON.parse(localStorage.getItem(key)||"null");return x==null?fallback:x}catch{return fallback}};
const write=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}};
const id=()=>{try{return crypto.randomUUID()}catch{return "core-"+Date.now()+"-"+Math.random().toString(36).slice(2,8)}};
const validDate=v=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&(()=>{const a=v.split("-").map(Number),d=new Date(Date.UTC(a[0],a[1]-1,a[2]));return d.getUTCFullYear()===a[0]&&d.getUTCMonth()===a[1]-1&&d.getUTCDate()===a[2]})();
const n=(v,min,max)=>v!==""&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max?Number(v):null;
const el=(tag,cls,txt)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(txt!==undefined)x.textContent=String(txt);return x};
let forgeData=null,sillageData=null,selectedWeek=1,selectedSession="A";
function setSuite(name){document.querySelectorAll("[data-native-suite-panel]").forEach(x=>x.hidden=x.dataset.nativeSuitePanel!==name);document.querySelectorAll("[data-native-suite]").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.nativeSuite===name)));if(name==="forge-program")renderForgeProgram();if(name==="sillage-plan")renderPlans();if(name==="goals")renderGoals();if(name==="recovery")renderRecovery();}
function nav(){
 document.querySelectorAll("[data-native-suite]").forEach(b=>b.addEventListener("click",()=>setSuite(b.dataset.nativeSuite)));
 const w=$("native-forge-week"),s=$("native-forge-session");
 w.addEventListener("change",()=>{selectedWeek=Number(w.value)||1;fillSessions();renderForgeProgram()});
 s.addEventListener("change",()=>{selectedSession=s.value;renderForgeProgram()});
}
function fillWeeks(){const w=$("native-forge-week");w.replaceChildren();(forgeData?.weeks||[]).forEach(x=>{const o=el("option","", "S"+String(x.n).padStart(2,"0")+" · "+x.name);o.value=x.n;w.append(o)});selectedWeek=Math.min(selectedWeek,forgeData?.weeks.length||1);w.value=String(selectedWeek);fillSessions();}
function fillSessions(){const week=forgeData?.weeks.find(x=>x.n===selectedWeek),s=$("native-forge-session");s.replaceChildren();(week?.workouts||[]).forEach(x=>{const o=el("option","",x.key+" · "+x.title+(x.optional?" · facultative":""));o.value=x.key;s.append(o)});if(!week?.workouts.some(x=>x.key===selectedSession))selectedSession=week?.workouts[0]?.key||"A";s.value=selectedSession;}
function renderForgeProgram(){
 if(!forgeData)return;const week=forgeData.weeks.find(x=>x.n===selectedWeek),session=week?.workouts.find(x=>x.key===selectedSession);if(!week||!session)return;
 const summary=$("native-forge-program-summary");summary.replaceChildren();
 summary.append(el("strong","",week.phase+" · "+week.name));
 summary.append(el("p","",week.start+" – "+week.end+" · RIR cible "+(week.rir||"—")));
 summary.append(el("p","",week.note||"Programme d’origine FORGE."));
 const host=$("native-forge-exercise-entry");host.replaceChildren();
 const warm=el("details","native-warmup");const sum=el("summary","","Échauffement et consignes");warm.append(sum,el("p","",session.warmup||session.focus||"Prépare les mouvements progressivement."));
 if(session.focus)warm.append(el("p","",session.focus));host.append(warm);
 session.exercises.forEach((ex,index)=>{
  const card=el("div","native-exercise");card.append(el("strong","",String(index+1)+". "+ex.name));
  const info=[ex.group,ex.sets+" séries",ex.reps+" répétitions",ex.rest?"repos "+ex.rest:"",ex.rir?"RIR "+ex.rir:""].filter(Boolean).join(" · ");
  card.append(el("p","native-record-meta",info));if(ex.cue)card.append(el("p","native-record-details",ex.cue));
  const label=el("label","","Séries réalisées · une ligne par série");
  const input=el("textarea");input.name="ex-"+index;input.rows=2;input.maxLength=400;input.placeholder="ex. 40,8,2\n40,8,2";input.dataset.exerciseIndex=String(index);label.append(input);card.append(label);
  const hidden=el("input");hidden.type="hidden";hidden.name="ex-meta-"+index;hidden.value=JSON.stringify({id:ex.id,name:ex.name,group:ex.group,plannedSets:ex.sets,plannedReps:ex.reps,rest:ex.rest});card.append(hidden);host.append(card);
 });
 $("native-strength-session-form").dataset.week=String(week.n);$("native-strength-session-form").dataset.session=session.key;
 $("native-strength-session-form").elements.date.value=today();
}
function parseSets(raw){
 return String(raw||"").split(/\n+/).map(x=>x.trim()).filter(Boolean).map(line=>{
  const parts=line.split(/[;,x×\s]+/).filter(Boolean).map(Number);
  if(parts.length<1||parts.length>3||parts.some(v=>!Number.isFinite(v)||v<0))return null;
  const kg=parts.length===1?0:parts[0],reps=parts.length===1?parts[0]:parts[1],rir=parts.length===3?parts[2]:null;
  if(reps<=0||reps>100||kg>500||(rir!==null&&rir>10))return null;
  return {kg,reps,rir};
 });
}
function saveStrength(e){
 e.preventDefault();const form=e.currentTarget,d=new FormData(form),date=String(d.get("date")||""),duration=n(d.get("duration"),1,240),fatigue=n(d.get("fatigue"),1,10);
 if(!validDate(date)||date>today()||!duration){form.reportValidity();return}
 const items=[];let invalid=false;
 document.querySelectorAll("[data-exercise-index]").forEach(input=>{
  const sets=parseSets(input.value);if(!input.value.trim())return;
  if(!sets.length||sets.some(x=>!x)){invalid=true;return}
  const meta=JSON.parse(form.querySelector('[name="ex-meta-'+input.dataset.exerciseIndex+'"]').value);
  items.push({...meta,sets});
 });
 if(invalid){$("native-forge-program-summary").textContent="Format invalide. Chaque ligne doit contenir répétitions (ou charge, répétitions, RIR).";return}
 if(!items.length){$("native-forge-program-summary").textContent="Renseigne au moins une série réelle avant de valider.";return}
 const rec={id:id(),sourceId:"native-strength:"+id(),source:"native",sport:"forge",recordType:"strength_session",exerciseCount:items.length,date,title:"S"+form.dataset.week+" · "+form.dataset.session+" · "+forgeData.weeks.find(x=>x.n===Number(form.dataset.week)).workouts.find(x=>x.key===form.dataset.session).title,durationMinutes:duration,fatigue,items,details:String(d.get("notes")||"").slice(0,1200),week:Number(form.dataset.week),session:form.dataset.session};
 const records=read(KEY,[]);records.push(rec);if(!write(KEY,records)){alert("Stockage local indisponible : la séance n’a pas été enregistrée.");return}
 form.reset();renderForgeProgram();alert("Séance de force enregistrée dans CORE.");
}
function nativeRecords(){const x=read(KEY,[]);return Array.isArray(x)?x:[]}
function plans(){const x=read(PLAN_KEY,[]);return Array.isArray(x)?x:[]}
const activityLinkChoices=new Map();
function populatePlanLinkSelects(){
 const planSelect=$("native-plan-link-plan"),activitySelect=$("native-plan-link-activity");if(!planSelect||!activitySelect)return;
 const priorPlan=planSelect.value,priorActivity=activitySelect.value;planSelect.replaceChildren(el("option","","Choisir un créneau"));
 plans().filter(p=>p.status!=="Annulée").forEach(p=>{const o=el("option","",p.date+" · "+p.title+(p.goalName?" · "+p.goalName:""));o.value=p.id;planSelect.append(o)});
 activitySelect.replaceChildren(el("option","","Choisir une activité"));activityLinkChoices.clear();
 nativeRecords().filter(x=>x&&x.sport==="sillage"&&validDate(x.date)).forEach(x=>{const key="native:"+x.id,choice={key,kind:"native",id:x.id,sourceId:x.sourceId,title:x.title,date:x.date,distanceKm:x.distanceKm,durationMinutes:x.durationMinutes};activityLinkChoices.set(key,choice);const o=el("option","",x.date+" · "+x.title+(x.distanceKm?" · "+x.distanceKm+" km":""));o.value=key;activitySelect.append(o)});
 const snapshot=window.CORETrainingSnapshot||{},model=window.CORETrainingModel;
 if(model){model.normalizeActivities(snapshot.activities||[]).filter(x=>(x.sourceKey||x.id)&&/run|course|trail|foot|jog/i.test(String(x.sport||"")+" "+String(x.title||""))&&validDate(String(x.date||"").slice(0,10))).forEach(x=>{const sourceKey=x.sourceKey||x.id,key="core:"+sourceKey;if(activityLinkChoices.has(key))return;const date=String(x.date).slice(0,10),choice={key,kind:"core",id:x.id,sourceId:sourceKey,title:x.title,date,distanceKm:x.distanceKm,durationMinutes:x.durationMinutes,source:x.source};activityLinkChoices.set(key,choice);const o=el("option","",date+" · "+x.title+(x.distanceKm?" · "+x.distanceKm+" km":"")+" · CORE");o.value=key;activitySelect.append(o)})}
 if([...planSelect.options].some(o=>o.value===priorPlan))planSelect.value=priorPlan;
 if([...activitySelect.options].some(o=>o.value===priorActivity))activitySelect.value=priorActivity;
}
function submitPlanLink(e){
 e.preventDefault();populatePlanLinkSelects();const form=e.currentTarget,planId=form.elements.planId.value,activityId=form.elements.activityId.value,all=plans(),p=all.find(x=>x.id===planId),activity=activityLinkChoices.get(activityId);
 if(!p||!activity){$("native-plan-link-status").textContent="Choisis un créneau et une activité valide.";return}
 const duplicate=all.find(x=>x.id!==p.id&&x.linkedActivity?.key===activity.key);
 if(duplicate&&!confirm("Cette activité est déjà associée à un autre créneau. Associer quand même ?"))return;
 p.linkedActivity={...activity,linkedAt:new Date().toISOString()};p.status="Réalisée";p.completedAt=activity.date?activity.date+"T12:00:00":new Date().toISOString();
 if(!write(PLAN_KEY,all)){$("native-plan-link-status").textContent="Stockage local indisponible.";return}
 $("native-plan-link-status").textContent="Association enregistrée. L’activité réelle reste dans sa source d’origine.";renderPlans();
}
function renderPlans(){
 const host=$("native-plan-list");host.replaceChildren();const rows=plans().slice().sort((a,b)=>a.date.localeCompare(b.date));$("native-plan-count").textContent=rows.length+" créneau"+(rows.length>1?"s":"");
 const query=String($("native-plan-filter")?.value||"").trim().toLowerCase();
 const filtered=rows.filter(p=>[p.title,p.date,p.goalName,p.phase,p.type,p.status].join(" ").toLowerCase().includes(query));
 const shown=filtered.slice(0,80);
 if(!rows.length){host.append(el("p","native-empty","Aucun créneau. Tu peux importer le plan source ou ajouter une séance."));return}
 if(!filtered.length){host.append(el("p","native-empty","Aucun créneau ne correspond à ce filtre."));return}
 shown.forEach(p=>{
  const card=el("article","native-record"),top=el("div","native-record-top");top.append(el("strong","",p.title),el("time","",new Date(p.date+"T12:00:00").toLocaleDateString("fr-FR",{day:"numeric",month:"short",year:"numeric"})));card.append(top);
  const metrics=[p.type||"course",p.minutes?p.minutes+" min":"",p.distanceKm?p.distanceKm+" km":(p.distanceTarget?p.distanceTarget+" km cible":""),p.status||"Prévue"].filter(Boolean).join(" · ");
  card.append(el("p","native-record-meta",metrics));if(p.goalName)card.append(el("p","native-record-meta",p.goalName+(p.phase?" · "+p.phase:"")));if(p.note)card.append(el("p","native-record-details",p.note));if(p.linkedActivity){const linked=p.linkedActivity,actual=[linked.date,linked.distanceKm!=null?linked.distanceKm+" km":"",linked.durationMinutes?linked.durationMinutes+" min":""].filter(Boolean).join(" · ");card.append(el("p","native-record-meta","Activité liée · "+linked.title+(actual?" · "+actual:"")+" · "+linked.kind.toUpperCase()));const unlink=el("button","secondary-button","Dissocier l’activité");unlink.type="button";unlink.dataset.planUnlink=p.id;card.append(unlink)}
  const actions=el("div","native-record-actions"),toggle=el("button","secondary-button",p.status==="Réalisée"?"Remettre à prévoir":"Marquer réalisée");toggle.type="button";toggle.dataset.planToggle=p.id;actions.append(toggle);
  const remove=el("button","secondary-button","Annuler le créneau");remove.type="button";remove.dataset.planCancel=p.id;actions.append(remove);card.append(actions);host.append(card);
 });
 if(filtered.length>shown.length)host.append(el("small","note",shown.length+" affichés sur "+filtered.length+" résultats. Affine le filtre pour consulter les autres."));
 host.querySelectorAll("[data-plan-unlink]").forEach(b=>b.addEventListener("click",()=>{const all=plans(),p=all.find(x=>x.id===b.dataset.planUnlink);if(!p)return;delete p.linkedActivity;if(!write(PLAN_KEY,all)){$("native-plan-link-status").textContent="Stockage local indisponible : la dissociation n’a pas été enregistrée.";return}renderPlans()}));
 populatePlanLinkSelects();
 host.querySelectorAll("[data-plan-toggle]").forEach(b=>b.addEventListener("click",()=>{const all=plans(),p=all.find(x=>x.id===b.dataset.planToggle);if(!p)return;if(p.status==="Réalisée"){p.status="Prévue";p.completedAt=null;delete p.linkedActivity}else{p.status="Réalisée";p.completedAt=new Date().toISOString()}if(!write(PLAN_KEY,all)){$("native-plan-link-status").textContent="Stockage local indisponible : le statut n’a pas été modifié.";return}renderPlans()}));
 host.querySelectorAll("[data-plan-cancel]").forEach(b=>b.addEventListener("click",()=>{const all=plans(),p=all.find(x=>x.id===b.dataset.planCancel);if(!p)return;p.status="Annulée";if(!write(PLAN_KEY,all)){$("native-plan-link-status").textContent="Stockage local indisponible : l’annulation n’a pas été enregistrée.";return}renderPlans()}));
}
function importRunPlan(){
 if(!sillageData?.sessions){$("native-plan-import-status").textContent="Le plan source n’a pas pu être chargé.";return}
 const all=plans(),known=new Set(all.map(x=>x.sourceId||x.id));let added=0;
 sillageData.sessions.forEach(x=>{const sourceId="sillage-base:"+x.id;if(known.has(sourceId))return;all.push({...x,id:id(),sourceId,source:"legacy-plan",status:"Prévue"});known.add(sourceId);added++});
 const old=read("sillage-v1",{}),edits=old.edits||{};
 Object.entries(edits).forEach(([key,e])=>{if(!e||!e.status||!e.date)return;const p=all.find(x=>x.id===key||x.sourceId==="sillage-base:"+key);if(!p)return;Object.assign(p,{date:validDate(e.date)?e.date:p.date,title:e.title||p.title,minutes:n(e.minutes,0,600)??p.minutes,distanceKm:n(e.km,0,250)??p.distanceKm,note:e.note||p.note,status:e.status,completedAt:e.completedAt||null});});
 if(!write(PLAN_KEY,all)){$("native-plan-import-status").textContent="Stockage local indisponible.";return}
 migrateGoals();$("native-plan-import-status").textContent=added+" créneau(x) importé(s) · "+Object.keys(edits).length+" modification(s) legacy appliquée(s) · objectifs et records legacy copiés quand leur format est reconnu. Les archives source restent intactes.";renderPlans();
}
function addPlan(e){e.preventDefault();const f=e.currentTarget,d=new FormData(f),date=String(d.get("date")||""),title=String(d.get("title")||"").trim(),minutes=d.get("duration")===""?null:n(d.get("duration"),0,600),distance=d.get("distance")===""?null:n(d.get("distance"),0,250);
 if(!validDate(date)||!title){f.reportValidity();return}
 const all=plans();all.push({id:id(),sourceId:"native-plan:"+id(),source:"native",date,title,type:String(d.get("type")||"run"),minutes,distanceKm:distance,note:String(d.get("note")||"").slice(0,1200),status:"Prévue"});
 if(!write(PLAN_KEY,all)){alert("Stockage local indisponible.");return}f.reset();f.elements.date.value=today();renderPlans();
}
function goalsDb(){const raw=read(GOAL_KEY,{goals:[],records:[],legacyImports:[]});const x=raw&&typeof raw==="object"&&!Array.isArray(raw)?raw:{goals:[],records:[],legacyImports:[]};x.goals=Array.isArray(x.goals)?x.goals:[];x.records=Array.isArray(x.records)?x.records:[];x.legacyImports=Array.isArray(x.legacyImports)?x.legacyImports:[];return x}
function renderGoals(){
 const db=goalsDb(),gh=$("native-goals-list"),rh=$("native-records-list"),bestHost=$("native-strength-best");gh.replaceChildren();rh.replaceChildren();bestHost.replaceChildren();
 db.goals.forEach(g=>{const card=el("article","native-record");card.append(el("strong","",g.title),el("p","native-record-meta","Cible "+g.target+" "+g.unit+(g.date?" · échéance "+g.date:"")));gh.append(card)});
 if(!db.goals.length)gh.append(el("p","native-empty","Aucun objectif natif. Les objectifs historiques seront importés depuis les archives détectées."));
 db.records.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,60).forEach(r=>{const card=el("article","native-record");card.append(el("strong","",r.title),el("p","native-record-meta",r.value+" "+r.unit+" · "+r.date+" · "+r.source));rh.append(card)});
 if(!db.records.length)rh.append(el("p","native-empty","Aucun résultat enregistré."));
 const best=new Map();nativeRecords().filter(x=>x&&x.sport==="forge"&&Array.isArray(x.items)).forEach(session=>(session.items||[]).forEach(item=>(item.sets||[]).forEach(set=>{
  const name=String(item.name||item.id||"Exercice"),row=best.get(name)||{name,maxKg:null,maxReps:null,date:session.date};
  if(Number.isFinite(set.kg)&&(row.maxKg===null||set.kg>row.maxKg)){row.maxKg=set.kg;row.loadDate=session.date}
  if(Number.isFinite(set.reps)&&(row.maxReps===null||set.reps>row.maxReps)){row.maxReps=set.reps;row.repsDate=session.date}
  best.set(name,row);
 })));
 if(!best.size)bestHost.append(el("p","native-empty","Les meilleures séries apparaîtront après l’enregistrement ou la copie de séances avec leurs séries."));
 [...best.values()].sort((a,b)=>a.name.localeCompare(b.name)).forEach(x=>{const card=el("article","native-record");card.append(el("strong","",x.name));const bits=[];if(x.maxKg!==null)bits.push("charge maximale saisie : "+x.maxKg+" kg ("+(x.loadDate||"date non renseignée")+")");if(x.maxReps!==null)bits.push("meilleure série en répétitions : "+x.maxReps+" ("+(x.repsDate||"date non renseignée")+")");card.append(el("p","native-record-meta",bits.join(" · ")||"Aucune mesure"));bestHost.append(card)});
 if(db.legacyImports.length){const card=el("article","native-record");card.append(el("strong","","Éléments d’objectifs legacy conservés"),el("p","native-record-meta",db.legacyImports.map(x=>x.sourceKey).join(" · ")));gh.append(card)}
}
function addGoal(e){e.preventDefault();const d=new FormData(e.currentTarget),title=String(d.get("title")||"").trim(),target=n(d.get("target"),0.01,100000);if(!title||!target)return;const db=goalsDb();db.goals.push({id:id(),title,target,unit:String(d.get("unit")||"").trim(),date:validDate(String(d.get("date")||""))?String(d.get("date")):null,sport:String(d.get("sport")||"hybrid"),source:"native"});if(!write(GOAL_KEY,db)){alert("Stockage local indisponible.");return}e.currentTarget.reset();renderGoals()}
function addRecord(e){e.preventDefault();const d=new FormData(e.currentTarget),title=String(d.get("title")||"").trim(),value=n(d.get("value"),0.01,100000),date=String(d.get("date")||"");if(!title||!value||!validDate(date)||date>today())return;const db=goalsDb();db.records.push({id:id(),title,value,unit:String(d.get("unit")||"").trim(),date,source:String(d.get("source")||"Déclaré")});if(!write(GOAL_KEY,db)){alert("Stockage local indisponible.");return}e.currentTarget.reset();e.currentTarget.elements.date.value=today();renderGoals()}
function migrateLegacyCheckins(){
 const rows=recoveries(),known=new Set(rows.map(x=>x.sourceId).filter(Boolean)),prefix="training-page-hybrid-checkin-";let added=0;
 for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(!key||!key.startsWith(prefix))continue;const date=key.slice(prefix.length);if(!validDate(date))continue;const raw=read(key,null),check=raw?.checkin;if(!check||typeof check!=="object"||known.has("legacy-hybrid-checkin:"+date))continue;
 const saved={id:id(),sourceId:"legacy-hybrid-checkin:"+date,source:"legacy",date,legacyCheckin:{at:check.at||null,energy:n(check.energy,0,10),fatigue:n(check.fatigue,0,10),soreness:n(check.soreness,0,10),mood:n(check.mood,0,10),sleep:n(check.sleep,0,10),workLoad:n(check.workLoad,0,10),pain:check.pain&&typeof check.pain==="object"?{present:!!check.pain.present,worsening:!!check.pain.worsening,alteredMovement:!!check.pain.alteredMovement,severe:!!check.pain.severe,swelling:!!check.pain.swelling,cannotBearWeight:!!check.pain.cannotBearWeight}:null,sick:typeof check.sick==="boolean"?check.sick:null,concerningSymptoms:typeof check.concerningSymptoms==="boolean"?check.concerningSymptoms:null}};
 rows.push(saved);known.add(saved.sourceId);added++;
 }
 if(added&&!write(REC_KEY,rows))return 0;if(added)renderRecovery();return added;
}
function migrateGoals(){
 const db=goalsDb(),forge=read("forge-v2-2026",{}),hybrid=read("training-page-hybrid-goals-v1",null),sillage=read("sillage-v1",{});
 const addGoal=(sourceId,title,target,unit,date,sport)=>{if(!title||!Number.isFinite(Number(target))||Number(target)<=0||db.goals.some(x=>x.sourceId===sourceId))return;db.goals.push({id:id(),sourceId,title:String(title).slice(0,100),target:Number(target),unit:String(unit||"").slice(0,20),date:validDate(date)?date:null,sport:sport||"hybrid",source:"legacy"})};
 const addResult=(sourceId,title,value,unit,date,source)=>{if(!title||!Number.isFinite(Number(value))||Number(value)<=0||!validDate(date)||db.records.some(x=>x.sourceId===sourceId))return;db.records.push({id:id(),sourceId,title:String(title).slice(0,100),value:Number(value),unit:String(unit||"").slice(0,20),date,source:String(source||"Déclaré")})};
 const labels={pullups:["Tractions strictes","rép."],bench:["Développé couché","kg"],squat:["Squat","kg"],dead:["Soulevé de terre","kg"],pushups:["Pompes","rép."],dips:["Dips","rép."],burpees:["Burpees en 1 minute","rép."],plank:["Gainage ventral","s"]};
 const targets=forgeData?.targets||[];
 Object.entries(forge.program?.goals||{}).forEach(([key,value])=>{const target=targets.find(x=>x.key===key),label=labels[key]||[target?.title||key,target?.unit||""];addGoal("legacy:forge-target:"+key,label[0],value,label[1],null,"forge")});
 Object.entries(forge.program?.bodyGoals||{}).forEach(([key,value])=>{const label=labels[key]||[key,"rép."];addGoal("legacy:forge-body-target:"+key,label[0],value,label[1],null,"forge")});
 Object.values(forge.bodyweightTests||{}).filter(r=>r&&!r.deleted).forEach((r,index)=>{const label=labels[r.exercise]||[r.exercise||"Test FORGE",""];addResult("legacy:forge-body-record:"+String(r.id||r.exercise)+":"+String(r.date||"")+":"+index,label[0],r.value,label[1],r.date,r.source||"Entraînement")});
 Object.entries(forge.flex?.goals||{}).forEach(([key,value])=>{const val=typeof value==="object"?value.target??value.goal:value;const label=labels[key]||[key,""];addGoal("legacy:forge-flex-goal:"+key,label[0],val,label[1],null,"forge")});
 if(hybrid&&typeof hybrid==="object"){
  Object.entries(hybrid.targets||{}).forEach(([key,value])=>addGoal("legacy:hybrid-target:"+key,key,value,"",hybrid.competitionDate,"hybrid"));
  (Array.isArray(hybrid.records)?hybrid.records:[]).forEach((r,index)=>{const label=labels[r.id]||[r.id,""];addResult("legacy:hybrid-record:"+r.id+":"+r.date+":"+index,label[0],r.value,label[1],r.date,r.source)});
  if(hybrid.competition)addGoal("legacy:hybrid-competition",hybrid.competition,hybrid.targets?.competitionDistance||null,"km",hybrid.competitionDate,"sillage");
 }
 if(sillage.program?.goal?.name)addGoal("legacy:sillage-goal",sillage.program.goal.name,sillage.program.goal.distance,"km",sillage.program.goal.date,"sillage");
 const sources=[["FORGE records",forge.flex?.records||{}],["FORGE objectifs flex",forge.flex?.goals||{}],["Objectifs hybrides",hybrid],["SILLAGE objectif",sillage.program?.goal||{}]];
 const known=new Set(db.legacyImports.map(x=>x.sourceKey));
 sources.forEach(([label,value])=>{if(value&&typeof value==="object"&&!known.has(label)){db.legacyImports.push({sourceKey:label,importedAt:new Date().toISOString(),dataKeys:Array.isArray(value)?String(value.length)+" éléments":Object.keys(value).slice(0,40)})}});
 if(!write(GOAL_KEY,db))return false;const importedCheckins=migrateLegacyCheckins();renderGoals();if(importedCheckins)$("native-recovery-advice").textContent=importedCheckins+" check-in(s) legacy copiés. Les scores sommeil 0–10 sont conservés comme scores, pas convertis en heures.";return true;
}
function recoveries(){const x=read(REC_KEY,[]);return Array.isArray(x)?x:[]}
function renderRecovery(){
 const host=$("native-recovery-list"),rows=recoveries().slice().sort((a,b)=>b.date.localeCompare(a.date));host.replaceChildren();
 rows.slice(0,40).forEach(r=>{
  const card=el("article","native-record");card.append(el("strong","",r.date+(r.legacyCheckin?" · Check-in legacy":" · Check-in CORE")));
  if(r.legacyCheckin){const x=r.legacyCheckin,meta=["Sommeil "+(x.sleep??"—")+"/10","Énergie "+(x.energy??"—")+"/10","Fatigue "+(x.fatigue??"—")+"/10","Courbatures "+(x.soreness??"—")+"/10","Humeur "+(x.mood??"—")+"/10","Charge "+(x.workLoad??"—")+"/10","Douleur "+(x.pain?.present?"oui":"non / non renseignée")].join(" · ");card.append(el("p","native-record-meta","Échelle legacy 0–10 · "+meta));if(x.sick||x.concerningSymptoms)card.append(el("p","native-record-details","Maladie ou symptômes préoccupants déclarés dans la source legacy."));}
  else{card.append(el("p","native-record-meta",["Sommeil "+(r.sleep??"—")+" h","Énergie "+(r.energy??"—")+"/10","Fatigue "+(r.fatigue??"—")+"/10","Courbatures "+(r.soreness??"—")+"/10","Douleur "+(r.pain==="yes"?"oui":r.pain==="no"?"non":"non renseignée")].join(" · ")));if(r.notes)card.append(el("p","native-record-details",r.notes));}
  host.append(card);
 });
 if(!rows.length)host.append(el("p","native-empty","Aucun check-in natif ou migré."));
 const latest=rows.find(x=>!x.legacyCheckin),advice=$("native-recovery-advice");advice.replaceChildren();
 if(!latest){advice.textContent=rows.length?"Les check-ins legacy sont conservés à leur échelle d’origine. Ajoute un check-in CORE en heures de sommeil pour obtenir les repères natifs.":"Renseigne ton check-in pour afficher les repères.";return}
 let flags=[];if(latest.pain==="yes")flags.push("Douleur déclarée : évite le mouvement déclencheur et réévalue.");if(latest.fatigue>=7)flags.push("Fatigue élevée : envisage repos ou séance très allégée.");if(latest.sleep!==null&&latest.sleep<6)flags.push("Sommeil court : ne force pas l’intensité.");if(latest.energy!==null&&latest.energy<=3)flags.push("Énergie basse : privilégie une séance réduite ou le repos.");if(latest.soreness>=7)flags.push("Courbatures marquées : privilégie récupération et mobilité indolore.");
 advice.append(el("strong","",flags.length?"Repères prudents":"Check-in sans signal fort déclaré"));advice.append(el("p","",flags.join(" ")||"Ces réponses ne signalent pas de facteur défavorable majeur selon ces seuils simples. Ce n’est pas une mesure Garmin ni un diagnostic."));
}
function saveRecovery(e){e.preventDefault();const d=new FormData(e.currentTarget),date=String(d.get("date")||"");if(!validDate(date)||date>today())return;const row={id:id(),date,sleep:n(d.get("sleep"),0,24),energy:n(d.get("energy"),1,10),fatigue:n(d.get("fatigue"),1,10),soreness:n(d.get("soreness"),0,10),pain:String(d.get("pain")||""),notes:String(d.get("notes")||"").slice(0,800)};const rows=recoveries().filter(x=>x.date!==date||x.source==="legacy"||x.legacyCheckin);rows.push(row);if(!write(REC_KEY,rows)){alert("Stockage local indisponible.");return}e.currentTarget.reset();e.currentTarget.elements.date.value=today();renderRecovery()}
function init(){
 nav();$("native-strength-session-form").addEventListener("submit",saveStrength);$("native-import-sillage-plan").addEventListener("click",importRunPlan);$("native-run-plan-form").addEventListener("submit",addPlan);$("native-plan-link-form").addEventListener("submit",submitPlanLink);$("native-plan-link-plan").addEventListener("focus",populatePlanLinkSelects);$("native-plan-link-activity").addEventListener("focus",populatePlanLinkSelects);$("native-goal-form").addEventListener("submit",addGoal);$("native-record-form").addEventListener("submit",addRecord);$("native-recovery-form").addEventListener("submit",saveRecovery);
 $("native-goal-form").elements.date.value="";$("native-record-form").elements.date.value=today();$("native-recovery-form").elements.date.value=today();
 Promise.all([fetch("./core-native-forge-program.json").then(r=>r.ok?r.json():Promise.reject()),fetch("./core-native-sillage-plan.json").then(r=>r.ok?r.json():Promise.reject())]).then(([f,s])=>{forgeData=f;sillageData=s;fillWeeks();renderForgeProgram();}).catch(()=>{$("native-forge-program-summary").textContent="Les données du programme ne sont pas disponibles hors connexion. Réessaie après chargement de CORE."});
 $("native-plan-filter")?.addEventListener("input",renderPlans);renderPlans();renderGoals();renderRecovery();
 $("native-migrate-legacy")?.addEventListener("click",()=>{setTimeout(()=>{migrateGoals();},0)});
}
window.addEventListener("core-native-cloud-sync-complete",()=>{populatePlanLinkSelects();renderPlans();renderGoals();renderRecovery();});
document.addEventListener("DOMContentLoaded",init,{once:true});
})();