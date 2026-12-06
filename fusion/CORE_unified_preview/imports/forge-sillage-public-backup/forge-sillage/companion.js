(function(){
'use strict';
const DATA=window.FORGE_DATA, APP='forge-v2-2026', UI='forge-ui-v2-2026', PIN='forge-pins-v1';
if(!DATA||!Array.isArray(DATA.weeks))return;
const qs=(s,r=document)=>r.querySelector(s);
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','"':'&quot;'}[c]));
function read(k,def){try{let v=JSON.parse(localStorage.getItem(k));return v&&typeof v==='object'?v:def}catch{return def}}
function write(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}}
function isoToday(){const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
function actualWeek(){let d=isoToday();return DATA.weeks.find(w=>w.start<=d&&w.end>=d)||DATA.weeks.find(w=>w.n===1)}
function workout(week,key){return week&&week.workouts.find(s=>s.key===key)}
function done(db,w,key){return Boolean(db.sessions&&db.sessions[w+'-'+key]&&db.sessions[w+'-'+key].completed)}
function count(db,w){return ['A','B','C'].filter(k=>done(db,w,k)).length}
function weekPlan(db,w){if(!w)return null;let tasks=Array.isArray(db.calendar&&db.calendar[isoToday()])?db.calendar[isoToday()]:[];let scheduled=tasks.find(t=>/^[ABCD]$/.test(t.type)&&workout(w,t.type));
 if(scheduled)return {w,s:workout(w,scheduled.type),isToday:true};
 if(tasks.some(t=>t.type==='rest'))return {w,s:null,isToday:true,rest:true};
 let next=w.workouts.find(s=>!s.optional&&!done(db,w.n,s.key));
 if(!next&&w.n===1)return {w,s:null,isToday:false,recovery:true};
 return {w,s:next||null,isToday:false,recovery:w.n===1};
}
function snapshot(w,s,venue){return {key:w.n+'-'+s.key,week:w.n,session:s.key,title:s.title,phase:w.name,mode:w.mode,venue:venue||'salle',warmup:s.warmup||'',captured:new Date().toISOString(),exercises:s.exercises.slice().sort((a,b)=>(a.priority||0)-(b.priority||0)).map(e=>({name:venue==='domicile'&&w.mode==='salle'&&e.home&&e.home!=='Identique'?e.home:e.name,original:e.name,sets:e.planned_sets??e.sets,reps:e.planned_reps??e.reps,rest:e.rest,cue:e.cue,group:e.group,rir:e.planned_rir,tempo:e.tempo,alternative:e.home}))}}
function venueNow(){return read(UI,{}).venue==='domicile'?'domicile':'salle'}
function pinList(){let v=read(PIN,[]);return Array.isArray(v)?v:[]}
function pinned(id){return pinList().some(s=>s.key===id)}
function pin(w,s){const all=pinList(),item=snapshot(w,s,venueNow());if(all.some(x=>x.key===item.key)){showMsg('Séance déjà épinglée.');return}all.unshift(item);if(write(PIN,all.slice(0,20))){showMsg('Séance épinglée et conservée sur cet iPhone.');draw()}else showMsg('Stockage local indisponible.')}
function showMsg(s){let e=qs('#fx-toast');if(!e){e=document.createElement('div');e.id='fx-toast';e.className='fx-toast';e.setAttribute('role','status');document.body.append(e)}e.textContent=s;e.classList.add('on');clearTimeout(window.__fxTO);window.__fxTO=setTimeout(()=>e.classList.remove('on'),3000)}
function currentId(){const p=read(UI,{});const w=DATA.weeks.find(x=>x.n===Number(p.week))||actualWeek();return w?{w,s:workout(w,p.session||'A')||w.workouts[0]}:null}
function openSession(w,s,home){const b=document.createElement('button');b.type='button';b.dataset.openSession=w.n+'|'+s.key;b.hidden=true;document.body.append(b);b.click();b.remove();if(home&&w.mode==='salle'){setTimeout(()=>{const btn=qs('[data-venue="domicile"]');if(btn)btn.click()},100)}}
let focus=null;
function ensureDialog(){let dlg=qs('#fx-focus-dialog');if(dlg)return dlg;dlg=document.createElement('dialog');dlg.id='fx-focus-dialog';dlg.className='fx-focus-dialog';dlg.innerHTML='<div class="fx-focus-shell"><div class="fx-focus-top"><div><div class="fx-kicker">MODE SÉANCE · FORGE</div><div id="fx-focus-title" class="fx-focus-title"></div></div><button class="fx-quiet" data-fx="focus-close" aria-label="Fermer le mode séance">✕ Fermer</button></div><div id="fx-focus-body" aria-live="polite"></div><div class="fx-focus-actions"><button data-fx="focus-prev" class="fx-quiet">← Précédent</button><button data-fx="focus-next" class="fx-action">Suivant →</button></div><div class="fx-focus-foot">Les séries effectuées se valident dans la fiche FORGE · Arrête en cas de douleur inhabituelle.</div></div>';document.body.append(dlg);return dlg}
function focusOpen(item){if(!item||!item.exercises||!item.exercises.length)return;focus={item,index:0};focusRender();let dlg=ensureDialog();if(!dlg.open)dlg.showModal()}
function focusRender(){if(!focus)return;const {item,index}=focus,e=item.exercises[index];ensureDialog();qs('#fx-focus-title').textContent=item.title+' · '+(index+1)+' / '+item.exercises.length;qs('#fx-focus-body').innerHTML='<div class="fx-progress"><span style="width:'+((index+1)/item.exercises.length*100)+'%"></span></div><div class="fx-movement"><div class="fx-kicker">'+escape(e.group||'Exercice')+'</div><h2>'+escape(e.name)+'</h2><div class="fx-big-metrics"><div><small>SÉRIES</small><strong>'+escape(e.sets)+'</strong></div><div><small>RÉP. / DURÉE</small><strong>'+escape(e.reps)+'</strong></div><div><small>REPOS</small><strong>'+escape(e.rest||'Libre')+'</strong></div></div><p class="fx-cue">'+escape(e.cue||'Mouvement contrôlé dans une amplitude confortable.')+'</p><div class="fx-detail">RIR : '+escape(e.rir??'—')+(e.tempo?' · Tempo : '+escape(e.tempo):'')+'</div></div>';qs('[data-fx="focus-prev"]').disabled=index===0;qs('[data-fx="focus-next"]').textContent=index===item.exercises.length-1?'Terminer ✓':'Suivant →'}
function focusClose(){const d=qs('#fx-focus-dialog');if(d&&d.open)d.close();focus=null}
function pinsDialog(){let d=qs('#fx-pins-dialog');if(!d){d=document.createElement('dialog');d.id='fx-pins-dialog';d.className='fx-pins-dialog';d.innerHTML='<div class="fx-pins-top"><div><div class="fx-kicker">BIBLIOTHÈQUE HORS LIGNE</div><h2>Séances épinglées</h2></div><button class="fx-quiet" data-fx="pins-close">✕ Fermer</button></div><p>Une copie de chaque fiche est conservée sur cet appareil et consultable sans connexion, si les ressources du site ont été chargées.</p><div id="fx-pins-list"></div>';document.body.append(d)}const all=pinList();qs('#fx-pins-list').innerHTML=all.length?all.map((x,i)=>'<article class="fx-pinned-row"><div><b>'+escape(x.title)+'</b><small>Semaine '+x.week+' · '+escape(x.venue==='domicile'?'Maison':'Salle')+' · '+x.exercises.length+' exercices</small></div><div class="fx-mini-actions"><button class="fx-action" data-fx="pin-open" data-i="'+i+'">Consulter</button><button class="fx-quiet" data-fx="pin-remove" data-i="'+i+'">Retirer</button></div></article>').join(''):'<p class="fx-empty">Aucune séance épinglée. Ouvre une séance pour l’ajouter ici.</p>';if(!d.open)d.showModal()}
function section(db,w){const p=weekPlan(db,w),n=pinList().length, target=w.n===1?0:3,completed=count(db,w),prior=DATA.weeks.find(x=>x.n===w.n-1),prev=prior?count(db,prior):null;
let headline=p.rest?'Repos / mobilité noté dans ton agenda':p.s?(p.isToday?'Séance prévue aujourd’hui':'Prochaine séance non validée'):(w.n===1?'Récupération post-trail':'Aucune séance obligatoire aujourd’hui');
let description=p.s?escape(p.s.title)+' · Semaine '+w.n+(w.n===1?' · Facultative':''):w.n===1?'Cette semaine privilégie la récupération. Marche douce ou repos complet selon tes sensations.':'Planifie ta prochaine séance depuis ton agenda FORGE.';
let buttons=p.s?'<button class="fx-action" data-fx="open" data-week="'+w.n+'" data-session="'+p.s.key+'">Ouvrir la séance</button><button class="fx-quiet" data-fx="focus" data-week="'+w.n+'" data-session="'+p.s.key+'">Mode séance</button>'+(w.mode==='salle'?'<button class="fx-quiet" data-fx="home" data-week="'+w.n+'" data-session="'+p.s.key+'">Faire à la maison</button>':'')+'<button class="fx-quiet" data-fx="pin" data-week="'+w.n+'" data-session="'+p.s.key+'">Épingler</button>':'<button class="fx-quiet" data-fx="agenda">Voir mon agenda</button>';
const evol=prev===null?'—':(completed-prev>0?'+':'')+(completed-prev)+' séance'+(Math.abs(completed-prev)>1?'s':'');
return '<section id="fx-suite" class="fx-suite" aria-label="Mon entraînement en un coup d’œil"><div class="fx-suite-heading"><span class="fx-kicker">MES DEUX CARNETS · FORGE / SILLAGE</span><button class="fx-quiet" data-fx="pins">📌 Épinglées ('+n+')</button></div><div class="fx-grid"><article class="fx-glass fx-today"><div class="fx-kicker">AUJOURD’HUI · '+escape(new Date().toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'long'}))+'</div><h2>'+headline+'</h2><p>'+description+'</p><div class="fx-buttons">'+buttons+'</div></article><article class="fx-glass fx-week"><div class="fx-kicker">BILAN HEBDOMADAIRE · S'+w.n+'</div><h2>Prévu · Réalisé · Évolution</h2><div class="fx-triad"><div><small>PRÉVU</small><strong>'+target+'</strong><span>'+ (w.n===1?'Séances obligatoires':'Séances principales')+'</span></div><div><small>RÉALISÉ</small><strong>'+completed+'</strong><span>Validées dans FORGE</span></div><div><small>ÉVOLUTION</small><strong>'+evol+'</strong><span>Vs semaine précédente</span></div></div><div class="fx-week-note">'+(w.n===1?'Les séances de récupération sont toutes facultatives.':'Données issues des séances réellement validées.')+'</div></article></div></section>'
}
function draw(){const app=qs('#app'),hero=qs('#app .strength-overview');if(!app||!hero)return;if(qs('#fx-suite'))return;const w=actualWeek();if(!w)return;hero.insertAdjacentHTML('beforebegin',section(read(APP,{sessions:{}}),w))}
function onProgramme(){const bar=qs('#app .session-actions');if(bar&&!qs('#fx-pin-current',bar)){const b=document.createElement('button');b.type='button';b.id='fx-pin-current';b.className='fx-quiet';b.dataset.fx='pin-current';b.textContent='📌 Épingler cette séance';bar.append(b)}}
const root=qs('#app');if(root){let queued=false;new MutationObserver(()=>{if(queued)return;queued=true;queueMicrotask(()=>{queued=false;draw();onProgramme()})}).observe(root,{childList:true,subtree:false});draw();onProgramme()}
document.addEventListener('click',ev=>{const b=ev.target.closest('[data-fx]');if(!b)return;const a=b.dataset.fx;let w=DATA.weeks.find(x=>x.n===Number(b.dataset.week));let s=workout(w,b.dataset.session);
if(a==='open'&&s)openSession(w,s,false);
if(a==='home'&&s)openSession(w,s,true);
if(a==='agenda'){const nav=qs('[data-nav="agenda"]');if(nav)nav.click()}
if(a==='focus'&&s)focusOpen(snapshot(w,s,venueNow()));
if(a==='pin'&&s)pin(w,s);
if(a==='pin-current'){const id=currentId();if(id&&id.s)pin(id.w,id.s)}
if(a==='pins')pinsDialog();
if(a==='pins-close'){const d=qs('#fx-pins-dialog');if(d&&d.open)d.close()}
if(a==='pin-open'){const item=pinList()[Number(b.dataset.i)];const d=qs('#fx-pins-dialog');if(d&&d.open)d.close();focusOpen(item)}
if(a==='pin-remove'){const items=pinList();items.splice(Number(b.dataset.i),1);write(PIN,items);pinsDialog();draw()}
if(a==='focus-close')focusClose();
if(a==='focus-prev'&&focus){focus.index=Math.max(0,focus.index-1);focusRender()}
if(a==='focus-next'&&focus){if(focus.index===focus.item.exercises.length-1)focusClose();else{focus.index++;focusRender()}}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')focus=null});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){const suite=qs('#fx-suite');if(suite)suite.remove();draw()}});
})();