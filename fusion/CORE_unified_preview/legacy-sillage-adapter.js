/* CORE legacy SILLAGE adapter — read-only compatibility slice v1 */
(function(){
"use strict";
const KEY="sillage-v1", $=id=>document.getElementById(id);
function read(){try{const raw=localStorage.getItem(KEY);return raw?JSON.parse(raw):null;}catch(error){return {__error:error&&error.message?error.message:"storage read failed"};}}
function dateLabel(value){if(!value)return "Date inconnue";const text=String(value),d=new Date(text.length===10?text+"T12:00:00":text);return Number.isNaN(d.getTime())?"Date inconnue":d.toLocaleDateString("fr-FR",{day:"2-digit",month:"short",year:"numeric"});}
function recentEntries(db){
const logs=Array.isArray(db.logs)?db.logs:[],linked=new Set(Object.values(db.links||{}).map(String));
const edits=Object.entries(db.edits||{}).filter(([id,x])=>x&&x.status==="Réalisée"&&!linked.has(String(id))).map(([id,x])=>({entry:x,kind:"Séance réalisée",date:x.completedAt||x.date}));
const activities=logs.filter(x=>x&&x.type==="course").map(x=>({entry:x,kind:"Activité",date:x.date}));
return [...activities,...edits].filter(x=>{if(!x.date)return false;const text=String(x.date),d=new Date(text.length===10?text+"T12:00:00":text);return Number.isFinite(d.getTime());}).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
}
function render(){
const state=$("sillage-legacy-state"),summary=$("sillage-legacy-summary"),list=$("sillage-legacy-list");if(!state||!summary||!list)return;list.replaceChildren();const db=read();
if(!db){state.textContent="Aucune donnée SILLAGE locale détectée";summary.textContent="Les activités enregistrées sur un autre navigateur ou appareil ne sont pas visibles ici.";return;}
if(db.__error){state.textContent="Lecture impossible";summary.textContent="Le navigateur a refusé l’accès au stockage local.";return;}
const entries=recentEntries(db),logs=Array.isArray(db.logs)?db.logs.length:0,completed=Object.values(db.edits||{}).filter(x=>x&&x.status==="Réalisée").length;
state.textContent="Données locales trouvées · lecture seule";summary.textContent=logs+" activité"+(logs>1?"s":"")+" dans le journal · "+completed+" séance"+(completed>1?"s":"")+" marquée"+(completed>1?"s":"")+" réalisée"+(completed>1?"s":"")+".";
if(!entries.length){const empty=document.createElement("p");empty.className="legacy-empty";empty.textContent="Aucune activité datée ni séance réalisée détectée dans la structure connue.";list.append(empty);return;}
entries.slice(0,5).forEach(({entry,kind,date})=>{const row=document.createElement("div");row.className="legacy-session-row";const left=document.createElement("div"),title=document.createElement("strong"),dateNode=document.createElement("span");title.textContent=String(entry.title||entry.name||kind);dateNode.textContent=dateLabel(date);left.append(title,dateNode);const right=document.createElement("span");const mins=entry.minutes!=null?entry.minutes:entry.duration_min,km=entry.km!=null?entry.km:entry.distance_km;right.textContent=kind+(mins!=null?" · "+mins+" min":"")+(Number(km)>0?" · "+Number(km).toLocaleString("fr-FR",{maximumFractionDigits:2})+" km":"");row.append(left,right);list.append(row);});
}
document.addEventListener("DOMContentLoaded",render);const button=$("refresh-sillage-legacy");if(button)button.addEventListener("click",render);
window.addEventListener("storage",event=>{if(!event.key||event.key===KEY)render();});window.addEventListener("pageshow",render);window.addEventListener("focus",render);
})();