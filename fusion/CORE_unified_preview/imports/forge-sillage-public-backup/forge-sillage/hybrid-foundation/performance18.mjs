// Performance Coach 18 — deterministic, advisory only, no medical diagnosis.
import {assess,epley} from './hybrid-foundation.mjs';
import {context,GOALS,recordValue,fmt,validDay,day} from './hybrid-bridge.mjs';
export const VERSION='18.0';
export const SOURCES=[
 ['FORCE-01','ACSM 2026 — prescription de renforcement','https://pubmed.ncbi.nlm.nih.gov/41843416/','Synthèse de revues ; progression individuelle. Les critères de deux séances et de RIR sont des heuristiques prudentes.'],
 ['HYBRID-01','Schumann et al. 2022 — entraînement concurrent','https://pubmed.ncbi.nlm.nih.gov/34757594/','Méta-analyse ; ne détermine pas un espacement universel pour chaque athlète.'],
 ['RUN-01','BJSM 2025 — variations de distance par séance','https://pubmed.ncbi.nlm.nih.gov/40623829/','Cohorte observationnelle ; repère, non prédiction individuelle de blessure.']];
const num=(x,min,max=Infinity)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const days=(a,b)=>(Date.parse(a+'T00:00:00Z')-Date.parse(b+'T00:00:00Z'))/86400000;
const range=(rows,date,min,max)=>rows.filter(r=>validDay(r.date)&&days(date,r.date)>=min&&days(date,r.date)<=max);
const round=x=>Math.round(x*10)/10;
const reviewOK=r=>r.review?.pain==='no'&&r.review?.completion==='full'&&num(r.review?.rpe,0,7);
export function goalProgress(id,db={},date){const g=GOALS.find(x=>x[0]===id);if(!g)return null;const lower=['5km','10km','semi'].includes(id);const achieved=(a,b)=>lower?a<=b:a>=b;
 const list=(Array.isArray(db.records)?db.records:[]).filter(r=>r.id===id&&validDay(r.date)&&r.date<=date&&recordValue(id,r.value)&&['Déclaré','Entraînement','GPS','Officiel'].includes(r.source));
 const latest=[...list].sort((a,b)=>b.date.localeCompare(a.date))[0]||null;const best=list.reduce((b,r)=>!b||achieved(r.value,b.value)?r:b,null);
 const reference=best&&(!recordValue(id,g[4])||achieved(best.value,g[4]))?{...best,origin:best.source}:recordValue(id,g[4])?{value:g[4],origin:'Référence historique déclarée',date:null}:null;
 const target=recordValue(id,db.targets?.[id])?db.targets[id]:g[3].find(v=>!reference||!achieved(reference.value,v))??g[3].at(-1);
 return {id,label:g[1],reference,latest,target,achieved:reference?achieved(reference.value,target):null,gap:reference?round(Math.max(0,lower?reference.value-target:target-reference.value)):null,format:v=>fmt(id,v)};}
export function weekly(rows,date){const all=[...new Map((rows||[]).filter(r=>r?.id&&validDay(r.date)&&r.date<=date).map(r=>[r.id,r])).values()];function block(a,b){const rr=range(all,date,a,b),runs=rr.filter(r=>r.sport==='run'),force=rr.filter(r=>r.sport==='force'),known=runs.filter(r=>num(r.km,.01,500)),loads=rr.map(r=>{const m=r.minutes??r.review?.minutes;return num(m,1,1440)&&num(r.review?.rpe,0,10)?m*r.review.rpe:null}).filter(x=>x!==null);return {count:rr.length,runs:runs.length,force:force.length,km:known.length?round(known.reduce((s,r)=>s+r.km,0)):null,kmCoverage:known.length,load:loads.length?round(loads.reduce((a,b)=>a+b,0)):null,loadCoverage:loads.length,pain:rr.filter(r=>r.review?.pain==='yes').length,hard:rr.filter(r=>num(r.review?.rpe,8,10)).length};}return {current:block(0,6),previous:block(7,13),longest:range(all,date,0,29).filter(r=>r.sport==='run'&&num(r.km,.01,500)).reduce((v,r)=>Math.max(v??0,r.km),null)}}
export function readiness(now,snapshot,rows,record,legacy={},competitionDate){const date=day(now),check=record?.checkin&&day(record.checkin.at)===date?{...record.checkin}:null,ctx=context(now,snapshot,rows,competitionDate);
 // Never let an older/less detailed form cancel a positive pain signal from the other daily form.
 let c=check;if(legacy.pain==='yes'||(num(legacy.fatigue,0,10)&&legacy.fatigue>=8)){c={...(c||{at:now}),...(legacy.pain==='yes'?{pain:{...c?.pain,present:true}}:{}),...(num(legacy.fatigue,0,10)&&legacy.fatigue>=8?{fatigue:Math.max(c?.fatigue??0,legacy.fatigue)}:{})};}
 const a=assess({now,checkin:c,planned:{sport:'route',minutes:30,intensity:'hard',distanceKm:null},...ctx});
 const recent=range(rows,date,0,1),ultra=range(rows,date,0,13).find(r=>r.sport==='run'&&num(r.km,50,500));
 const risk=a.status!=='favorable'||!ctx.garminFresh||!c||c.pain?.present!==false||!num(c.workLoad,0,6)||recent.some(r=>r.review?.pain==='yes')||!!ultra||recent.some(r=>r.sport==='run'&&((num(r.minutes,120,1440))||num(r.review?.rpe,8,10)));
 return {allow:!risk,status:a.status,reason:ultra?'Ultra récent : reprise progressive, pas de hausse automatique.':recent.some(r=>r.review?.pain==='yes')?'Douleur signalée dans une séance récente : vérifier son évolution.':risk?(a.reasons[0]?.message||'Récupération ou charge professionnelle à confirmer.'):'Bilan favorable sous réserve des sensations.',competitionDays:ctx.competitionDays};
}
export function strengthAdvice(rows,date,name,gate){const n=norm(name);const matching=range(rows,date,0,55).filter(r=>r.sport==='force'&&Array.isArray(r.items)).flatMap(r=>r.items.filter(i=>norm(i.name)===n).map(i=>({r,sets:(i.sets||[]).filter(s=>num(s.kg,0,1000)&&Number.isInteger(s.reps)&&num(s.reps,1,500))}))).filter(x=>x.sets.length).sort((a,b)=>b.r.date.localeCompare(a.r.date));
 const latest=matching[0];if(!latest)return {text:'Aucune série comparable enregistrée. Note les charges, les répétitions, le RIR et le ressenti avant de fixer une progression.',evidence:[]};
 const compare=matching.find(x=>x.r.date<latest.r.date&&latest.r.venue&&x.r.venue===latest.r.venue);
 const display=x=>x.r.date+' · '+x.sets.map(s=>s.kg+' kg × '+s.reps).join(' / ');
 const evidence=[display(latest)];if(compare)evidence.push(display(compare));
 const best=x=>Math.max(0,...x.sets.map(s=>s.kg>0?epley(s.kg,s.reps)??0:0));const est=best(latest);if(est)evidence.push('1RM estimé (Epley, ≤10 répétitions) : '+round(est)+' kg ; pas un record réel.');
 if(!gate.allow||gate.competitionDays!==null&&gate.competitionDays<=7)return {text:'Ne pas augmenter la difficulté maintenant. '+gate.reason,evidence};
 if(!compare||!reviewOK(latest.r)||!reviewOK(compare.r)||!num(latest.r.review?.rir,2,10)||!num(compare.r.review?.rir,2,10))return {text:'Maintenir ou alléger selon les sensations ; il manque deux séances distinctes, même exercice et lieu, complètes, sans douleur, avec au moins 2 répétitions en réserve déclarées.',evidence};
 const a=latest.sets,b=compare.sets;if(a.length!==b.length||!a.every((s,i)=>s.kg===b[i].kg&&s.reps>=b[i].reps))return {text:'Charges ou séries non comparables : conserver les repères actuels avant une hausse.',evidence};
 return {text:'Progression envisageable : à technique, amplitude et repos identiques, ajouter au plus une répétition sur une seule série, sans aller à l’échec. Si la plage prévue est déjà atteinte, conserver ou discuter d’un petit incrément de charge au prochain cycle. Ne pas modifier les deux variables à la fois.',evidence};
}
export function runningAdvice(rows,date,gate){const r=range(rows,date,0,41).filter(x=>x.sport==='run'&&x.review?.goal==='easy'&&num(x.km,.01,500)&&num(x.minutes,1,1440)&&num(x.review.rpe,0,4)&&x.review.pain==='no'&&x.review.completion==='full').sort((a,b)=>b.date.localeCompare(a.date));
 const a=r[0],b=a&&r.find(x=>x.date<a.date&&Math.abs(x.km/a.km-1)<=.15);const evidence=[];if(a)evidence.push(a.date+' · '+a.km+' km · '+a.minutes+' min · RPE '+a.review.rpe);if(b)evidence.push(b.date+' · '+b.km+' km · '+b.minutes+' min · RPE '+b.review.rpe);
 const pace=x=>Math.round(x.minutes*60/x.km);
 if(a&&b)evidence.push('Allure moyenne : '+Math.floor(pace(a)/60)+':'+String(pace(a)%60).padStart(2,'0')+'/km vs '+Math.floor(pace(b)/60)+':'+String(pace(b)%60).padStart(2,'0')+'/km ; relief, météo et fréquence cardiaque non comparés.');
 const w=weekly(rows,date);if(w.longest!==null)evidence.push('Sortie la plus longue documentée sur 30 jours : '+w.longest+' km.');
 if(!gate.allow)return {text:'Pas de hausse ni de fractionné supplémentaire. '+gate.reason,evidence};
 if(gate.competitionDays!==null&&gate.competitionDays<=7)return {text:'Compétition proche : ne pas chercher à gagner de forme en ajoutant de la charge.',evidence};
 if(!a||!b)return {text:'Consolider l’endurance facile et documenter deux sorties de distance proche, sans douleur, avec effort ressenti. Aucune allure recalibrée.',evidence};
 return {text:'Répéter une sortie facile comparable. Si elle reste bien tolérée, envisager une petite progression d’un seul paramètre lors du prochain cycle ; ne pas augmenter à la fois distance, relief et intensité.',evidence};
}
export function objectiveAdvice(id,goal,gate){if(!goal)return '';const next='Objectif : '+goal.label+' — '+goal.format(goal.target)+'. ';const status=goal.achieved?'Palier déjà atteint selon la référence disponible ; vérifier un test récent avant de relever la cible. ':goal.reference?'Référence : '+goal.format(goal.reference.value)+' ('+goal.reference.origin+'). ':'Pas encore de référence comparable ; réaliser un test sous-maximal en période favorable. ';
 const plans={pull:'Tractions strictes : privilégier les séries submaximales, même amplitude et prise ; répartir le volume sans chercher un maximum à chaque séance.',push:'Pompes : maintenir une amplitude standard, séries submaximales et récupération ; suivre le total de répétitions propres.',dip:'Dips : amplitude confortable et répétitions maîtrisées ; ne pas ajouter de lest et de volume ensemble.',plank:'Gainage : augmenter la qualité de maintien avant la durée, arrêter si la posture se dégrade.',burpees:'Burpees : travailler la technique et la régularité, reporter les tests maximaux en phase de trail.',bench:'Développé couché : privilégier des séries techniques, progression graduelle, pas de test maximal fréquent.',squat:'Squat : préserver les jambes avant les séances clés de course, maintenir la technique.',deadlift:'Soulevé de terre : gérer la fatigue lombaire et des jambes, éviter de cumuler avec une longue sortie exigeante.',pull5:'Tractions lestées : conserver une marge et la même amplitude.',dip5:'Dips lestés : progression graduelle, sans douleur.', '5km':'Route : premier test représentatif à programmer hors période de fatigue ou de préparation spécifique ultra.', '10km':'Route : développer progressivement le seuil et l’endurance ; ne pas fixer les allures sur un ancien record seul.',semi:'Semi : endurance et seuil, comparer les séances à conditions similaires.'};
 return next+status+(!gate.allow?'Priorité actuelle : '+gate.reason+' ': '')+(plans[id]||'');}
