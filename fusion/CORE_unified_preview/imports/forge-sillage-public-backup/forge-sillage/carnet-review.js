'use strict';
window.CarnetReview=(()=>{
 const fmt=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1});
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const positive=v=>v!=null&&v!==''&&Number.isFinite(Number(v))&&Number(v)>0;
 function day(date){return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')}
 function offset(date,n){const d=new Date(date);d.setDate(d.getDate()+n);return day(d)}
 function normalize(data,sport){
  return data.map(record=>{
   if(sport==='run')return {id:record.id,date:record.date,name:record.title||'Sortie',km:positive(record.km)?Number(record.km):null,min:positive(record.minutes)?Number(record.minutes):null};
   const t=new Date(record.completedAt),items=Array.isArray(record.items)?record.items:[],sets=items.flatMap(i=>Array.isArray(i.sets)?i.sets:[]).filter(s=>s&&positive(s.reps));
   return {date:record.completedAt&&Number.isFinite(+t)?day(t):'',name:'S'+record.week+' · '+record.session,sets:sets.length,reps:sets.reduce((n,s)=>n+Number(s.reps),0),partial:!!record.partial};
  });
 }
 const validDate=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
 function report(data,sport,n,today=new Date()){
  const current=offset(today,1-n),previous=offset(today,1-2*n),end=day(today);
  const valid=data.filter(r=>validDate(r.date));
  const now=valid.filter(r=>r.date>=current&&r.date<=end).sort((a,b)=>a.date.localeCompare(b.date));
  const before=valid.filter(r=>r.date>=previous&&r.date<current);
  const metrics=sport==='run'?[['Sorties','count'],['Distance (km)','km'],['Durée (min)','min']]:[['Séances validées','count'],['Séries renseignées','sets'],['Répétitions renseignées','reps']];
  function total(list,key){if(key==='count')return String(list.length);const known=list.filter(x=>x[key]!=null);return known.length?fmt.format(known.reduce((s,x)=>s+x[key],0))+(known.length<list.length?' *':''):'—'}
  const issues=[],seen=new Set();
  for(const r of now){let flags=[];
   if(sport==='run'){
    if(r.km==null)flags.push('distance manquante');if(r.min==null)flags.push('durée manquante');
    if(r.km!=null&&r.min!=null){const sig=[r.date,r.km,r.min].join('|');if(seen.has(sig))flags.push('mêmes date, distance et durée qu’une autre sortie');seen.add(sig)}
   }else{if(!r.sets)flags.push('aucune série avec répétitions');if(r.partial)flags.push('séance déclarée partielle')}
   if(flags.length)issues.push(r.date+' · '+r.name+' · '+flags.join(', '));
  }
  const undated=data.length-valid.length;
  let html='<p>Du '+esc(current)+' au '+esc(end)+' inclus.</p><table><thead><tr><th>Mesure</th><th>Ces '+n+' jours</th><th>'+n+' jours précédents</th></tr></thead><tbody>'+metrics.map(([label,k])=>'<tr><th scope="row">'+label+'</th><td>'+total(now,k)+'</td><td>'+total(before,k)+'</td></tr>').join('')+'</tbody></table>';
  if(!now.length)html+='<p>Aucune séance enregistrée sur cette période.</p>';
  if(sport==='run'&&[...now,...before].some(r=>r.min==null||r.km==null))html+='<small>* Total des valeurs renseignées. Un tiret indique une mesure indisponible.</small>';
  if(issues.length||undated)html+='<details><summary>Données à vérifier ('+(issues.length+undated)+')</summary><ul>'+issues.map(s=>'<li>'+esc(s)+'</li>').join('')+(undated?'<li>'+undated+' entrée(s) du carnet sans date exploitable, hors comparaison.</li>':'')+'</ul></details>';
  return {html,now};
 }
 const sources=new Map();
 function panel(sport,get){
  sources.set(sport,get);return '<details class="panel carnet-review" data-review-sport="'+sport+'"><summary>Mon bilan par période</summary><label>Période <select data-days><option value="7">7 jours</option><option value="28" selected>28 jours</option><option value="90">90 jours</option></select></label><div data-summary>'+report(normalize(get(),sport),sport,28).html+'</div></details>';
 }
 document.addEventListener('change',e=>{if(!e.target.matches('.carnet-review [data-days]'))return;const el=e.target.closest('.carnet-review'),sport=el.dataset.reviewSport;el.querySelector('[data-summary]').innerHTML=report(normalize(sources.get(sport)(),sport),sport,Number(e.target.value)).html});
 return {panel,report,normalize};
})();
