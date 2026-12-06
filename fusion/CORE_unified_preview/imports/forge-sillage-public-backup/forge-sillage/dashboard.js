(()=>{
 const box=document.querySelector('#training-diary');if(!box)return;
 const run=location.pathname.startsWith('/sillage'),q=(s)=>box.querySelector(s);
 const read=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
 const save=(k,v)=>{localStorage.setItem(k,JSON.stringify(v));window.dispatchEvent(new Event('diary-change'))};
 const day=d=>new Date(d).toLocaleDateString('sv-SE'),today=()=>day(new Date());
 const fmt=d=>new Date(d+'T12:00:00').toLocaleDateString('fr-FR',{weekday:'short',day:'numeric',month:'short'});
 const lines={
  recovery:['Aujourd’hui, le boulot, c’est de récupérer. Fais-le aussi sérieusement qu’une séance de côtes.','Tes jambes viennent de bosser. Laisse-les souffler sans leur réclamer une preuve de plus.','Un jour de repos au programme ? Tiens parole, même si tes baskets te font de l’œil.','Laisse ton ego au vestiaire. Tu n’as rien à prouver à ta montre aujourd’hui.','Tu sais serrer les dents. Aujourd’hui, montre que tu sais aussi lever le pied.','Le canapé a gagné sa place au programme. Profites-en, bordel.','On ne rattrape rien aujourd’hui. On prépare la prochaine sortie.','Pose le sac. Une journée tranquille, ça se respecte aussi.','Si tu as noté de la fatigue, écoute ce que tu as écrit. Ta prochaine séance peut attendre.'],
  run:['Lace tes chaussures. Les cinq premières minutes décideront mieux que ton canapé.','Ta mission du jour : courir assez facile pour pouvoir raconter ta journée.','Ne cours pas le dernier kilomètre dans ta tête. Occupe-toi de celui sous tes pieds.','Bordel, tu n’as pas besoin d’être inspiré pour lacer une paire de baskets.','Sur la première côte, garde-en sous le pied. Tu seras content de te retrouver dans la dernière.','Il pleut ? Choisis ton créneau, prépare tes affaires et décide en connaissance de cause.','Ta montre affiche une allure. Toi, tu sais comment tu te sens. Écoute les deux.','Tu veux finir fort ? Commence assez doucement pour t’en laisser la chance.','Quand vous courez à deux, la bonne allure laisse de la place pour une phrase et un sourire.','Même une petite sortie mérite une ligne dans le carnet. Va chercher la tienne.','Sur un footing facile, résiste à la tentation de prouver que tu peux courir vite.','Arrête de négocier avec tes lacets. Fais le nœud, puis pars tranquille.'],
  force:['Ta première série a une mission : te donner envie de faire la deuxième proprement.','Pose le téléphone, prends la barre et fais compter chaque répétition.','À la dernière traction, garde la même exigence qu’à la première.','Aujourd’hui, choisis une charge que tu contrôles jusque dans la descente.','Pas de salle ? Ta barre de traction et vingt minutes peuvent déjà faire le boulot.','Le chiffre sur la barre peut attendre. La qualité du geste, c’est maintenant.','Une série propre vaut mieux qu’un putain de record bricolé.','Ce soir, écris une chose que tu as mieux faite. Cherche-la dès l’échauffement.','Tu as peu de temps ? Garde les mouvements importants et donne-leur toute ton attention.','La séance commence quand tu poses les mains sur la barre, pas quand tu trouves la motivation.','Ton seul adversaire sur cette série, c’est la dernière répétition bâclée.','Mets ton ego en mode avion. Aujourd’hui, c’est la technique qui commande.']
 };
 function dailyLine(date){
  const previous=read('duo-coach-line-v3-'+(run?'course':'force'),{});if(previous.day===date&&typeof previous.line==='string')return previous.line;
  const entry=sessions().find(s=>s.date===date&&s.status!=='Annulée'),score=window.Bilan?.latest()?.score;
  const category=score>=6||run&&(!entry||kind(entry)==='repos')?'recovery':run?'run':'force';
  const pool=lines[category],n=Math.floor(Date.parse(date)/86400000);let line=pool[n%pool.length];
  if(line===previous.line)line=pool[(n+1)%pool.length];try{localStorage.setItem('duo-coach-line-v3-'+(run?'course':'force'),JSON.stringify({day:date,line}))}catch{}return line;
 }
 const header=q('header');header.querySelector('h2').innerHTML='<span aria-hidden="true">🌤️</span> Aujourd’hui';
 const band=document.createElement('div');band.className='duo-cover';header.after(band);
 band.innerHTML='<blockquote></blockquote><div class="duo-settings"><label>Temps disponible<select id="duo-time"><option value="">Durée prévue</option></select></label><label>Musculation<select id="duo-venue"><option value="salle">En salle</option><option value="domicile">À la maison</option></select></label></div><div class="duo-cards"></div><p class="duo-lastwin"></p>';
 const settingsPanel=document.createElement('details');
 settingsPanel.className='duo-adjustments';
 const settingsTitle=document.createElement('summary');settingsTitle.textContent='Adapter le temps et le lieu';
 settingsPanel.append(settingsTitle,q('.duo-settings'));q('.duo-cards').after(settingsPanel);
 const create=(tag,txt)=>{const e=document.createElement(tag);e.textContent=txt;return e};
 const btn=(txt,fn)=>{const b=create('button',txt);b.type='button';b.onclick=fn;return b};
 const mobileLink=create('a','⌚ Importer une course Garmin');mobileLink.className='garmin-shortcut';mobileLink.href='/sillage/?duo=import';q('.ink').append(mobileLink);
 if(run){const pins=create('a','📌 Sorties épinglées');pins.href='/sillage/fiches.html';box.append(pins)}
 const t=q('#duo-time'),v=q('#duo-venue');if(!run)q('.duo-cards').before(v.closest('label'));for(const n of [20,30,45,60,75,90,120])t.add(new Option(n+' minutes',n));
 function settings(){const s=read('duo-settings',{});t.value=s.minutes||'';v.value=s.venue||'salle';settingsTitle.textContent=(s.minutes||s.venue==='domicile')?'Adapter · '+[s.minutes?s.minutes+' min':'',s.venue==='domicile'?'maison':'salle'].filter(Boolean).join(' · '):'Adapter le temps et le lieu'}
 settings();t.onchange=v.onchange=()=>{save('duo-settings',{minutes:t.value,venue:v.value});settings();draw()};
 const review=document.createElement('details');review.innerHTML='<summary>Mon bilan du dimanche</summary><label>Semaine du jour choisi<input type="date"></label><div class="duo-week"></div>';box.append(review);
 const picked=review.querySelector('input');picked.value=today();picked.onchange=week;
 const cloud=document.createElement('details');cloud.innerHTML='<summary>Sauvegarde privée</summary><p data-cloud-status></p><div class="tools"><button type="button">Synchroniser maintenant</button><a href="/?duo=cloud">Ouvrir mon compte FORGE</a></div>';box.append(cloud);cloud.querySelector('button').onclick=()=>window.duoSync?.();
 const inlineStatus=create('small','');inlineStatus.setAttribute('role','status');header.after(inlineStatus);function cloudStatus(){inlineStatus.textContent=window.diaryStatus||'Vérification de la sauvegarde…';q('[data-cloud-status]').textContent=window.diaryStatus||'Vérification de la sauvegarde…'}window.addEventListener('diary-status',cloudStatus);cloudStatus();
 function sessions(){const st=read('sillage-v1',{});return (window.PLAN||[]).map(s=>({...s,...st.edits?.[s.id]}))}
 const kind=s=>/^repos/i.test(s.title)?'repos':/^marche (?![–-]?course)/i.test(s.title)?'marche':'course';
 function lifts(){const db=read('forge-v2-2026',{}),w=(window.FORGE_DATA?.weeks||window.duoWeeks||[]).find(w=>w.start<=today()&&w.end>=today());if(!w)return {};
 const dated=Object.entries(db.calendar||{}).filter(([d])=>d>=today()&&d<=w.end).sort().flatMap(([d,list])=>(Array.isArray(list)?list:[]).map(x=>({date:d,key:x.type})));
 for(const a of dated){const s=w.workouts.find(s=>s.key===a.key&&!db.sessions?.[w.n+'-'+s.key]?.completed);if(s)return {w,s,date:a.date}}
 return {w,s:w.workouts.find(s=>!s.optional&&!db.sessions?.[w.n+'-'+s.key]?.completed)||(w.workouts.every(s=>s.optional)?w.workouts.find(s=>!db.sessions?.[w.n+'-'+s.key]?.completed):null)}}
 let lastCards;
 function draw(){
  const date=today();band.querySelector('blockquote').textContent=dailyLine(date);
  const panel=q('.duo-cards');
  const entries=sessions().filter(s=>s.date>=date&&(!s.status||s.status==='Prévue')).sort((a,b)=>a.date.localeCompare(b.date));
  const s=entries.find(x=>x.date===date)||entries.find(x=>kind(x)==='course'),{w,s:l,date:ld}=lifts();
  const cards=[['Course',s,s?.date],['Force',l,ld]];
  if(!run)cards.reverse();
  header.querySelector('h2').textContent=run&&!entries.some(x=>x.date===date&&kind(x)==='course')?'Aujourd’hui · aucune course prévue':'Aujourd’hui';
  const signature=JSON.stringify([date,cards,t.value,v.value]);
  if(lastCards!==signature){lastCards=signature;panel.replaceChildren();
  for(const [name,session,when] of cards){
   const card=create('div','');card.className='duo-tile';panel.append(card);card.append(create('small',(name==='Course'?'🏃 ':'💪 ')+name+' · '+(when===date?'Aujourd’hui':when?fmt(when):'Prochain créneau')),create('h3',session?(name==='Force'&&session.title===session.title.toLocaleUpperCase('fr-FR')?session.title.charAt(0)+session.title.slice(1).toLocaleLowerCase('fr-FR'):session.title):'Aucune séance prévue'));
   if(!session)continue;
   if(name==='Course'){const mins=+t.value||session.minutes;card.append(create('p',kind(session)==='repos'?'Repos prévu':kind(session)==='marche'?'Marche prévue':session.minutes?Math.min(mins,session.minutes)+' min'+(mins<session.minutes?' disponibles · adaptation à confirmer':' prévues'):'Objectif de distance'));
    card.append(btn('Voir la sortie',()=>{if(run)openRun(session.id,+t.value);else location.href='/sillage/?duo=run&id='+encodeURIComponent(session.id)+'&minutes='+encodeURIComponent(t.value)}))}
   else{card.append(create('p',(session.optional?'Facultative · ':'')+(v.value==='domicile'?'À la maison':'En salle')+(t.value?' · '+t.value+' min':'')));card.append(btn('Voir la séance',()=>{if(!run)openLift(w.n,l.key);else location.href='/?duo=force&week='+w.n+'&key='+encodeURIComponent(l.key)}))}
  }
  }
  const wins=Object.keys(localStorage).filter(k=>k.startsWith('duo-win-'+(run?'course':'force')+'-')).map(k=>read(k,{})).filter(x=>x.text).sort((a,b)=>b.at-a.at);
  q('.duo-lastwin').textContent=wins[0]?'Ta dernière petite victoire · '+wins[0].text:'';
  week();
 }
 function openRun(id,available){const session=plan().find(s=>s.id===id);if(!session)return;switchTab('planning');w=weekOf(session.date);render();edit(session);if(available&&available<session.minutes){document.querySelector('#duration').value=available;document.querySelector('#distance').value='';document.querySelector('#adaptnote').value='Temps disponible : '+available+' min. '+(kind(session)==='course'?'Sortie facile sur plat dans ce créneau.':session.note);document.querySelector('#title').value=kind(session)==='course'?'Sortie facile raccourcie':session.title}}
 function openLift(week,key){window.duoOpenLift?.(week,key,Number(t.value)||null,v.value);document.querySelector('#app')?.scrollIntoView({block:'start'})}
 function week(){
  if(!picked.value)return;const start=new Date(picked.value+'T12:00:00');start.setDate(start.getDate()-(start.getDay()+6)%7);const end=new Date(start);end.setDate(start.getDate()+6);
  const a=day(start),b=day(end),inside=d=>d>=a&&d<=b,st=read('sillage-v1',{}),ss=sessions();
  const logs=(st.logs||[]).filter(x=>x.type==='course'&&inside(x.date));
  const linked=new Set(Object.values(st.links||{}));const manual=ss.filter(s=>s.status==='Réalisée'&&kind(s)==='course'&&!linked.has(s.id)&&inside(s.date));
  const db=read('forge-v2-2026',{}),ls=Object.values(db.sessions||{}).filter(x=>x.completed&&x.completedAt&&inside(day(x.completedAt)));
  const weekbox=q('.duo-week');weekbox.replaceChildren(create('h3',fmt(a)+' – '+fmt(b)),create('p',(logs.length+manual.length)+' sortie(s) · '+ls.length+' séance(s) de force · '+ss.filter(s=>kind(s)==='repos'&&inside(s.date)&&s.status!=='Annulée').length+' repos prévu(s).'),create('p',logs.length?Math.round(logs.reduce((n,x)=>n+Number(x.minutes||0),0))+' min et '+logs.reduce((n,x)=>n+Number(x.km||0),0).toFixed(1)+' km mesurés sur les sorties importées.':'Durée et distance réelles disponibles après import des sorties.'));
  const wins=Object.keys(localStorage).filter(k=>k.startsWith('duo-win-')).map(k=>read(k,{})).filter(x=>x.text&&inside(day(x.at))).sort((a,b)=>b.at-a.at);
  const history=Object.values(db.sessions||{}).filter(x=>x.completed&&x.completedAt).sort((a,b)=>Date.parse(a.completedAt)-Date.parse(b.completedAt)),best=new Map();let progress='';
  for(const log of history){for(const ex of log.items||[]){for(const set of ex.sets||[]){const k=ex.id+'|'+log.venue+'|'+Number(set.kg||0),prev=best.get(k),reps=Number(set.reps);if(prev&&prev.log!==log&&reps>prev.reps&&inside(day(log.completedAt)))progress=ex.name+' · '+prev.reps+' puis '+reps+' répétitions à charge renseignée identique.';if(!prev||reps>prev.reps)best.set(k,{log,reps})}}}
  if(progress)weekbox.append(create('p',progress));if(wins[0])weekbox.append(create('p','À retenir · '+wins[0].text));
 }
 function launch(){const u=new URL(location.href);if(!u.searchParams.has('duo'))return;const action=u.searchParams.get('duo');if(action==='import'&&run)switchTab('transfers');if(action==='run'&&run)openRun(u.searchParams.get('id'),Number(u.searchParams.get('minutes')));if(action==='force'&&!run)openLift(Number(u.searchParams.get('week')),u.searchParams.get('key'));if(action==='cloud'&&!run)window.duoOpenCloud?.();history.replaceState(null,'',location.pathname+location.hash)}
 window.addEventListener('diary-change',()=>{draw()});window.addEventListener('diary-restored',()=>{settings();draw()});window.addEventListener('focus',draw);window.addEventListener('storage',e=>{if(['duo-settings','sillage-v1','forge-v2-2026'].includes(e.key)){settings();draw()}});setInterval(draw,60000);draw();launch();
})();
(()=>{
 const toggle=document.querySelector('.overview-toggle');
 if(!toggle)return;document.querySelector('#training-diary').after(toggle);document.body.classList.add('carnet-ready');
 toggle.onclick=()=>{const open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));document.body.classList.toggle('overview-open',open)};
})();

