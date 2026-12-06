'use strict';
window.TrainingTools=(()=>{
 const h=value=>DuoField.h(value),modal=title=>DuoField.modal(title);
 const fmt=n=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:2});
 const positive=v=>Number.isFinite(Number(v))&&Number(v)>0;
 const initial=['Saucony Triumph 23','Saucony Endorphin Speed 5'];
 function rotation(logs,pairs){
  const names=[...new Set([...initial,...pairs,...logs.map(x=>x.shoe).filter(Boolean)])];
  const rows=names.map(name=>{
   const entries=logs.filter(r=>r.shoe===name),known=entries.filter(r=>positive(r.km));
   return '<tr><th scope="row">'+h(name)+'</th><td>'+entries.length+'</td><td>'+fmt(known.reduce((sum,r)=>sum+Number(r.km),0))+' km</td></tr>';
  }).join('');
  return '<details class="panel"><summary>Ma rotation de chaussures</summary><p>Kilomètres des sorties importées auxquelles tu as attribué une paire.</p><table><thead><tr><th>Paire</th><th>Sorties</th><th>Distance connue</th></tr></thead><tbody>'+rows+'</tbody></table><small>'+logs.filter(r=>!r.shoe).length+' sortie(s) sans paire.</small></details>';
 }
 function shoes(activity,pairs,save){
  const b=modal('Chaussures de cette sortie'),names=[...new Set([...initial,...pairs,activity.shoe].filter(Boolean))];
  b.innerHTML='<form><p>'+h(activity.title)+' · '+h(activity.date)+'</p><label>Paire portée<select name="shoe"><option value="">Non renseignée</option>'+names.map(v=>'<option '+(activity.shoe===v?'selected':'')+'>'+h(v)+'</option>').join('')+'</select></label><label>Ou ajouter une autre paire<input name="other" maxlength="70" placeholder="Marque et modèle"></label><button>Enregistrer la paire</button><p role="status"></p></form>';
  b.querySelector('form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);try{save(f.get('other').trim()||f.get('shoe'));b.closest('dialog').close()}catch{b.querySelector('[role=status]').textContent='Enregistrement impossible dans ce navigateur.'}};
 }
 function plateCounts(total,bar,weights){
  const target=(total-bar)*50;if(!Number.isInteger(Math.round(target))||total<bar||Math.abs(target-Math.round(target))>0.0001||total>500)return null;
  const n=Math.round(target),best=Array(n+1).fill(Infinity),used=Array(n+1).fill(0);best[0]=0;
  for(let amount=1;amount<=n;amount++)for(const w of weights){const cents=Math.round(w*100);if(cents>0&&amount>=cents&&best[amount-cents]+1<best[amount]){best[amount]=best[amount-cents]+1;used[amount]=cents}}
  if(!Number.isFinite(best[n]))return null;const counts=new Map();for(let i=n;i>0;i-=used[i])counts.set(used[i]/100,(counts.get(used[i]/100)||0)+1);return counts;
 }
 function plates(){
  const b=modal('Charger ma barre');
  b.innerHTML='<form><label>Charge totale voulue (kg)<input name="target" type="number" min="1" max="500" step=".25" required></label><label>Poids de ta barre (kg)<input name="bar" type="number" min="1" max="100" step=".25" value="20" required></label><fieldset><legend>Disques disponibles par paires</legend>'+[25,20,15,10,5,2.5,1.25,0.5,0.25].map(w=>'<label><input type="checkbox" name="weight" value="'+w+'" '+(w>=1.25?'checked':'')+'> '+fmt(w)+' kg</label>').join('')+'</fieldset><small>Le calcul suppose assez de paires de chaque taille cochée. Poids des colliers exclu.</small><button>Calculer les disques par côté</button><p role="status"></p></form>';
  const form=b.querySelector('form');form.oninput=()=>b.querySelector('[role=status]').textContent='';form.onsubmit=e=>{e.preventDefault();const f=new FormData(form),c=plateCounts(+f.get('target'),+f.get('bar'),f.getAll('weight').map(Number));
   b.querySelector('[role=status]').textContent=c===null?'Charge exacte impossible avec cette barre et ces disques.':c.size?'De chaque côté : '+[...c].sort((a,b)=>b[0]-a[0]).map(([w,n])=>n+' × '+fmt(w)+' kg').join(' + '):'Barre seule.'};
 }
 function roadbook(goal){
  const g=goal||{name:'EcoTrail Paris avec Marine',distance:81.8,date:'2027-03-20'};
  const b=modal('Simuler mes temps de passage');
  const now=new Date(),today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()),days=Math.round((Date.parse(g.date)-today)/86400000);
  b.innerHTML='<p>'+h(g.name||'Mon objectif')+(days>=0?' · '+(days?'J−'+days:'jour de course'):'')+'</p><form><label>Distance (km)<input name="km" type="number" step=".1" min=".1" max="500" required value="'+h(g.distance||'')+'"></label><label>Départ (heure locale)<input name="start" type="time" required></label><label>Temps total visé, arrêts compris (minutes)<input name="minutes" type="number" step="1" min="1" max="10080" required></label><label>Ravitaillements · un par ligne : kilomètre ; minutes d’arrêt<textarea name="stops" placeholder="20 ; 3&#10;40 ; 5" maxlength="2000"></textarea></label><button>Calculer mes passages</button><p role="status"></p><div data-result></div></form>';
  const form=b.querySelector('form'),out=b.querySelector('[data-result]'),status=b.querySelector('[role=status]');
  form.oninput=()=>{out.innerHTML='';status.textContent=''};
  form.onsubmit=e=>{e.preventDefault();const f=new FormData(form),km=+f.get('km'),total=+f.get('minutes'),[hr,min]=f.get('start').split(':').map(Number);
   const stops=f.get('stops').trim().split(/\n/).filter(x=>x.trim()).map(x=>x.split(';').map(v=>v.trim().replace(',','.')));
   if(stops.some((p,i)=>p.length!==2||!positive(p[0])||+p[0]>=km||!/^\d+$/.test(p[1])||(i&&+p[0]<=+stops[i-1][0]))){status.textContent='Saisis les kilomètres dans l’ordre, avant l’arrivée, et un arrêt en minutes entières.';return}
   const moving=total-stops.reduce((s,p)=>s+Number(p[1]),0);if(moving<=0){status.textContent='Les arrêts occupent tout le temps prévu.';return}
   const clock=t=>{const m=Math.round(t)+hr*60+min;return String(Math.floor(m/60)%24).padStart(2,'0')+' h '+String(m%60).padStart(2,'0')+(m>=1440?' (J+'+Math.floor(m/1440)+')':'')};
   let paused=0;const rows=[...stops,[km,0]].map(([distance,rest],i)=>{const arrival=moving*distance/km+paused;paused+=Number(rest);return '<tr><th>'+(i===stops.length?'Arrivée':'Km '+fmt(distance))+'</th><td>'+clock(arrival)+'</td><td>'+(i===stops.length?'—':clock(arrival+Number(rest)))+'</td></tr>'}).join('');
   out.innerHTML='<p>Simulation à allure régulière, hors effets du relief. Temps en mouvement : '+fmt(moving)+' min.</p><table><thead><tr><th>Point</th><th>Arrivée</th><th>Départ</th></tr></thead><tbody>'+rows+'</tbody></table>';
  };
 }
 document.addEventListener('click',e=>{if(e.target.closest('[data-plate-tool]'))plates()});
 return {rotation,shoes,roadbook,plateCounts};
})();
