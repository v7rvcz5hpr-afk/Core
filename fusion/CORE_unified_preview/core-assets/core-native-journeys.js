(()=>{"use strict";
const KEY="core-native-journeys-v1";
const $=(id)=>document.getElementById(id);
const today=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const parseDate=value=>{if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;const [y,m,d]=value.split("-").map(Number),check=new Date(Date.UTC(y,m-1,d));return check.getUTCFullYear()===y&&check.getUTCMonth()===m-1&&check.getUTCDate()===d?value:null};
const num=(v,min,max)=>v!==""&&Number.isFinite(Number(v))&&Number(v)>=min&&Number(v)<=max?Number(v):null;
const read=key=>{try{return JSON.parse(localStorage.getItem(key)||"null")}catch{return null}};
const readRecords=()=>{const v=read(KEY);return Array.isArray(v)?v.filter(x=>x&&["forge","sillage"].includes(x.sport)&&parseDate(x.date)):[]};
const writeRecords=records=>{try{localStorage.setItem(KEY,JSON.stringify(records.slice(-1000)));return true}catch{return false}};
const makeId=()=>{try{return crypto.randomUUID()}catch{return "native-"+Date.now()+"-"+Math.random().toString(36).slice(2,8)}};
const text=(parent,tag,className,value)=>{const el=document.createElement(tag);if(className)el.className=className;el.textContent=String(value??"");parent.append(el);return el};
function showPanel(name){document.querySelectorAll("[data-native-panel]").forEach(panel=>panel.hidden=panel.dataset.nativePanel!==name);document.querySelectorAll("[data-native-journey]").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.nativeJourney===name)));if(name==="forge")$("native-forge-form")?.elements.date.focus({preventScroll:true});if(name==="sillage")$("native-sillage-form")?.elements.date.focus({preventScroll:true});}
function render(){
 const records=readRecords();
 for(const sport of ["forge","sillage"]){
  const host=$("native-"+sport+"-records"),count=$("native-"+sport+"-count");if(!host||!count)continue;
  host.replaceChildren();const list=records.filter(x=>x.sport===sport).sort((a,b)=>b.date.localeCompare(a.date));
  count.textContent=list.length+(sport==="forge"?" séance":" sortie")+(list.length>1?"s":"");
  if(!list.length){text(host,"p","native-empty",sport==="forge"?"Aucune séance native ou migrée pour le moment.":"Aucune sortie native ou migrée pour le moment.");continue}
  list.slice(0,60).forEach(item=>{
   const card=document.createElement("article");card.className="native-record";
   const top=document.createElement("div");top.className="native-record-top";text(top,"strong","",item.title);text(top,"time","",new Date(item.date+"T12:00:00").toLocaleDateString("fr-FR",{day:"numeric",month:"short",year:"numeric"}));card.append(top);
   const meta=[];
   if(item.sport==="forge"){if(item.durationMinutes)meta.push(item.durationMinutes+" min");if(item.exerciseCount)meta.push(item.exerciseCount+" exercices");}
   else{if(item.distanceKm)meta.push(Number(item.distanceKm).toLocaleString("fr-FR",{maximumFractionDigits:2})+" km");if(item.durationMinutes)meta.push(item.durationMinutes+" min");if(item.rpe)meta.push("RPE "+item.rpe);}
   if(item.source==="native")meta.push("Saisie CORE");else meta.push("Archive copiée");
   text(card,"p","native-record-meta",meta.join(" · "));
   if(item.details)text(card,"p","native-record-details",item.details);
   host.append(card);
  });
 }
}
document.querySelectorAll("[data-native-journey]").forEach(button=>button.addEventListener("click",()=>showPanel(button.dataset.nativeJourney)));
function handleSubmit(form,sport){
 form.addEventListener("submit",event=>{
  event.preventDefault();const data=new FormData(form),date=parseDate(String(data.get("date")||"")),title=String(data.get("title")||"").trim(),duration=num(data.get("duration"),1,sport==="forge"?360:1440),details=String(data.get("details")||"").trim();
  if(!date||!title||!duration){form.reportValidity();return}
  const record={id:makeId(),sourceId:"native:"+makeId(),source:"native",sport,date,title:title.slice(0,90),durationMinutes:duration,details:details.slice(0,sport==="forge"?1600:800)};
  if(sport==="forge"){record.exerciseCount=details?details.split(/\n+/).map(x=>x.trim()).filter(Boolean).length:0;}
  else{record.distanceKm=num(data.get("distance"),0.01,500);record.rpe=num(data.get("rpe"),1,10);if(!record.distanceKm){form.elements.distance.focus();return}}
  const records=readRecords();records.push(record);
  const status=sport==="forge"?$("native-forge-count"):$("native-sillage-count");
  if(!writeRecords(records)){status.textContent="Stockage local indisponible : la saisie n’a pas été enregistrée.";return}
  form.reset();form.elements.date.value=today();render();
  const host=sport==="forge"?$("native-forge-records"):$("native-sillage-records");host.scrollIntoView({behavior:"smooth",block:"start"});
 });
}
function migrate(){
 const status=$("native-migration-status"),records=readRecords(),known=new Set(records.map(x=>x.sourceId).filter(Boolean));let added=0,invalid=0;
 const forge=read("forge-v2-2026")||{},sillage=read("sillage-v1")||{};
 Object.entries(forge.sessions||{}).forEach(([key,row])=>{
  if(!row||row.completed!==true||!row.completedAt||!Array.isArray(row.items))return;
  const rawDate=typeof row.completedAt==="string"?row.completedAt.slice(0,10):"",date=parseDate(rawDate),sourceId="legacy:forge:"+key;
  if(!date){invalid++;return}if(known.has(sourceId))return;
  records.push({id:makeId(),sourceId,source:"legacy",sport:"forge",recordType:"strength_session",date,title:String(row.title||"FORGE · Renforcement").slice(0,90),durationMinutes:num(row.duration,1,360),exerciseCount:row.items.length,fatigue:num(row.fatigue,1,10),recovery:num(row.recovery,1,10),rpe:num(row.rpe,1,10),items:row.items.map(item=>({id:item.id,name:item.name,sets:Array.isArray(item.sets)?item.sets.map(set=>({kg:set.kg==null?null:num(set.kg,0,500),reps:num(set.reps,1,100),rir:set.rir==null?null:num(set.rir,0,10)})):[]})),details:String(row.notes||row.victory||"Séance terminée copiée depuis l’archive FORGE locale.").slice(0,1600)});known.add(sourceId);added++;
 });
 (Array.isArray(sillage.logs)?sillage.logs:[]).forEach(row=>{
  if(!row||row.type!=="course"||row.id==null||String(row.id).trim()==="")return;
  const date=parseDate(String(row.date||"")),sourceId="legacy:sillage:log:"+String(row.id);
  if(!date){invalid++;return}if(known.has(sourceId))return;
  records.push({id:makeId(),sourceId,source:"legacy",sport:"sillage",recordType:"running_activity",date,title:String(row.title||"SILLAGE · Course").slice(0,90),distanceKm:num(row.km,0.01,500),durationMinutes:num(row.minutes,1,1440),rpe:num(row.rpe,1,10),details:String(row.notes||"Course copiée depuis l’archive SILLAGE locale.").slice(0,800)});known.add(sourceId);added++;
 });
 Object.entries(sillage.edits||{}).forEach(([key,row])=>{
  if(!row||row.status!=="Réalisée"||!row.completedAt)return;
  const date=parseDate(String(row.completedAt).slice(0,10)),sourceId="legacy:sillage:edit:"+key;
  if(!date){invalid++;return}if(known.has(sourceId))return;
  records.push({id:makeId(),sourceId,source:"legacy",sport:"sillage",date,title:String(row.title||"SILLAGE · Séance réalisée").slice(0,90),durationMinutes:num(row.minutes,1,1440),details:"Séance réalisée copiée depuis l’archive SILLAGE locale."});known.add(sourceId);added++;
 });
 if(!writeRecords(records)){status.textContent="Stockage local indisponible. Aucune archive n’a été copiée.";return}
 render();status.textContent=added+" entrée(s) copiée(s) dans CORE · "+invalid+" entrée(s) écartée(s) faute de date valide. Les sources restent intactes.";
}
window.addEventListener("core-native-cloud-sync-complete",render);
document.addEventListener("DOMContentLoaded",()=>{
 const f=$("native-forge-form"),s=$("native-sillage-form");if(!f||!s)return;
 f.elements.date.value=today();s.elements.date.value=today();handleSubmit(f,"forge");handleSubmit(s,"sillage");$("native-migrate-legacy")?.addEventListener("click",migrate);render();
});
})();