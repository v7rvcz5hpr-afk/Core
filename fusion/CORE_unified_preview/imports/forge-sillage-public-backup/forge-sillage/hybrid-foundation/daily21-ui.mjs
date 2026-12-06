import {matches,parse,schedule,decide,format,VERSION} from './daily21.mjs';
import {day,readNote} from './hybrid-bridge.mjs';
import {readiness} from './performance18.mjs';
const read=(k)=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch{return {}}};
function snapshot(x={},q=''){const now=new Date().toISOString(),date=day(now),forge=read('forge-v2-2026'),running=read('sillage-v1'),runPlan=window.PLAN||[],forgeData=window.FORGE_DATA||{weeks:window.duoWeeks||[]},rows=window.DuoCoachLab?.rows(forge,running,runPlan,read('duo-coach-lab-v1').reviews||{})||[],rec=readNote(localStorage,'training-page-hybrid-checkin-'+date,null),legacy=window.Forge26?.mergeCheck(date,read('duo-coach-hub-v1').days?.[date]||{})??(read('duo-coach-hub-v1').days?.[date]||{}),goals=readNote(localStorage,'training-page-hybrid-goals-v1',{}),daily=x.dailyPrefs||{},opts=parse(q);
 const raw=rec?.checkin;const check=raw&&typeof raw.at==='string'&&Number.isFinite(Date.parse(raw.at))&&day(raw.at)===date?raw:null;
 const gate=readiness(now,window.__garminCoach12Snapshot,rows,check?rec:null,legacy,goals.competitionDate);
 const multi=window.HybridCoachML?.multi?.stats(read('hybrid-multisport-v1'),date);
 const input={date,runPlan,running,forge,forgeData,runOverlay:s=>window.Weekly20?.run(s)||s,forceOverlay:(id,done)=>window.Weekly20?.force(id,done)};
 const next=new Date(date+'T12:00:00Z');next.setUTCDate(next.getUTCDate()+1);const tomorrow=schedule({...input,date:next.toISOString().slice(0,10)});
 if(!opts.equipment&&daily.venue==='salle')opts.equipment='gym';
 const available=typeof check?.availableMinutes==='number'?check.availableMinutes:typeof daily.minutes==='number'?daily.minutes:null;
 return decide({date,schedule:schedule(input),gate,check,legacy,rows,extraDone:!!read('duo-daily-extra-v1')[date],multiToday:!!multi?.today?.length,multiPain:!!multi?.pain,multiHard:!!multi?.hard,options:opts,available,tomorrowBusy:tomorrow.runs.length+tomorrow.force.length>0||!tomorrow.runKnown||!tomorrow.forceKnown});
}
window.Daily21={version:VERSION,summary:x=>{const r=snapshot(x);return {date:r.date,title:r.main.title+(r.main.minutes?' · '+r.main.minutes+' min':''),reason:r.reason}},answer:(q,x)=>matches(q)?format(snapshot(x,q)):null};
window.dispatchEvent(new Event('daily21-ready'));

window.Daily21.proposal=(x={},q="")=>snapshot(x,q);
window.dispatchEvent(new Event("daily21-ready"));
