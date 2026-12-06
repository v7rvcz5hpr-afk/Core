'use strict';
window.DuoInsights = (() => {
  const number = value => Number(value).toLocaleString('fr-FR',{maximumFractionDigits:1});
  const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const date = value => new Date(value).toLocaleDateString('fr-FR');
  const duration = sec => Math.floor(Math.round(sec)/60)+' min '+String(Math.round(sec)%60).padStart(2,'0')+' s';
  function history(program,current) {
    return [...(program.history || []),{at:new Date().toISOString(),...current}];
  }
  function past(history) {
    if (!history?.length) return '';
    return '<details><summary>Objectifs précédents</summary><ul>'+history.slice().reverse().map(x=>'<li>Jusqu’au '+escape(date(x.at))+' · '+escape(x.label)+' · '+escape(x.weeks)+' semaines</li>').join('')+'</ul></details>';
  }
  function laps(activity,session) {
    if(!activity.laps?.length) return '<p>Les tours détaillés sont disponibles avec un nouveau fichier FIT ou TCX qui les contient.</p>';
    const stages=session?.stages || [];
    const match=stages.length>1?'<label>Bloc prévu <select data-lap-target><option value="">Choisir un bloc</option>'+stages.map(s=>'<option value="'+(s.sec||0)+'">'+escape(s.name)+'</option>').join('')+'</select></label><label>Tour enregistré <select data-lap-time>'+activity.laps.map((l,i)=>'<option value="'+l.sec+'">Tour '+(i+1)+'</option>').join('')+'</select></label><p aria-live="polite" data-lap-delta></p>':'';
    const target=stages.length>1?'<p>Blocs prévus · '+stages.map(s=>escape(s.name)+(s.sec?' ('+duration(s.sec)+')':'')).join(' · ')+'</p>':'';
    return '<details><summary>'+activity.laps.length+' tours Garmin</summary>'+target+'<p>Les tours peuvent être des kilomètres automatiques ou des fractions. Compare-les aux blocs prévus selon le découpage de ta montre.</p><table><thead><tr><th>Tour</th><th>Distance</th><th>Durée</th><th>Allure / km</th></tr></thead><tbody>'+activity.laps.map((l,i)=>'<tr><th scope="row">'+(i+1)+'</th><td>'+number(l.m)+' m</td><td>'+duration(l.sec)+'</td><td>'+duration(l.sec*1000/l.m)+'</td></tr>').join('')+ '</tbody></table>'+match+'</details>';
  }
  function row(label,value,max,unit) {
    return '<div class="duo-chart-row"><span>'+escape(label)+'</span><meter min="0" max="'+Math.max(1,max)+'" value="'+value+'" aria-label="'+escape(label)+'"></meter><b>'+number(value)+' '+unit+'</b></div>';
  }
  function weekly(planned,actual) {
    const parse=x=>{const s=String(x.km??'').replace(',','.').trim();return /^\d+(\.\d+)?(\s*km)?$/.test(s)?parseFloat(s):null};
    const known=planned.map(parse).filter(v=>v!==null);
    const a=known.reduce((s,v)=>s+v,0),b=actual.reduce((s,x)=>s+(Number(x.km)||0),0),max=Math.max(a,b);
    return '<details class="duo-chart"><summary>Kilomètres de la semaine</summary>'+(known.length?row('Prévu chiffré',a,max,'km'):'<p>Aucune distance précise au programme.</p>')+row('Importé',b,max,'km')+(known.length<planned.length?'<small>Les sorties prescrites en durée ou en fourchette sont exclues du total prévu.</small>':'')+'</details>';
  }
  const lifts={bench:'Développé couché barre',squat:'Squat barre',dead:'Soulevé de terre classique',strict:'Tractions strictes',weighted:'Tractions lestées'};
  function strength(logs,tests) {
    const groups=Object.fromEntries(Object.keys(lifts).map(k=>[k,[]]));
    for(const log of logs)for(const item of log.items||[])for(const set of item.sets||[]){
      let k=item.id;
      if(k==='pullbw'||k==='pullw') k=set.kg>0?'weighted':'strict';
      if(!groups[k]||!(set.reps>0)||(!['strict','weighted'].includes(k)&&item.name!==lifts[k])||(['strict','weighted'].includes(k)&&!/traction/i.test(item.name)))continue;
      if(k!=='strict'&&!(set.kg>0))continue;
      groups[k].push({day:log.completedAt,kg:Number(set.kg)||0,reps:Number(set.reps)});
    }
    for(const t of Object.values(tests||{}))if(t.exercise==='pullups'&&!t.deleted&&t.value>0)groups.strict.push({day:t.date,kg:0,reps:t.value});
    return '<details class="duo-chart"><summary>Mes séries par exercice</summary>'+Object.entries(lifts).map(([key,label])=>{
      const samples=groups[key].sort((a,b)=>String(a.day).localeCompare(String(b.day)));
      const days=new Map();
      for(const s of samples){const d=String(s.day).slice(0,10),prev=days.get(d);if(!prev||s.kg>prev.kg||s.kg===prev.kg&&s.reps>prev.reps)days.set(d,s)}
      const list=[...days.values()].slice(-8),strict=key==='strict',v=s=>strict?s.reps:s.kg,max=Math.max(1,...list.map(v));
      return '<details><summary>'+label+'</summary>'+(list.length?'<p>Meilleure série enregistrée par date · '+(key==='weighted'?'charge ajoutée':'8 dernières dates au maximum')+'</p>'+list.map(s=>row(date(s.day)+(strict?'':' · '+s.reps+' rép.'),v(s),max,strict?'rép.':'kg')).join(''):'<p>Aucun résultat enregistré.</p>')+'</details>';
    }).join('')+'</details>';
  }
  document.addEventListener('change',event=>{
    if(!event.target.matches('[data-lap-target],[data-lap-time]'))return;
    const panel=event.target.closest('details'),select=panel.querySelector('[data-lap-target]'),planned=Number(select.value),actual=Number(panel.querySelector('[data-lap-time]').value);
    const delta=Math.round(actual-planned);
    panel.querySelector('[data-lap-delta]').textContent=select.value===''?'':!planned?'Durée libre pour ce bloc.':delta===0?'Durée prévue respectée.':duration(Math.abs(delta))+(delta>0?' de plus':' de moins')+' que prévu.';
  });
  return {history,past,laps,weekly,strength};
})();
