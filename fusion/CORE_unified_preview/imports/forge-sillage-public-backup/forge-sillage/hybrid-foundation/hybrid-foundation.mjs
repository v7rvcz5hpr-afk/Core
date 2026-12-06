// Hybrid foundation 0.1.1 — deterministic, non-medical. Manual preview.
export const VERSION="0.2.0";
const levels=["favorable","vigilance","recuperation","alerte"];
const num=(x,min,max=Infinity)=>typeof x==="number"&&Number.isFinite(x)&&x>=min&&x<=max;
const fresh=(now,then,max)=>num((Date.parse(now)-Date.parse(then))/86400000,0,max);
const run=s=>s==="route"||s==="trail";
export function sessionLoad(minutes,rpe){return num(minutes,0)&&num(rpe,0,10)?minutes*rpe:null}
export function epley(kg,reps){return num(kg,0)&&Number.isInteger(reps)&&num(reps,1,10)?(reps===1?kg:kg*(1+reps/30)):null}
export function summarize(now,activities,days){const rows=[...new Map(activities.filter(a=>fresh(now,a.start,days)).map(a=>[a.id,a])).values()];const loads=rows.map(a=>sessionLoad(a.durationMinutes,a.rpe)).filter(x=>x!==null);const distances=rows.filter(a=>run(a.sport)&&num(a.distanceKm,0)).map(a=>a.distanceKm);return {count:rows.length,knownLoadCount:loads.length,sessionLoad:loads.length?loads.reduce((a,b)=>a+b,0):null,runKm:distances.length?distances.reduce((a,b)=>a+b,0):null,longestRunKm:distances.length?Math.max(...distances):null}}
export function assess(i){
 if(!Number.isFinite(Date.parse(i.now))||!num(i.planned.minutes,0)||!(i.planned.distanceKm===null||num(i.planned.distanceKm,0)))throw Error("Entrée invalide");
 let status="favorable";const reasons=[],missing=[],positive=[];
 const raise=(s,id,message)=>{if(levels.indexOf(s)>levels.indexOf(status))status=s;reasons.push({id,message})};
 const c=i.checkin&&fresh(i.now,i.checkin.at,1)?i.checkin:null,safety=i.checkin;
 if(!c){missing.push("Bilan récent");raise("vigilance","DATA-01","Pas de bilan récent : pas d'effort intense automatiquement.")}
 if(safety?.concerningSymptoms===true||safety?.pain?.cannotBearWeight===true||safety?.pain?.swelling===true||safety?.pain?.severe===true)raise("alerte","SAFE-01","Arrêter les efforts concernés et demander une évaluation médicale adaptée ; urgence si symptômes graves.");
 if(safety?.pain?.present&&(safety.pain.alteredMovement===true||safety.pain.worsening===true))raise("recuperation","SAFE-02","Douleur en aggravation ou mouvement modifié : suspendre les efforts concernés.");
 if(c?.pain?.present)raise("vigilance","SAFE-03","Douleur déclarée : ne pas forcer.");
 if(c?.sick===true)raise("recuperation","SAFE-04","Maladie déclarée : suspendre les efforts exigeants.");
 if(c){
 for(const k of ["energy","fatigue","soreness","mood","sleep","workLoad"])if(!num(c[k],0,10))missing.push(k);
 if(!c.pain||typeof c.pain.present!=="boolean"||typeof c.sick!=="boolean"||typeof c.concerningSymptoms!=="boolean"||(c.pain.present&&["worsening","alteredMovement","severe","swelling","cannotBearWeight"].some(k=>typeof c.pain[k]!=="boolean"))){missing.push("Signaux de sécurité incomplets");raise("vigilance","DATA-02","Confirmer les signes de vigilance avant un effort exigeant.")}
 if(num(c.fatigue,0,10)&&c.fatigue>=8||num(c.energy,0,10)&&c.energy<=2||num(c.soreness,0,10)&&c.soreness>=8)raise("recuperation","REC-01","Fatigue, énergie ou courbatures très défavorables (heuristique).");
 else if(num(c.fatigue,0,10)&&c.fatigue>=6||num(c.energy,0,10)&&c.energy<=4||num(c.soreness,0,10)&&c.soreness>=6||num(c.workLoad,0,10)&&c.workLoad>=7||num(c.sleep,0,10)&&c.sleep<=3)raise("vigilance","REC-02","Ressenti ou charge professionnelle défavorable (heuristique).");
 else if(num(c.fatigue,0,10)&&num(c.energy,0,10)&&c.fatigue<=4&&c.energy>=6)positive.push("Ressenti énergie/fatigue favorable.");
 }
 const units={sleepHours:"h",hrv:"ms",restingHr:"bpm",readiness:"score"};
 const measured=k=>{const m=i.garmin[k];if(!m||m.unit!==units[k]||!fresh(i.now,m.observedAt,1.5)||!num(m.value,0)||!m.source||(k==="readiness"&&m.value>100)||(k==="sleepHours"&&m.value>24)){missing.push("Garmin : "+k);return null}return m.value};
 const sleep=measured("sleepHours"),hrv=measured("hrv"),rhr=measured("restingHr");const readiness=measured("readiness");
 if(sleep===null&&hrv===null&&rhr===null&&readiness===null&&i.historyAvailable)raise("vigilance","DATA-05","Garmin indisponible : confirmer les sensations avant un effort exigeant.");
 if(sleep!==null&&sleep<5)raise("vigilance","REC-03","Sommeil court : prudence (heuristique).");
 if(i.baseline.days>=14){if(hrv!==null&&num(i.baseline.hrv,1)&&hrv<i.baseline.hrv*.8)raise("vigilance","REC-04","VFC en retrait de la référence personnelle.");if(rhr!==null&&num(i.baseline.restingHr,1)&&rhr>i.baseline.restingHr+7)raise("vigilance","REC-05","FC repos élevée par rapport à la référence personnelle.")}
 else missing.push("Référence personnelle suffisamment documentée");
 if(missing.some(x=>["energy","fatigue","soreness","sleep"].includes(x)))raise("vigilance","DATA-03","Ressenti incomplet.");
 if(!i.historyAvailable){missing.push("Historique des activités non connecté");raise("vigilance","DATA-04","Historique non connecté : pas d'intensité automatique.")}
 const previous=i.activities.filter(a=>fresh(i.now,a.start,1.5));
 if(previous.some(a=>run(a.sport)&&a.durationMinutes>=120))raise("vigilance","LOAD-01","Sortie longue récente : éviter les efforts exigeants.");
 if(previous.some(a=>a.durationMinutes>=45&&num(a.rpe,0,10)&&a.rpe>=8))raise("vigilance","LOAD-02","Effort exigeant récent.");
 const windows=Object.fromEntries([1,3,7,14,28,30,42,90,365].map(d=>[d,summarize(i.now,i.activities,d)]));
 const longest=windows[30].longestRunKm;
 if(run(i.planned.sport)&&longest!==null&&longest>0&&i.planned.distanceKm!==null&&i.planned.distanceKm>longest*1.1)raise("vigilance","LOAD-03","Distance inhabituelle par rapport aux 30 derniers jours : repère, pas garantie de sécurité.");
 if(i.competitionDays!==null&&num(i.competitionDays,0,3)&&i.planned.intensity==="hard")raise("vigilance","RACE-01","Compétition proche : pas d'effort exigeant automatique.");
 let workout={...i.planned};
 if(c&&num(c.availableMinutes,0))workout.minutes=Math.min(workout.minutes,c.availableMinutes);
 if(status==="alerte"||status==="recuperation"||safety?.pain?.present===true)workout={sport:"repos",minutes:0,intensity:"easy",distanceKm:null};
 else if(status==="vigilance"){workout.intensity="easy";workout.minutes=Math.min(workout.minutes,["force","calisthenics"].includes(workout.sport)?30:40);workout.distanceKm=null}
 if(workout.minutes!==i.planned.minutes)workout.distanceKm=null;
 return {version:VERSION,status,confidence:missing.length?"limited":"moderate",reasons,missing,positive,workout,extra:"Aucun complément automatique.",windows,resume:status==="favorable"?"Selon les sensations.":"Réévaluer les symptômes et la tolérance avant la reprise ; avis médical si nécessaire.",medical:false}
}