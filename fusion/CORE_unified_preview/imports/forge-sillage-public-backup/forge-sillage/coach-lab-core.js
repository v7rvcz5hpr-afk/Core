(function(root){const api=(function core(){
'use strict';
const num=(x,min,max)=>x!==null&&x!==undefined&&x!==''&&typeof x!=='boolean'&&Number.isFinite(Number(x))&&Number(x)>=min&&Number(x)<=max?Number(x):null;
const day=x=>{if(typeof x!=='string'||!x)return '';if(/^\d{4}-\d{2}-\d{2}$/.test(x))return x;const d=new Date(x);return Number.isFinite(+d)?new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(d):''};
const shift=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const today=()=>day(new Date().toISOString());
const list=x=>Array.isArray(x)?x:[];
const key=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
function rows(f={},r={},plan=[],reviews={}){
 const out=[],seen=new Set(),linked=new Set(),plans=new Map(list(plan).filter(x=>x?.id).map(x=>[String(x.id),x]));
 for(const a of list(r.logs)){
  if(a?.type!=='course'||a.id==null||seen.has(String(a.id))||!day(a.date))continue;
  seen.add(String(a.id));const pid=r.links?.[a.id];if(pid!=null)linked.add(String(pid));
  const p=plans.get(String(pid)),edit=r.edits?.[pid],id='run:'+a.id;
  out.push({id,sport:'run',date:day(a.date),title:a.title||'Sortie importée',source:'Import / journal course',km:num(a.km,.01,500),minutes:num(a.minutes,1,1440),planned:num(edit?.minutes??p?.minutes,1,1440),review:reviews[id]||{}});
 }
 for(const [id,e] of Object.entries(r.edits||{})){
  const p=plans.get(id)||{},date=day(e?.completedAt)||day(e?.date)||day(p.date);if(e?.status!=='Réalisée'||linked.has(id)||!date||/repos|^marche\s/i.test(e.title||p.title||''))continue;
  out.push({id:'manual:'+id,sport:'run',date,title:e.title||p.title||'Course validée',source:'Validation manuelle',minutes:null,km:null,planned:num(e.minutes??p.minutes,1,1440),review:reviews['manual:'+id]||{}});
 }
 for(const [id,s] of Object.entries(f.sessions||{})){
  const date=day(s?.completedAt)||day(s?.date);if(!s?.completed||!date)continue;
  const items=list(s.items).map(i=>({name:String(i?.name||i?.id||''),sets:list(i?.sets).filter(v=>v&&v.done!==false&&v.completed!==false).map(v=>({kg:num(v.kg,0,1000),reps:num(v.reps,1,500)})).filter(v=>v.reps!==null)})).filter(i=>i.name&&i.sets.length);
  out.push({id:'force:'+id,sport:'force',date,title:s.title||s.name||'Musculation',source:'Journal FORGE',venue:s.venue||'',minutes:num(s.actualMinutes??s.durationMinutes,1,1440),planned:null,items,review:reviews['force:'+id]||{}});
 }
 return out.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
}
function measured(s){const v=s.review||{};const minutes=s.minutes??num(v.minutes,1,1440),rpe=num(v.rpe,0,10),pain=['yes','no'].includes(v.pain)?v.pain:null,completion=['full','partial','modified'].includes(v.completion)?v.completion:null,rir=num(v.rir,0,10),goal=['easy','quality','long','recovery','strength','endurance'].includes(v.goal)?v.goal:null;return{minutes,rpe,pain,completion,rir,goal,load:minutes!==null&&rpe!==null?Math.round(minutes*rpe):null}}
function strength(s,history){const items=list(s.items),sets=items.flatMap(i=>i.sets),tonnage=sets.filter(x=>x.kg!==null&&x.kg>0).reduce((a,x)=>a+x.kg*x.reps,0);const trends=[];
 for(const i of items){const best=x=>x.sets.filter(z=>z.kg!==null&&z.kg>0&&z.reps<=10).reduce((max,z)=>Math.max(max,z.reps===1?z.kg:z.kg*(1+z.reps/30)),0);const cur=best(i);if(!cur||!s.venue)continue;const old=history.find(x=>x.sport==='force'&&x.date<s.date&&x.venue===s.venue&&list(x.items).some(j=>key(j.name)===key(i.name)&&best(j)>0));if(old){const prev=best(old.items.find(j=>key(j.name)===key(i.name)&&best(j)>0));trends.push({name:i.name,delta:Math.round((cur-prev)*10)/10,previous:old.date});}}
 return{sets:sets.length,tonnage:tonnage||null,trends};
}
function assess(s,history=[]){const m=measured(s),evidence=[],missing=[],warnings=[];
 if(m.minutes===null)missing.push('durée réelle');if(m.rpe===null)missing.push('effort ressenti');if(m.pain===null)missing.push('douleur');if(!m.completion)missing.push('réalisation');if(!m.goal)missing.push('objectif de séance');
 if(m.load!==null)evidence.push('Charge interne : '+m.load+' UA (durée × RPE).');
 if(s.sport==='run'){
 if(s.km!==null&&s.minutes!==null){const sec=Math.round(s.minutes*60/s.km);evidence.push(s.km.toLocaleString('fr-FR')+' km · '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')+'/km.');}
 if(s.planned!==null&&m.minutes!==null){const ratio=Math.round(m.minutes/s.planned*100);evidence.push('Durée : '+ratio+' % du prévu (sans juger l’allure).');if(ratio>120)warnings.push('Durée supérieure de plus de 20 % au prévu.');}
 if(m.goal==='easy'&&m.rpe!==null&&m.rpe>4)warnings.push('Effort supérieur au repère d’une endurance facile (RPE 2–4).');
 if(m.goal==='recovery'&&m.rpe!==null&&m.rpe>3)warnings.push('Effort élevé pour une récupération.');
 }else{const a=strength(s,history);if(a.sets)evidence.push(a.sets+' séries renseignées.');if(a.tonnage!==null)evidence.push('Tonnage externe renseigné : '+Math.round(a.tonnage)+' kg (hors poids du corps).');for(const t of a.trends.slice(0,3))evidence.push(t.name+' : e1RM estimé '+(t.delta>=0?'+':'')+t.delta+' kg vs '+t.previous+' (même exercice et lieu ; estimation).');if(m.rir===null)missing.push('répétitions en réserve');else if(m.rir<1)warnings.push('Séries proches de l’échec : ne pas augmenter la charge automatiquement.');}
 if(m.rpe!==null&&m.rpe>=9)warnings.push('Effort très élevé : privilégier la récupération.');
 if(m.pain==='yes')return{m,evidence,missing,warnings,status:'Prudence',advice:'Suspendre les mouvements qui déclenchent la douleur ; si elle persiste, s’aggrave ou modifie la foulée, demander un avis professionnel.'};
 if(warnings.length||m.completion==='partial')return{m,evidence,missing,warnings,status:'À adapter',advice:'Prochaine séance comparable : réduire ou maintenir la difficulté, sans rattrapage. Réévaluer le ressenti.'};
 if(missing.length)return{m,evidence,missing,warnings,status:'Données incomplètes',advice:'Complète le bilan avant de décider d’une augmentation.'};
 if(m.completion==='modified')return{m,evidence,missing,warnings,status:'Adaptation validée',advice:'Conserve une variante bien tolérée ; pas de progression automatique.'};
 return{m,evidence,missing,warnings,status:'Séance cohérente',advice:'Maintenir la prescription ; une progression nécessite plusieurs séances comparables et une récupération favorable.'};
}
function summary(rows,date){const span=(start,end)=>{const a=rows.filter(x=>x.date>=start&&x.date<=end),loads=a.map(measured).filter(x=>x.load!==null);return{n:a.length,known:loads.length,load:loads.length?loads.reduce((s,x)=>s+x.load,0):null,km:a.filter(x=>x.sport==='run'&&x.km!==null).reduce((s,x)=>s+x.km,0),runs:a.filter(x=>x.sport==='run').length,forces:a.filter(x=>x.sport==='force').length}};return{current:span(shift(date,-6),date),previous:span(shift(date,-13),shift(date,-7)),recent:rows.filter(x=>x.date>=shift(date,-1)&&x.date<=date)}}
function decide(rows,date,check={},level=''){
 const sum=summary(rows,date),fatigue=num(check.fatigue,0,10),sleep=num(check.sleep,0,24),pain=check.pain;const recent=sum.recent.map(measured);const last=rows.find(x=>x.date<=date);
 const hard=recent.some(x=>x.rpe!==null&&x.rpe>=8)||sum.recent.some(x=>x.sport==='run'&&x.km!==null&&x.km>=20);
 const reasons=[];let tone='maintain';
 if(pain==='yes'||recent.some(x=>x.pain==='yes')){tone='stop';reasons.push('Douleur signalée dans le bilan ou une séance des dernières 48 h.');}
 else if(pain!=='no'||fatigue===null||sleep===null){tone='unknown';reasons.push('Bilan de forme incomplet : douleur, fatigue et sommeil nécessaires.');}
 else if(fatigue>=7||sleep<6||hard||/insuffisant|prudence|repos|allég/i.test(level)||date<'2026-12-07'){tone='easy';if(fatigue>=7)reasons.push('Fatigue élevée.');if(sleep<6)reasons.push('Sommeil court.');if(hard)reasons.push('Effort élevé ou sortie longue sur les deux derniers jours.');if(/insuffisant|prudence|repos|allég/i.test(level))reasons.push('Le coach de récupération recommande la prudence.');if(date<'2026-12-07')reasons.push('Phase de récupération post-ultra.');}
 else if(last&&assess(last,rows).status==='À adapter'){tone='easy';reasons.push('Dernière séance à adapter.');}
 else if(fatigue>=5||sleep<7){tone='maintain';reasons.push('Récupération intermédiaire : conserver la difficulté.');}
 else if(sum.current.n<2||sum.current.known!==sum.current.n){tone='maintain';reasons.push('Historique de charge incomplet : pas d’augmentation fiable.');}
 else{tone='maintain';reasons.push('Bilan favorable ; vérifier deux séances comparables avant de progresser.');}
 if(!reasons.length)reasons.push('Maintenir le plan.');
 const advice={stop:['Éviter les exercices douloureux.','Pas de course douloureuse ; avis professionnel si persistance.'],unknown:['Ne pas augmenter les charges ; compléter le bilan.','Pas d’intensité supplémentaire sans bilan.'],easy:['Réduire le volume de 20–30 % si séance indolore ; éviter l’échec et les jambes lourdes.','Remplacer la qualité par endurance facile plus courte, ou repos.'],maintain:['Maintenir les charges et les séries prévues.','Maintenir les durées prévues ; ne pas cumuler les efforts difficiles.']}[tone];
 return{tone,reasons,advice,sum};
}
return{num,day,today,rows,measured,assess,summary,decide};
})();if(typeof module==='object'&&module.exports)module.exports=api;else root.DuoCoachLab=api})(globalThis);