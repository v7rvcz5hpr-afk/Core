(function(root,factory){const api=factory();if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DuoDailyExtra=api})(globalThis,function(){
'use strict';
const shift=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
const paris=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const safeList=x=>Array.isArray(x)?x:[];
const dateOf=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}/.test(x)?x.slice(0,10):'';
function context(d,f={},r={},plan=[]){
 const runPlan=safeList(plan).filter(x=>x&&x.type==='course').map(x=>({...x,...(r.edits?.[x.id]||{})}));
 const runLogs=safeList(r.logs).filter(x=>x?.type==='course');
 const force=Object.values(f.sessions||{}).filter(x=>x?.completed);
 const runOn=day=>runPlan.some(x=>x.date===day&&Number(x.minutes)>0&&!['Annulée','Report à prévoir'].includes(x.status))||runLogs.some(x=>dateOf(x.date)===day);
 const forceOn=day=>safeList(f.calendar?.[day]).length>0||force.some(x=>dateOf(x.completedAt||x.date)===day);
 const dow=new Date(d+'T12:00:00Z').getUTCDay(),tom=shift(d,1),nextDow=(dow+1)%7;
 const dates=runPlan.map(x=>x.date).filter(Boolean).sort();const covered=day=>dates.length>0&&day>=dates[0]&&day<=dates[dates.length-1];const hasCalendar=day=>Object.prototype.hasOwnProperty.call(f.calendar||{},day);const forceScheduled=(day,k)=>forceOn(day)||(!hasCalendar(day)&&[1,3,5].includes(k));const runScheduled=(day,k)=>runOn(day)||(!covered(day)&&[0,1,3,5].includes(k));
 const busy=runScheduled(d,dow)||forceScheduled(d,dow);
 const tomorrow=runScheduled(tom,nextDow)||forceScheduled(tom,nextDow);
 const recent=force.filter(x=>dateOf(x.completedAt||x.date)>=shift(d,-2)&&dateOf(x.completedAt||x.date)<=d).length+new Set(runLogs.filter(x=>dateOf(x.date)>=shift(d,-2)&&dateOf(x.date)<=d).map(x=>x.id||x.date)).size;
 return {busy,tomorrow,recent,known:covered(d),runToday:runOn(d),forceToday:forceOn(d)};
}
const rest=(reason)=>({kind:'rest',emoji:'🌿',title:'Repos prioritaire',minutes:0,effort:'Pas de séance supplémentaire',reason,blocks:[]});
const mobility=(reason)=>({kind:'recovery',emoji:'🧘',title:'Mobilité & récupération',minutes:20,effort:'Très facile · RPE 1–2/10',reason,blocks:[['5 min','Marche tranquille, uniquement si confortable'],['5 min','Mobilité douce des épaules et du haut du dos'],['5 min','Mobilité de hanches et chevilles sans douleur'],['5 min','Respiration calme et retour au repos']]});
const feet=(reason)=>({kind:'stability',emoji:'🦶',title:'Pieds, chevilles & équilibre',minutes:20,effort:'Facile · RPE 2–3/10',reason,blocks:[['5 min','Marche douce'],['5 min','Cercles de chevilles et flexions de cheville sans forcer'],['5 min','Équilibre sur une jambe près d’un support, 3 × 20 s par côté'],['5 min','Montées sur pointes à deux jambes, 2 × 10, puis retour au calme']]});
const core=(reason)=>({kind:'stability',emoji:'🛡️',title:'Gainage & stabilité',minutes:25,effort:'Facile · RPE 3–4/10',reason,blocks:[['5 min','Mobilité épaules et hanches'],['15 min','2–3 tours : dead bug 8/côté, bird dog 8/côté, planche latérale 20 s/côté, pont fessier 10 ; repos 60–90 s'],['5 min','Respiration et mobilité douce']]});
const upper=(reason,minutes=30)=>({kind:'strength',emoji:'💪',title:'Tractions, pompes & gainage',minutes,effort:'Modéré · RPE 4–5/10 · 3–4 répétitions en réserve',reason,blocks:[['5 min','Échauffement épaules, poignets, omoplates'],[String(minutes-10)+' min','3 tours maximum : 5–8 tractions ou tirage TRX, 10–15 pompes, 20–30 s de gainage ; 60–90 s de repos. Temps restant = récupération.'],['5 min','Retour au calme et mobilité']]});
const circuit=(reason,minutes)=>({kind:'strength',emoji:'🔥',title:'Circuit poids du corps',minutes,effort:'Modéré · RPE 4–5/10 · jamais à l’échec',reason,blocks:[['5 min','Marche et mobilité dynamique'],[String(minutes-10)+' min','3 tours maximum : 8 squats sans charge, 8–12 pompes, 8 tirages TRX ou élastique, 20 s de planche ; repos 90 s. Sans saut ni chrono. Temps restant = récupération.'],['5 min','Retour au calme']]});
function choose({date,check={},level='',load={},done=false}){
 if(done)return rest('Suggestion déjà réalisée aujourd’hui. Ne cumule pas FORGE et SILLAGE.');
 if(check.pain==='yes'||level==='récupération'||(Number.isFinite(check.fatigue)&&check.fatigue>=7)||(Number.isFinite(check.sleep)&&check.sleep<6))return rest('Douleur, fatigue élevée ou sommeil court : priorité au repos. Consulte si la douleur persiste ou s’aggrave.');
 if(check.pain!=='no'||!Number.isFinite(check.fatigue)||!Number.isFinite(check.sleep))return rest('Complète ton bilan : douleur, fatigue et sommeil doivent être renseignés avant une séance complémentaire.');
 const elapsed=(Date.parse(date+'T12:00:00Z')-Date.parse('2026-11-21T12:00:00Z'))/86400000;
 if(elapsed>=0&&elapsed<14)return mobility('Récupération progressive après le trail du 21 novembre. Facultatif si totalement indolore et bien toléré ; le repos reste possible.');
 if(level!=='favorable sous réserve'||check.fatigue>=5||check.sleep<7||!load.known)return mobility('Récupération ou données insuffisantes : aucun renforcement supplémentaire intense.');
 if(load.busy||load.recent>=2)return mobility('Séance principale ou charge récente détectée : priorité au programme.');
 const dow=new Date(date+'T12:00:00Z').getUTCDay();
 if(load.tomorrow){if(dow===4&&load.recent===0)return core('Créneau libre avant la séance de demain : gainage facile, deux tours suffisent.');return feet('Séance principale demain : seulement une activation légère, sans fatigue résiduelle.');}
 if(dow===2)return upper('Créneau libre et récupération favorable : technique du haut du corps.');
 if(dow===4)return core('Créneau libre : stabilité utile aux deux disciplines.');
 if(dow===6)return circuit('Créneau libre sans séance principale demain détectée.',load.recent===0?40:30);
 return feet('Complément léger pour soutenir la course sans ajouter de kilomètres.');
}
return {paris,context,choose,shift};
});