(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DuoRunCoach=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
const phrases=[
['🔥','La discipline, c’est faire le bon travail, même quand personne ne regarde.'],['🎯','Ne cherche pas à impressionner. Cherche à progresser.'],['💪','Les bases solides font les performances durables.'],['🌱','Construis aujourd’hui ce que tu veux réussir demain.'],['🧠','Un sportif intelligent sait quand pousser et quand lever le pied.'],['⚡','Fais les choses simples avec une précision redoutable.'],['🏔️','Chaque effort maîtrisé te rapproche du sommet.'],['🛡️','Le repos choisi est une décision de performance.'],['🚀','Ton prochain niveau se construit une séance à la fois.'],['🌊','Reste régulier, même lorsque la motivation fluctue.'],['🏃','Cours avec un objectif, pas avec ton ego.'],['🔧','La technique avant la charge. La qualité avant le volume.'],['☀️','Aujourd’hui, donne à ton corps ce dont il a réellement besoin.'],['🏅','La victoire du jour : respecter le travail prévu.'],['🧭','Le bon cap compte davantage que la vitesse du départ.'],['⚙️','Soigne les détails, les résultats suivront.'],['🌿','Récupérer aujourd’hui, c’est préparer la prochaine réussite.'],['⏳','La patience n’est pas une perte de temps.'],['🦁','Sois exigeant sur la méthode, pas brutal avec ton corps.'],['💥','La confiance vient des séances maîtrisées.'],['👟','Enfile tes chaussures si le plan et tes sensations le permettent.'],['🔋','Protège ton énergie : elle est ton capital.'],['📈','La progression n’est pas une ligne droite. Continue à apprendre.'],['🌄','Le chemin compte autant que l’objectif.'],['🥇','Une séance réussie, c’est une séance adaptée à ton état.'],['🧱','Brique après brique : voilà comment on devient plus fort.'],['💡','Ne confonds pas fatigue et efficacité.'],['🎽','La régularité est plus forte que les exploits isolés.'],['🫶','Écoute ton corps sans négocier avec la douleur.'],['⚔️','Ton adversaire du jour : la précipitation, pas le repos.'],['🌟','Fais de la qualité ton habitude.']];
function quote(date){const n=Math.floor(Date.parse(date+'T00:00:00Z')/86400000);return phrases[((n%phrases.length)+phrases.length)%phrases.length]||phrases[0]}
const valid=x=>typeof x==='number'&&Number.isFinite(x);
function slot(hours,date,t,len){const a=[];for(let h=Math.floor(t/60);h<=Math.floor((t+len-1)/60);h++){const i=hours?.time?.indexOf(date+'T'+String(h).padStart(2,'0')+':00')??-1;if(i<0)return {known:false,blocked:false,score:999};const row={};for(const k of ['temperature_2m','apparent_temperature','precipitation_probability','wind_speed_10m','wind_gusts_10m','weather_code'])row[k]=hours[k]?.[i];a.push(row)}const known=a.every(r=>Object.values(r).every(valid));const get=(k,fn)=>{const v=a.map(r=>r[k]).filter(valid);return v.length?fn(...v):null};const min=get('apparent_temperature',Math.min),max=get('apparent_temperature',Math.max),tempMin=get('temperature_2m',Math.min),tempMax=get('temperature_2m',Math.max),rain=get('precipitation_probability',Math.max),wind=get('wind_speed_10m',Math.max),gust=get('wind_gusts_10m',Math.max);const reasons=[];if(a.some(r=>[95,96,99].includes(r.weather_code)))reasons.push('Orage prévu');if(a.some(r=>[56,57,66,67].includes(r.weather_code)))reasons.push('Précipitations verglaçantes');if(gust!==null&&gust>=70)reasons.push('Rafales fortes (≥ 70 km/h)');if(max!==null&&max>=35)reasons.push('Chaleur ressentie élevée (≥ 35 °C)');if(min!==null&&min<=-15)reasons.push('Froid ressenti intense (≤ −15 °C)');const score=known?rain*.65+wind*.6+gust*.25+Math.max(0,8-min)*1.7+Math.max(0,max-20)*3:999;return {known,blocked:reasons.length>0,reasons,score,min,max,tempMin,tempMax,rain,wind,gust}}
function gear(s,len){if(!s.known)return ['Prévision incomplète : vérifie la météo avant de choisir ta tenue.'];const a=[];if(s.min<=0)a.push('Sous-couche technique, haut manches longues, collant, gants et bonnet');else if(s.min<=8)a.push('Manches longues, collant ou short selon ta tolérance, gants fins');else if(s.min<=15)a.push('Haut respirant, short ou collant léger selon tes sensations');else a.push('T-shirt technique léger et short');if(s.rain>=40)a.push('Veste de pluie respirante si nécessaire ; attention aux sols glissants');if(s.gust>=30)a.push('Coupe-vent léger ; privilégie un parcours abrité, hors arbres si rafales fortes');if(s.max>=23)a.push('Casquette, protection solaire, parcours ombragé et allure adaptée à la chaleur');if(len>=60||s.max>=23)a.push('Emporte de l’eau selon la durée, la chaleur et tes besoins');a.push('Chaussures adaptées au terrain : route sèche ou semelle trail si chemins humides');if(s.max-s.min>=7)a.push('Prévois une couche modulable : la température peut varier pendant la sortie');return a}
function recent(entries,now){return (Array.isArray(entries)?entries:[]).filter(x=>{const age=now-Date.parse(x.at);return age>=0&&age<=48*3600000}).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))}
function training(level,title,check,entries,now,sport){const past=recent(entries,now),hard=past.find(x=>x.rpe>=8||x.energy<=3||x.pain>=4),run=sport==='sillage';if(check?.pain==='yes'||past.some(x=>x.pain>=4)||level==='récupération')return {title:'Priorité récupération',text:'Pas de séance intense ; évite tout effort déclenchant une douleur. Si elle persiste ou s’aggrave, demande un avis médical.',action:'recover'};if(/Après le trail|Reprise progressive/.test(title))return {title:'Reprise maîtrisée',text:'Respecte la reprise prévue, même si Garmin est favorable. Aucun test maximal ni rattrapage.',action:'recover'};if(/Journée sans séance imposée/.test(title))return {title:'Respecte ta journée de repos',text:'Ne rajoute pas de séance pour compenser. Si tu as déplacé un entraînement, consulte le programme et tiens compte de ton ressenti.',action:'recover'};if(level==='alléger'||hard)return {title:'Charge à réduire',text:run?'Remplace l’intensité par une sortie facile en aisance respiratoire, raccourcie si nécessaire. Pas de rattrapage.':'Réduis les séries et conserve au moins 3 répétitions en réserve. Pas d’échec ni de charge maximale.',action:'light'};if(level==='favorable sous réserve'&&check?.pain==='no'&&Number.isFinite(check?.fatigue)&&check.fatigue<=4)return {title:'Plan du jour envisageable',text:run?'Échauffement progressif, allure prévue sans forcer ; arrête si les sensations se dégradent.':'Échauffement progressif, séries prévues et technique propre ; garde 2–3 répétitions en réserve.',action:'maintain'};return {title:'Forme à confirmer',text:'Renseigne ta fatigue et tes douleurs avant de choisir l’intensité. Pas de hausse automatique du volume.',action:'check'}}
return {quote,slot,gear,training}});
(()=>{
'use strict';
const running=location.pathname.startsWith('/sillage'), sport=running?'course':'musculation';
const host=document.createElement('section');host.id='training-diary';
const anchor=document.querySelector(running?'nav[aria-label="Rubriques"]':'#app');if(!anchor)return;
if(running)anchor.after(host);else anchor.before(host);
host.innerHTML=`<header><h2>Mon carnet de bord</h2><span data-day></span></header><div class="ink"><strong data-count></strong><p data-upcoming></p><p data-tip></p></div>
<details><summary>Mes notes d’entraînement</summary><label>Page du carnet<input type="date" data-note-date></label><label>Qu’as-tu envie de réussir ou de retenir ?<textarea maxlength="1000" data-note></textarea></label><small data-save role="status"></small></details>
<details data-weather><summary data-head>Météo et créneaux de course</summary><p data-conditions aria-live="polite"></p>
<div class="tools"><label>Jour de la sortie<input type="date" data-date></label><label>Durée en minutes<input data-duration type="number" min="5" max="720" step="1" value="45"></label></div>
<div class="tools"><label>Disponible dès<input type="time" data-from value="06:00"></label><label>Retour avant<input type="time" data-until value="21:00"></label></div><p data-booked></p><div class="tools" data-book-actions></div><p data-session></p><p data-sun></p><ul class="times" data-times></ul><small data-info></small>
<details><summary>Changer de ville</summary><form class="tools" data-search><label>Ville<input required minlength="2" maxlength="100" data-city></label><button>Rechercher</button></form><div class="tools" data-results></div><small data-search-status role="status"></small></details>
<div class="tools"><button type="button" data-refresh>Actualiser</button><a href="https://open-meteo.com/" target="_blank" rel="noopener">Météo · Open-Meteo</a></div></details>`;
const el=k=>host.querySelector('[data-'+k+']');
const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
const dateIn=(t,zone)=>new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(t);
const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
const today=()=>dateIn(new Date(),zone);
const noteKey=()=>'training-page-'+sport+'-'+el('note-date').value;
function showNote(){el('note').value=read(noteKey(),'');el('save').textContent=el('note').value?'Note enregistrée sur cet appareil.':'';}
el('note-date').value=today();el('note-date').onchange=showNote;showNote();
el('note').oninput=()=>{window.dispatchEvent(new Event('diary-change'));el('save').textContent=write(noteKey(),el('note').value)?'Note enregistrée sur cet appareil.':'Enregistrement indisponible.'};
function diary(){
 const day=new Date(),start=new Date(day);start.setHours(0,0,0,0);start.setDate(start.getDate()-(start.getDay()+6)%7);
 const entries=running?Object.entries(read('sillage-v1',{}).edits||{}).filter(([k,s])=>s.status==='Réalisée'&&!/^(repos|marche )/i.test(s.title||window.PLAN?.find(x=>x.id===k)?.title||'')).map(([,s])=>s):Object.values(read('forge-v2-2026',{}).sessions||{}).filter(s=>s.completed);
 const n=entries.filter(s=>{const t=Date.parse(s.completedAt);return t>=+start&&t<=+day}).length;
 el('day').textContent=day.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'});
 el('count').textContent=n===0?'Ta semaine de '+sport:n+' séance'+(n>1?'s':'')+' de '+sport+' validée'+(n>1?'s':'')+' cette semaine';
 let target;
 if(running){if(typeof plan==='function')target=nextRun()}
 else{const w=window.FORGE_DATA?.weeks.find(x=>x.start<=today()&&today()<=x.end);const db=read('forge-v2-2026',{});if(w){const planned=Object.entries(db.calendar||{}).filter(([d])=>d>=today()&&d<=w.end).sort(([a],[b])=>a.localeCompare(b)).flatMap(([,v])=>Array.isArray(v)?v:[]).map(t=>w.workouts.find(s=>s.key===t.type));target=planned.find(s=>s&&!db.sessions?.[w.n+'-'+s.key]?.completed)||w.workouts.find(s=>!s.optional&&!db.sessions?.[w.n+'-'+s.key]?.completed)}}
 el('upcoming').textContent=target?'Prochaine séance · '+target.title+(target.date?' · '+new Date(target.date+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'}):''):'';
 const tired=window.Bilan?.latest()?.score>=6;
 el('tip').textContent=tired?'Tu as signalé de la fatigue. Regarde la séance adaptée avant de commencer et note comment tu te sens après.':n?'Quel détail veux-tu garder pour la prochaine fois ? Une ligne dans ton carnet suffit.':running?'Repère ta prochaine sortie, puis choisis un départ qui te laisse le temps de rentrer de jour.':'Pour ta prochaine séance, choisis un mouvement sur lequel porter ton attention. Note ce qui a bien fonctionné.';
}
diary();document.addEventListener('submit',()=>queueMicrotask(diary));window.addEventListener('storage',diary);window.addEventListener('diary-change',diary);
if(!running){el('weather')?.remove();window.addEventListener('diary-restored',()=>{showNote();diary()});return;}
let place=read('training-weather-city',{label:'Versailles',lat:48.8049,lon:2.1204}),data,request=0,manual=false;
const cacheKey=()=> 'training-weather-'+place.lat+','+place.lon;
const clock=n=>String(Math.floor(n/60)).padStart(2,'0')+' h '+String(n%60).padStart(2,'0');
function minutes(str){const m=/(\d{2}):(\d{2})$/.exec(str||'');return m?Number(m[1])*60+Number(m[2]):NaN}
function slots(rise,set,duration,now){
 const first=Math.ceil(Math.max(rise+30,now)/5)*5,last=Math.floor((set-30-duration)/5)*5;
 if(!Number.isFinite(first+last)||first>last)return [];
 return [...new Set([first,Math.round(((first+last)/2)/5)*5,last])].filter((v,i,a)=>!i||v-a[i-1]>=10);
}
function nextRun(){const st=read('sillage-v1',{});const all=running&&typeof plan==='function'?plan():(window.PLAN||[]).map(s=>({...s,...st.edits?.[s.id]}));return all.filter(x=>x.type==='course'&&x.minutes>0&&x.date>=today()&&(!x.status||x.status==='Prévue')).sort((a,b)=>a.date.localeCompare(b.date))[0]}
function display(){
 el('times').replaceChildren();el('sun').textContent='';el('info').textContent='';
 const c=data?.current,d=data?.daily;
 el('head').textContent=place.label+' · '+(Number.isFinite(c?.temperature_2m)?c.temperature_2m+' °C · ':'')+'Météo et créneaux';
 if(!d||!c){el('conditions').textContent='Données météo et horaires du soleil indisponibles pour le moment.';return}
 const now=new Date(),localDay=dateIn(now,data.timezone),time=new Intl.DateTimeFormat('fr-FR',{timeZone:data.timezone,hour:'2-digit',minute:'2-digit'}).format(now);
 const fresh=c.time?.slice(0,10)===localDay && Math.abs(minutes(time)-minutes(c.time))<=35;
 el('head').textContent=place.label+' · '+(fresh&&Number.isFinite(c.temperature_2m)?c.temperature_2m+' °C · ':'')+'Météo et créneaux';
 el('conditions').textContent=(fresh?'Conditions estimées':'Dernière estimation disponible')+' le '+c.time.slice(8,10)+'/'+c.time.slice(5,7)+' à '+c.time.slice(11,16)+' · '+c.temperature_2m+' °C · vent '+c.wind_speed_10m+' km/h · précipitations '+c.precipitation+' mm.';
 el('date').min=localDay;el('date').max=d.time.at(-1);
 const next=nextRun();if(!manual){el('date').value=next&&d.time.includes(next.date)&&next.date>=localDay?next.date:localDay;el('duration').value=Math.min(next?.minutes||Infinity,Number(read('duo-settings',{}).minutes)||Infinity);if(!Number.isFinite(Number(el('duration').value))||!el('duration').value)el('duration').value=45}
 el('session').textContent=next&&el('date').value===next.date?'Sortie prévue · '+next.title:'Créneau libre : vérifie la cohérence avec ton programme avant de réserver.';
 const index=d.time.indexOf(el('date').value),rise=minutes(d.sunrise[index]),set=minutes(d.sunset[index]),len=Number(el('duration').value);
 if(index<0||el('date').value<localDay||!Number.isFinite(rise+set)){el('info').textContent='Horaires solaires indisponibles pour cette date.';return}
 el('sun').textContent='Lever '+clock(rise)+' · coucher '+clock(set)+' · heure locale de '+place.label+'.';
 if(!Number.isInteger(len)||len<5||len>720){el('info').textContent='Choisis une durée de 5 à 720 minutes.';return}
 const earliest=Math.max(rise+30,minutes(el('from').value),el('date').value===localDay?minutes(time)+1:0),latest=Math.min(set-30,minutes(el('until').value))-len;
 if(c.time?.slice(0,10)!==localDay||Math.abs(minutes(time)-minutes(c.time))>180){el('info').textContent='Prévision mise en cache trop ancienne pour réserver. Actualise la météo.';return}
 const options=[],hours=data.hourly,chosen=el('date').value;
 for(let t=Math.ceil(earliest/5)*5;t<=latest;t+=5){
  let rain=0,wind=0,known=true;
  for(let h=Math.floor(t/60);h<=Math.floor((t+len-1)/60);h++){
   const i=hours?.time?.indexOf(chosen+'T'+String(h).padStart(2,'0')+':00')??-1;
   if(i<0||hours.precipitation_probability[i]==null||hours.wind_speed_10m[i]==null){known=false;break}
   rain=Math.max(rain,hours.precipitation_probability[i]);wind=Math.max(wind,hours.wind_speed_10m[i]);
  }
  options.push({t,rain,wind,known});
 }
 const enhanced=options.map(o=>({...o,...globalThis.DuoRunCoach.slot(hours,chosen,o.t,len)}));const ranked=enhanced.filter(o=>o.known&&!o.blocked).sort((a,b)=>a.score-b.score||a.t-b.t);
 const selected=[];for(const opt of ranked)if(!selected.some(o=>Math.abs(o.t-opt.t)<Math.max(30,Math.round((latest-earliest)/4)))){selected.push(opt);if(selected.length===3)break}
 for(const opt of selected){const li=document.createElement('li'),button=document.createElement('button');button.type='button';button.textContent=clock(opt.t)+' – '+clock(opt.t+len);button.onclick=()=>{const booking={day:chosen,t:opt.t,len,zone:data.timezone,city:place.label};if(write('duo-booking',booking)){window.dispatchEvent(new Event('diary-change'));showBooking()}};
 const meta=document.createElement('span');meta.className='weather-condition';meta.textContent='🌡 '+Math.round(opt.tempMin)+' à '+Math.round(opt.tempMax)+' °C · ressenti '+Math.round(opt.min)+' à '+Math.round(opt.max)+' °C · pluie '+opt.rain+' % · vent '+Math.round(opt.wind)+' km/h · rafales '+Math.round(opt.gust)+' km/h';const gear=document.createElement('details');gear.className='weather-gear';const sum=document.createElement('summary');sum.textContent='🎽 Équipement et conseils';const ul=document.createElement('ul');for(const text of globalThis.DuoRunCoach.gear(opt,len)){const x=document.createElement('li');x.textContent=text;ul.append(x)}gear.append(sum,ul);li.append(button,meta,gear);el('times').append(li)}
 const excluded=enhanced.filter(o=>o.blocked).length;el('info').textContent=(selected.length?'Choisis un départ pour le réserver. Classement indicatif : pluie, vent, rafales et confort thermique sur toute la durée ; marge de lumière 30 min.':'Aucun créneau suffisamment renseigné et compatible. Actualise la météo ou change de date et de durée.')+(excluded?' Créneaux défavorables exclus : '+[...new Set(enhanced.flatMap(o=>o.reasons||[]))].join(', ')+'.':'')+' Vérifie les alertes officielles et tes sensations avant de partir. La réservation ne déplace pas automatiquement une séance du programme.';

}
function showBooking(){
 const b=read('duo-booking',null),actions=el('book-actions');actions.replaceChildren();el('booked').textContent=b?'Créneau réservé · '+b.day.split('-').reverse().join('/')+' · '+clock(b.t)+' – '+clock(b.t+b.len)+' · '+b.city:'';
 if(!b)return;
 const act=(text,fn)=>{const x=document.createElement('button');x.type='button';x.textContent=text;x.onclick=fn;actions.append(x)};
 act('Ajouter au calendrier',()=>{
  const desired=Date.parse(b.day+'T00:00:00Z')+b.t*60000;let instant=desired;
  for(let i=0;i<3;i++){const parts=Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:b.zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(instant)).map(p=>[p.type,p.value]));const local=Date.UTC(+parts.year,+parts.month-1,+parts.day,+parts.hour,+parts.minute);instant+=desired-local}
  const stamp=n=>new Date(n).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Sillage//Course//FR','BEGIN:VEVENT','UID:sillage-'+stamp(instant)+'@forge-musculation-dylan.vercel.app','DTSTAMP:'+stamp(Date.now()),'DTSTART:'+stamp(instant),'DTEND:'+stamp(instant+b.len*60000),'SUMMARY:Sortie de course · SILLAGE','END:VEVENT','END:VCALENDAR',''];const url=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='SILLAGE-'+b.day+'.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),6000);
 });
 act('Déplacer',()=>{manual=true;el('date').value=b.day;el('duration').value=b.len;display();el('date').focus()});
 act('Libérer le créneau',()=>{write('duo-booking',null);showBooking();window.dispatchEvent(new Event('diary-change'))});
}
showBooking();window.addEventListener('diary-restored',()=>{showBooking();showNote();const updated=read('training-weather-city',place);if(updated.lat!==place.lat||updated.lon!==place.lon){place=updated;initial();refresh()}diary()});
function initial(){data=read(cacheKey(),null);display()}
window.addEventListener('diary-change',()=>{if(!manual)display()});
async function fetchJson(path,params){
 const direct=new URL(path==='forecast'?'https://api.open-meteo.com/v1/forecast':'https://geocoding-api.open-meteo.com/v1/search');
 direct.search=new URLSearchParams(path==='forecast'?{latitude:params.lat,longitude:params.lon,current:'temperature_2m,precipitation,wind_speed_10m',daily:'sunrise,sunset',hourly:'precipitation_probability,wind_speed_10m,temperature_2m,apparent_temperature,wind_gusts_10m,weather_code',timezone:'auto',forecast_days:'16'}:{name:params.city,count:'6',language:'fr'});
 for(const url of ['/api/weather?'+new URLSearchParams(params),direct])try{const response=await fetch(url,{signal:AbortSignal.timeout(9000)});if(response.ok)return await response.json()}catch{}
 throw Error();
}
async function refresh(){
 const n=++request;
 try{const json=await fetchJson('forecast',{lat:place.lat,lon:place.lon});if(n!==request)return;if(!json.daily?.time?.length||!json.current?.time)throw Error();data=json;write(cacheKey(),data);display()}
 catch{if(n!==request)return;display();el('conditions').textContent+=' Actualisation indisponible.'}
}
el('refresh').onclick=refresh;
window.addEventListener('duo-weather-session',e=>{const d=e.detail||{};if(!/^\d{4}-\d{2}-\d{2}$/.test(d.date)||!Number.isInteger(d.duration)||d.duration<5||d.duration>720)return;manual=true;el('date').value=d.date;el('duration').value=d.duration;const shortcut=[...document.querySelectorAll('.ch-shortcut')].find(x=>x.textContent.includes('Météo'));if(shortcut&&shortcut.getAttribute('aria-expanded')!=='true')shortcut.click();el('weather').hidden=false;el('weather').open=true;display();el('weather').scrollIntoView({block:'start',behavior:'auto'});refresh()});
for(const name of ['date','duration','from','until'])el(name).oninput=()=>{manual=true;display()};
el('weather').ontoggle=()=>{if(el('weather').open)display()};
let searchId=0;el('search').onsubmit=async e=>{
 e.preventDefault();const id=++searchId;el('results').replaceChildren();el('search-status').textContent='Recherche…';
 try{const json=await fetchJson('search',{city:el('city').value.trim()});if(id!==searchId)return;el('search-status').textContent=json.results?.length?'Choisis ta ville.':'Aucune ville trouvée.';
 for(const city of json.results||[]){const b=document.createElement('button');b.type='button';b.textContent=[city.name,city.admin1,city.country].filter(Boolean).join(', ');b.onclick=()=>{place={label:city.name,lat:city.latitude,lon:city.longitude};write('training-weather-city',place);el('results').replaceChildren();el('search-status').textContent='Ville sélectionnée · '+city.name;manual=false;initial();refresh()};el('results').append(b)}}
 catch{if(id===searchId)el('search-status').textContent='Recherche indisponible. Réessaie dans un instant.'}
};
initial();refresh();setInterval(()=>{if(!document.hidden)refresh()},900000);document.addEventListener('visibilitychange',()=>{if(!document.hidden){diary();refresh()}});
if(running)new MutationObserver(()=>{diary();if(!manual)display()}).observe(document.querySelector('#screen'),{childList:true});
})();
