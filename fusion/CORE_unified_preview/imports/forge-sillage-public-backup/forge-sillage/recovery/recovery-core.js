export const metrics=['sleepHours','sleepScore','hrv','restingHR','bodyBattery','stress','deepHours','remHours','lightHours','vo2max'];
export function day(offset=0){const s=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset);return d.toISOString().slice(0,10)}
const num=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:null;
const hours=v=>{const n=num(v,0,86400);return n===null?null:Math.round(n/360)/10};
function walk(x,fn,depth=0){if(!x||typeof x!=='object'||depth>8)return;if(Array.isArray(x)){for(const v of x)walk(v,fn,depth+1);return}fn(x);for(const v of Object.values(x))if(v&&typeof v==='object')walk(v,fn,depth+1)}
export function normalize(payload,start,end){const map=new Map();for(let d=start;d<=end;){map.set(d,{date:d,...Object.fromEntries(metrics.map(k=>[k,null]))});const n=new Date(d+'T12:00:00Z');n.setUTCDate(n.getUTCDate()+1);d=n.toISOString().slice(0,10)}
const assign=(r,k,v)=>{if(v!==null&&v!==undefined)r[k]=v};
for(const [kind,value] of Object.entries(payload)){walk(value,x=>{const r=map.get(x.calendarDate||x.date);if(!r)return;
if(kind==='sleep'){assign(r,'sleepHours',hours(x.sleepTimeSeconds));assign(r,'sleepScore',num(x.sleepScores?.overall?.value??x.overallSleepScore??x.sleepScore,0,100));assign(r,'deepHours',hours(x.deepSleepSeconds));assign(r,'remHours',hours(x.remSleepSeconds));assign(r,'lightHours',hours(x.lightSleepSeconds))}
if(kind==='hrv'){assign(r,'hrv',num(x.lastNightAvg,1,300))}
if(kind==='daily'||kind==='heart'){assign(r,'restingHR',num(x.restingHeartRate,20,220));assign(r,'bodyBattery',num(x.bodyBatteryMostRecentValue,0,100));assign(r,'stress',num(x.averageStressLevel,0,100))}
if(kind==='vo2'){assign(r,'vo2max',num(x.vo2MaxValue??x.vo2MaxPreciseValue,10,100))}
})}
return [...map.values()].map(x=>({...x}));}
export function baseline(rows,key,n=28){const v=rows.slice(-n).map(r=>r[key]).filter(Number.isFinite);return {n:v.length,mean:v.length?v.reduce((a,b)=>a+b,0)/v.length:null}}
export function advice(rows,today,check={}){const r=rows.find(x=>x.date===today)||{},prev=rows.filter(x=>x.date<today),h=baseline(prev,'hrv'),f=baseline(prev,'restingHR'),reasons=[];let severity=0;
const flag=(s,level=1)=>{reasons.push(s);severity=Math.max(severity,level)};
if(check.pain==='yes')flag('Douleur inhabituelle déclarée : éviter les efforts déclencheurs.',2);
if(Number.isFinite(check.fatigue)&&check.fatigue>=7)flag('Fatigue ressentie élevée.',2);
if(Number.isFinite(check.sleep)&&check.sleep<6)flag('Sommeil déclaré court.',1);
if(Number.isFinite(r.sleepHours)&&r.sleepHours<6)flag('Nuit Garmin de moins de 6 h.',1);
if(h.n>=7&&Number.isFinite(r.hrv)&&r.hrv<h.mean*.8)flag('VFC inférieure de plus de 20 % à ta moyenne des nuits disponibles.',1);
if(f.n>=7&&Number.isFinite(r.restingHR)&&r.restingHR>f.mean+7)flag('FC au repos supérieure de plus de 7 bpm à ta moyenne.',1);
if(Number.isFinite(r.bodyBattery)&&r.bodyBattery<25)flag('Body Battery faible au moment de la mesure.',1);
if(reasons.length>=2)severity=2;
const count=['sleepHours','hrv','restingHR'].filter(k=>Number.isFinite(r[k])).length;
if(!severity&&(count<2||h.n<7||f.n<7||check.pain!=='no'))return {level:'insuffisant',reasons:['Données ou historique insuffisants, ou douleur non renseignée.'],forge:'Conserve une séance facile si tu te sens bien ; pas de progression imposée.',sillage:'Vérifie ton ressenti avant de décider ; ne force pas.'};
return {level:severity===2?'récupération':severity===1?'alléger':'favorable sous réserve',reasons:reasons.length?reasons:['Aucun signal défavorable selon ces règles indicatives.'],forge:severity===2?'Reporter les efforts lourds ; mobilité ou repos selon le ressenti.':severity===1?'Réduire le volume, garder 3 répétitions en réserve.':'Séance prévue envisageable, sans hausse automatique.',sillage:severity===2?'Repos ou marche douce si indolore.':severity===1?'Endurance facile plutôt que fractionné.':'Séance prévue envisageable, selon le ressenti.'};}
