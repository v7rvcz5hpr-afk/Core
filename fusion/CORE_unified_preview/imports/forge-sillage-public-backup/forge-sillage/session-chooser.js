
(function(){
'use strict';
const ROOT='forge-session-chooser',STORE='forge-session-chooser-v1';
const G=[
{id:'upper',name:'Haut du corps · Force équilibrée',focus:'Pectoraux, dos, épaules et bras',warm:'5 min cardio facile, 5 min mobilité épaules/omoplates, 5 min de séries progressives sans fatigue',cool:'10 min marche calme, mobilité pectoraux et dos + 5 min de notes',items:[
['Développé couché barre',4,'6–8','2 min 30','Omoplates stables, trajectoire contrôlée'],['Tractions strictes',4,'5–8','2 min 30','Amplitude maîtrisée, aucune répétition forcée'],['Rowing poitrine appuyée',3,'8–10','2 min','Éviter l’élan et garder le dos stable'],['Développé incliné haltères',3,'8–12','90 s','Ne pas chercher l’échec'],['Développé épaules assis',3,'8–10','2 min','Amplitude confortable'],['Élévations latérales',3,'12–15','60 s','Mouvement lent et contrôlé'],['Curl marteau',3,'10–12','60 s','Coudes près du corps'],['Extension triceps corde',3,'10–12','60 s','Coude fixe, pas d’élan']]},
{id:'lower',name:'Bas du corps · Force & stabilité',focus:'Quadriceps, chaîne postérieure et gainage',warm:'5 min vélo facile, 5 min mobilité hanches/chevilles, 5 min séries progressives du squat',cool:'10 min marche lente, 5 min mobilité douce hanches/chevilles',items:[
['Squat barre',4,'5–6','3 min','Profondeur contrôlée et gainage constant'],['Soulevé de terre roumain',3,'7–9','2 min 30','Charnière de hanche, dos neutre'],['Fentes bulgares',3,'8 / jambe','2 min','Ne pas aller à l’échec'],['Presse à cuisses',3,'10','2 min','Amplitude confortable sans décoller le bassin'],['Leg curl',3,'10–12','75 s','Contrôle de la descente'],['Pallof press',3,'10 / côté','60 s','Bassin stable'],['Mollets debout',3,'12–15','60 s','Pause en haut'],['Leg extension',2,'12','60 s','Charge modérée']]},
{id:'push',name:'Push · Pectoraux / épaules / triceps',focus:'Poussée polyarticulaire et isolation',warm:'6 min cardio facile, 4 min épaules, 5 min montée en charge au développé',cool:'10 min retour au calme, 5 min mobilité douce',items:[
['Développé couché barre',4,'5–7','3 min','Conserver 2 répétitions en réserve'],['Développé incliné haltères',3,'8–10','2 min','Descente contrôlée'],['Développé militaire assis',3,'6–8','2 min 30','Éviter le cambrage'],['Pompes lestées ou guidées',3,'8–12','90 s','Version facile si fatigue'],['Élévations latérales',3,'12–15','60 s','Épaules basses'],['Extension triceps poulie',3,'10–12','75 s','Pas d’élan'],['Écartés poulie',2,'12–15','60 s','Amplitude confortable'],['Extension triceps au-dessus de la tête',2,'12','60 s','Option facultative']]},
{id:'pull',name:'Pull · Dos / biceps',focus:'Tractions, tirages et muscles scapulaires',warm:'5 min cardio facile, 5 min mobilité épaules, 5 min tirages progressifs',cool:'10 min marche, 5 min mobilité haut du dos',items:[
['Tractions strictes',4,'5–8','3 min','Technique stricte'],['Rowing barre ou T-bar',4,'6–8','2 min 30','Tronc stable, pas d’élan'],['Tirage vertical poulie',3,'9–11','90 s','Tirer les coudes vers le bas'],['Rowing poulie basse',3,'10–12','90 s','Amplitude maîtrisée'],['Face pull',3,'12–15','60 s','Omoplates contrôlées'],['Curl barre EZ',3,'8–10','75 s','Pas de balancement'],['Curl incliné haltères',2,'10–12','60 s','Mouvement lent'],['Oiseau sur banc',2,'12–15','60 s','Ne pas hausser les épaules']]},
{id:'full',name:'Full body · Polyarticulaires',focus:'Séance complète haut et bas du corps',warm:'5 min cardio facile, 5 min mobilité globale, 5 min montées progressives',cool:'10 min marche, 5 min retour au calme',items:[
['Squat barre ou goblet',3,'6–8','2 min 30','Technique avant charge'],['Développé couché',3,'6–8','2 min 30','Stabilité des appuis'],['Rowing horizontal',3,'8–10','2 min','Dos stable'],['Soulevé de terre roumain',3,'8','2 min','Éviter la fatigue lombaire'],['Tractions assistées ou strictes',3,'6–8','2 min','Amplitude confortable'],['Pallof press',3,'10 / côté','60 s','Résister à la rotation'],['Fentes arrière',2,'10 / jambe','75 s','Option si bonne récupération'],['Élévations latérales',2,'12–15','60 s','Optionnel']]},
{id:'tech',name:'Technique & reprise légère',focus:'Renforcer les gestes sans rechercher de performance',warm:'8 min marche ou vélo, 7 min mobilité générale',cool:'15 min récupération et mobilité douce',items:[
['Goblet squat léger',3,'8','90 s','Se concentrer sur la trajectoire'],['Développé guidé léger',3,'10','90 s','Aucun effort maximal'],['Tirage horizontal léger',3,'10','90 s','Tronc stable'],['Hip hinge sans charge',3,'10','75 s','Apprendre le mouvement'],['Face pull élastique ou poulie',2,'12','60 s','Mobilité scapulaire'],['Dead bug',2,'8 / côté','60 s','Respiration contrôlée'],['Marche inclinée très douce',1,'10 min','—','Sans essoufflement'],['Mobilité hanches / dos',1,'8 min','—','Amplitude confortable']]},
{id:'recovery',name:'Récupération · Salle',focus:'Bouger facilement, sans fatigue supplémentaire',warm:'10 min vélo à faible intensité, 10 min mobilité douce',cool:'15 min respiration, relâchement et compte rendu',items:[
['Marche ou vélo facile',1,'15 min','—','Intensité permettant de parler'],['Mobilité thoracique',2,'8 / côté','45 s','Aucune douleur'],['Tirage horizontal très léger',2,'12','60 s','Laisser au moins 5 reps en réserve'],['Face pull très léger',2,'12','60 s','Ne pas forcer'],['Bird-dog',2,'8 / côté','45 s','Stabilité du bassin'],['Étirement actif doux',1,'8 min','—','Sans amplitudes forcées']]}
];
const T=[
{id:'circuit-trx',name:'Circuit TRX · Full body',format:'Circuit',needs:'trx',focus:'Corps entier, technique et gainage',work:[
['Squat assisté TRX','10–12 reps','Descendre sans douleur'],['Rowing TRX','8–12 reps','Garder le buste gainé'],['Pompes au sol ou inclinées','8–12 reps','Garder le dos aligné'],['Fente arrière TRX','8 / jambe','Garder un appui stable'],['Planche','30–40 s','Respiration régulière']]},
{id:'emom-band',name:'EMOM · Élastiques',format:'EMOM',needs:'band',focus:'Alternance poussée, tirage et jambes',work:[
['Minute 1 : tirage élastique','10–12 reps','Puis repos sur la minute'],['Minute 2 : pompes inclinées','8–10 reps','Technique régulière'],['Minute 3 : squat poids du corps','10–12 reps','Sans vitesse imposée'],['Minute 4 : gainage','30–35 s','Garder du temps de repos']]},
{id:'e2mom-trx',name:'E2MOM · TRX force',format:'E2MOM',needs:'trx',focus:'Poussée, tirage, jambes avec récupération',work:[
['Bloc 1 : rowing TRX','8–12 reps','Repos jusqu’à la fin des 2 min'],['Bloc 2 : squat assisté TRX','10–12 reps','Contrôle en descente'],['Bloc 3 : pompes inclinées','8–10 reps','Éviter l’échec'],['Bloc 4 : planche latérale','25 s / côté','Respirer calmement']]},
{id:'amrap-body',name:'AMRAP maîtrisé · Sans matériel',format:'AMRAP',needs:'body',focus:'Circuit au rythme choisi, sans recherche de record',work:[
['Squat poids du corps','12 reps','Amplitude contrôlée'],['Pompes adaptées','8 reps','Mur, genoux ou sol'],['Fentes arrière','6 / jambe','Appuis stables'],['Bird-dog','8 / côté','Pas de vitesse'],['Gainage ventral','25 s','Maintenir une respiration fluide']]},
{id:'fortime-body',name:'For Time · Fonctionnel modéré',format:'For Time',needs:'body',focus:'Terminer les tours propres sous une limite de durée',work:[
['Squat au poids du corps','12 reps','Rester fluide'],['Pompes adaptées','8 reps','Arrêter avant l’échec'],['Mountain climber lent','20 alternées','Bassin stable'],['Fentes arrière','8 / jambe','Réduire si les jambes sont fatiguées'],['Gainage','25 s','Respiration contrôlée']]},
{id:'circuit-band',name:'Circuit · Élastiques',format:'Circuit',needs:'band',focus:'Dos, épaules et hanches',work:[
['Rowing élastique','12 reps','Contrôler le retour'],['Développé poitrine élastique','10 reps','Tension modérée'],['Good morning élastique','10 reps','Dos neutre'],['Élévations latérales élastique','10 reps','Sans hausser les épaules'],['Pallof press élastique','8 / côté','Résister à la rotation']]},
{id:'amrap-trx',name:'AMRAP TRX · Haut du corps',format:'AMRAP',needs:'trx',focus:'Dos, épaules, pectoraux et gainage',work:[
['Rowing TRX','10 reps','Adapter l’inclinaison'],['Pompes TRX inclinées ou au sol','8 reps','Stabiliser les épaules'],['Face pull TRX léger','10 reps','Amplitude confortable'],['Planche','30 s','Garder le bassin stable']]},
{id:'mobility',name:'Mobilité · Récupération active',format:'Mobilité',needs:'body',focus:'Dérouiller articulations et relâcher les tensions',work:[
['Respiration calme','2 min','Cadence confortable'],['Mobilité cheville','8 / côté','Sans douleur'],['Ouverture thoracique','8 / côté','Ne pas forcer'],['Cat-cow','10 répétitions','Coordonner souffle et geste'],['Bird-dog','8 / côté','Stabilité'],['Marche facile sur place','3–5 min','Sans essoufflement']]}
];
const defaults={venue:'travel',duration:30,energy:'normal',equipment:'mix',id:'circuit-trx'};
let stored={};
try{stored=JSON.parse(localStorage.getItem(STORE)||'{}')||{}}catch{}
let state={...defaults,...(stored.settings||{})},history=Array.isArray(stored.history)?stored.history:[], opened=false, preview=null,canvases=[],activePage=0;
const epoch=()=>new Date().toISOString();
const store=()=>{try{localStorage.setItem(STORE,JSON.stringify({settings:state,history:history.slice(0,80)}));}catch(e){}};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const names={gym:'Salle de musculation',travel:'Maison / déplacement',fatigue:'Fatigué',normal:'Normal',fresh:'En forme'};
const has=t=>t.needs==='body'||state.equipment==='mix'||state.equipment===t.needs;
const available=()=>state.venue==='gym'?G:T.filter(has);
const choose=()=>available().find(t=>t.id===state.id)||available()[0]||T.find(t=>t.id==='mobility');
const beforeTrail=()=>new Date().toISOString().slice(0,10)<='2026-11-21';
const afterTrail=()=>{const x=new Date().toISOString().slice(0,10);return x>='2026-11-22'&&x<='2026-12-05'};
const fatigue=()=>state.energy==='fatigue';
function normalized(){
 const selected=choose();
 if(!selected)return null;
 const gym=state.venue==='gym';
 const actualDuration=gym?Number(state.duration||90):(fatigue()?Math.min(20,Number(state.duration||20)):Number(state.duration||30));
 const rir=state.energy==='fatigue'?'4–5':state.energy==='fresh'?'2':'2–3';
 const treatRecovery=fatigue()&&!gym&&['AMRAP','For Time','EMOM','E2MOM'].includes(selected.format);
 const t=treatRecovery?T.find(x=>x.id==='mobility'):selected;
 const n=actualDuration===20?12:actualDuration===30?20:26;
 const time= gym?{warm:15,main:actualDuration-30,cool:15}:{warm:actualDuration===20?4:actualDuration===30?5:7,main:n,cool:actualDuration===20?4:actualDuration===30?5:7};
 const max=gym?(fatigue()?4:actualDuration===90?6:actualDuration===105?7:8):t.work.length;
 const exercises=gym?t.items.slice(0,max).map((x,i)=>({name:x[0],sets:Math.max(1,x[1]-(fatigue()?1:0)),reps:x[2],rest:x[3],cue:x[4]})):t.work.map(x=>({name:x[0],reps:x[1],cue:x[2]}));
 const mainLabel=gym?`${exercises.length} exercices • ${time.main} min prévues`:(t.format==='EMOM'?`EMOM ${n} min : enchaînement par minute, repos inclus`:t.format==='E2MOM'?`E2MOM ${n} min : nouveau bloc toutes les 2 min`:t.format==='AMRAP'?`AMRAP ${n} min : tours de qualité à allure choisie`:t.format==='For Time'?`For Time : ${actualDuration===20?2:actualDuration===30?3:4} tours, plafond ${n} min`:t.format==='Circuit'?`${actualDuration===20?2:actualDuration===30?3:4} tours à allure maîtrisée • ${n} min environ`:`Mobilité en continu • ${n} min`);
 return {t,source:selected,gym,time,exercises,rir,mainLabel,duration:actualDuration,adapted:t.id!==selected.id};
}
const css=`
#${ROOT}{color:#edf8ef;scroll-margin-top:25px;border:1px solid #577d71;border-radius:18px;margin:17px 0 25px;background:linear-gradient(135deg,#153230,#1b2e3a);padding:18px;box-shadow:0 11px 30px #0002}
#${ROOT} *{box-sizing:border-box}
#${ROOT} .fs-top{display:flex;justify-content:space-between;gap:12px;align-items:center}
#${ROOT} h2{color:#f6fff6;font-size:clamp(21px,4.7vw,27px);margin:6px 0 8px}
#${ROOT} h3{color:#f2fff1;font-size:17px;margin:0}
#${ROOT} p{margin:5px 0 12px;color:#bfd5ca;line-height:1.54;font-size:13px}
#${ROOT} .fs-eyebrow{font:750 11px/1.2 system-ui;letter-spacing:1.1px;color:#9fe2c6}
#${ROOT} button{font:750 13px/1.28 system-ui;min-height:44px;cursor:pointer;border:1px solid #698b7e;background:#26464b;color:#f3fff1;border-radius:10px;padding:10px 12px}
#${ROOT} button:focus-visible,#${ROOT} select:focus-visible,#${ROOT} input:focus-visible,#${ROOT} textarea:focus-visible{outline:3px solid #f3c989;outline-offset:2px}
#${ROOT} .fs-primary{background:#ddf0d5;color:#163327;border-color:#ddf0d5}
#${ROOT} .fs-controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:14px 0}
#${ROOT} label{display:flex;flex-direction:column;gap:7px;color:#c8e1d4;font-size:12px;font-weight:700}
#${ROOT} select,#${ROOT} input,#${ROOT} textarea{width:100%;min-width:0;min-height:45px;border:1px solid #63877c;border-radius:9px;background:#122631;color:#f0fff5;padding:10px 12px;font-size:16px}
#${ROOT} textarea{resize:vertical;min-height:64px}
#${ROOT} .fs-stat{border:1px solid #426a5f;background:#1d3840;border-radius:13px;padding:13px;margin:12px 0}
#${ROOT} .fs-ribbon{display:flex;flex-wrap:wrap;gap:7px;margin:10px 0}
#${ROOT} .fs-ribbon span{font-size:12px;padding:5px 9px;border-radius:8px;background:#31524b;color:#def5e3}
#${ROOT} .fs-warn{color:#f3dec4;background:#4a3c31;border-left:3px solid #f5be87;border-radius:8px;padding:12px;line-height:1.5;font-size:12px}
#${ROOT} .fs-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
#${ROOT} .fs-ex{background:#172e36;border:1px solid #416157;border-radius:11px;padding:13px;min-width:0}
#${ROOT} .fs-ex b{color:#f1fff0;font-size:14px;line-height:1.4;display:block}
#${ROOT} .fs-ex p{font-size:12px;margin:6px 0 0}
#${ROOT} .fs-ex .fs-prescription{color:#d0edc8;font-size:12px;font-weight:800}
#${ROOT} .fs-buttons{display:flex;flex-wrap:wrap;gap:8px;margin:15px 0}
#${ROOT} .fs-buttons button{flex:1 1 125px}
#${ROOT} .fs-footnote{font-size:11px;color:#a9c7b9}
#${ROOT} .fs-history{padding-top:14px;border-top:1px solid #446a5e;margin-top:14px}
#${ROOT} .fs-history-item{font-size:12px;border-bottom:1px solid #375550;padding:9px 0;color:#c7e1d4}
#${ROOT} [hidden]{display:none!important}
.fs-modal{position:fixed;inset:0;z-index:100020;background:#061116f2;display:flex;align-items:center;justify-content:center;padding:calc(env(safe-area-inset-top) + 8px) 10px calc(env(safe-area-inset-bottom) + 8px)}
.fs-modal-body{width:min(100%,490px);max-height:100%;overflow:auto;border:1px solid #6d9386;background:#182b30;border-radius:14px;padding:12px;color:#eef8f1}
.fs-modal-top{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:10px;font:750 14px system-ui}
.fs-modal button{cursor:pointer;min-height:44px;color:#f1fff0;background:#27474d;border:1px solid #67887b;border-radius:9px;padding:8px 12px;font:700 13px system-ui}
.fs-modal button:disabled{opacity:.35}
.fs-modal img{display:block;max-width:100%;height:auto;max-height:62vh;margin:0 auto;border-radius:8px}
.fs-modal-actions{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:11px 0}
.fs-modal .fs-primary{background:#dbefd4;border-color:#dbefd4;color:#173729}
.fs-modal .fs-help{font-size:12px;color:#bcd3c9;line-height:1.5}
@media(max-width:680px){
#${ROOT}{padding:14px;margin:13px 0}
#${ROOT} .fs-controls,#${ROOT} .fs-grid{grid-template-columns:1fr}
#${ROOT} .fs-top{align-items:flex-start}
#${ROOT} button{min-height:46px}
}
`;
const st=document.createElement('style');st.textContent=css;st.id=ROOT+'-style';document.head.appendChild(st);
function isHome(){return !!document.querySelector('.strength-overview');}
function mount(){
 if(!isHome()||document.getElementById(ROOT))return;
 const anchor=document.querySelector('.strength-overview');
 if(!anchor)return;
 const section=document.createElement('section');section.id=ROOT;
 anchor.insertAdjacentElement('afterend',section);
 render();
}
let sched=false;
new MutationObserver(()=>{if(sched)return;sched=true;(window.requestAnimationFrame||function(f){setTimeout(f,16)})(()=>{sched=false;mount();});}).observe(document.body,{childList:true,subtree:true});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
function options(xs,v){return xs.map(([value,label])=>`<option value="${esc(value)}" ${String(value)===String(v)?'selected':''}>${esc(label)}</option>`).join('')}
function render(){
 const root=document.getElementById(ROOT);if(!root)return;
 const candidates=available();
 if(!candidates.some(s=>s.id===state.id)){state.id=candidates[0]?.id||'mobility';store();}
 const data=normalized();if(!data)return;
 const info=beforeTrail()?'Jusqu’au 21 novembre, privilégie exclusivement tes séances pré-trail. Évite les séances lourdes et les formats intensifs avant le départ.':afterTrail()?'Après le 75 km, privilégie la récupération et la reprise au poids du corps pendant environ deux semaines, selon tes sensations.':'Progression proposée : privilégie la qualité, le contrôle et la régularité plutôt que l’échec musculaire.';
 const titles=candidates.map(v=>[v.id,v.name]);
 const actualInfo=data.adapted?'La fatigue a remplacé le format intensif choisi par une séance de mobilité.':fatigue()?'Volume réduit et effort facile : écourter davantage en cas de fatigue importante.':state.energy==='fresh'?'Séance complète, sans chercher de record ni l’échec.':'Format standard avec répétitions en réserve.';
 root.innerHTML=`
 <div class="fs-top">
 <div><div class="fs-eyebrow">FORGE · BIBLIOTHÈQUE PERSONNALISABLE</div><h2>Choisir ma séance du moment</h2></div>
 <button type="button" data-fs-act="toggle" aria-expanded="${opened}">${opened?'Réduire':'Choisir'}</button></div>
 <p>Choisis un lieu, le temps disponible, ton matériel et ton état de forme. Pas de chronomètre ni de suivi en direct.</p>
 <div class="fs-ribbon"><span>${state.venue==='gym'?'Salle':'Maison / déplacement'}</span><span>${data.duration} min</span><span>${esc(names[state.energy]||'Normal')}</span><span>${esc(data.t.format||'Musculation classique')}</span></div>
 <div id="fs-expanded" ${opened?'':'hidden'}>
 <div class="fs-controls">
 <label>Contexte<select data-fs-select="venue">${options([['gym','Salle de musculation'],['travel','Maison / déplacement']],state.venue)}</select></label>
 <label>Temps disponible<select data-fs-select="duration">${options(state.venue==='gym'?[[90,'1 h 30'],[105,'1 h 45'],[120,'2 heures']]:[[20,'20 min'],[30,'30 min'],[40,'40 min']],state.duration)}</select></label>
 <label>Forme du moment<select data-fs-select="energy">${options([['fatigue','Fatigué : réduire'],['normal','Normal'],['fresh','En forme']],state.energy)}</select></label>
 ${state.venue==='travel'?`<label>Matériel disponible<select data-fs-select="equipment">${options([['mix','TRX + élastiques'],['trx','TRX'],['band','Élastiques'],['body','Poids du corps']],state.equipment)}</select></label>`:''}
 <label style="grid-column:1/-1">Séance ou format<select data-fs-select="id">${options(titles,state.id)}</select></label>
 </div>
 <p class="fs-warn">${esc(info)}</p>
 <div class="fs-stat">
 <h3>${esc(data.t.name)}</h3><p>${esc(data.t.focus)}</p>
 <div class="fs-ribbon"><span>Échauffement ${data.time.warm} min</span><span>Bloc ${data.time.main} min</span><span>Retour au calme ${data.time.cool} min</span><span>RIR ${esc(data.rir)}</span></div>
 <p><b>${esc(data.mainLabel)}</b></p><p>${esc(actualInfo)}</p>
 ${data.gym?'<p>1 h 30 correspond à ton créneau disponible, pas à une obligation de remplir toute la durée. Si tu es fatigué, arrête plus tôt.</p>':''}
 ${!data.gym?'<p>Les formats EMOM, E2MOM, AMRAP et For Time décrivent seulement la structure. Aucun minuteur n’est lancé sur FORGE.</p>':''}
 </div>
 <h3 style="margin:14px 0 9px">Exercices détaillés</h3>
 <div class="fs-grid">${data.exercises.map((x,i)=>`<div class="fs-ex"><b>${i+1}. ${esc(x.name)}</b><p class="fs-prescription">${data.gym?`${x.sets} séries × ${esc(x.reps)} · Repos ${esc(x.rest)}`:esc(x.reps)}</p><p>${esc(x.cue)}</p></div>`).join('')}</div>
 <div class="fs-stat"><b>Avant : </b>${esc(data.gym?data.t.warm:'Mobilité et marche légère, sans fatigue')}.<p><b>Après : </b>${esc(data.gym?data.t.cool:'4 à 7 min de retour au calme et respiration')}</p></div>
 <div class="fs-buttons">
 <button type="button" class="fs-primary" data-fs-act="sheet">Exporter la séance · PDF / PNG</button>
 <button type="button" data-fs-act="save-plan">Ajouter à mon carnet</button>
 </div>
 <h3>Après la séance · bilan rapide</h3>
 <div class="fs-controls">
 <label>Durée réellement effectuée (min)<input id="fs-actual-min" type="number" min="1" max="300" step="1" inputmode="numeric" placeholder="Facultatif"></label>
 <label>Effort ressenti / 10<select id="fs-actual-rpe">${options([['','Non renseigné'],['2','2 · Facile'],['3','3'],['4','4'],['5','5'],['6','6'],['7','7'],['8','8'],['9','9 · Très difficile']], '')}</select></label>
 <label style="grid-column:1/-1">Notes de séance<textarea id="fs-note" maxlength="250" placeholder="Charge, sensations, fatigue, ajustements…"></textarea></label>
 </div>
 <button type="button" class="fs-primary" style="width:100%" data-fs-act="complete">Marquer la séance réalisée</button>
 <p class="fs-footnote">Les nouveaux choix et bilans sont enregistrés localement dans ce navigateur. Ils ne remplacent pas l’historique Garmin ni les séances validées du programme principal.</p>
 <div class="fs-history"><h3>Dernières séances de cette bibliothèque</h3>${history.length?history.slice(0,5).map(x=>`<div class="fs-history-item">${esc(x.date.slice(0,10))} · <b>${esc(x.title)}</b> · ${esc(x.status)} · ${esc(x.duration)} min</div>`).join(''):'<p>Aucune séance de cette bibliothèque encore enregistrée.</p>'}</div>
 </div>`;
}
function saveLog(status){
 const d=normalized();if(!d)return;
 const actual=document.getElementById('fs-actual-min')?.value,notes=document.getElementById('fs-note')?.value||'',rpe=document.getElementById('fs-actual-rpe')?.value||'';
 if(status==='réalisée'&&actual&&(Number(actual)<1||Number(actual)>300)){alert('Durée réelle invalide.');return;}
 history.unshift({date:epoch(),title:d.t.name,status,duration:actual&&status==='réalisée'?Number(actual):d.duration,rpe,notes:notes.slice(0,250),venue:state.venue,energy:state.energy,source:d.source.id});
 store();render();alert(status==='réalisée'?'Séance enregistrée dans ce navigateur.':'Séance ajoutée à ton carnet local.');
}
function contextText(d){return `${d.t.name} · ${d.duration} min · ${d.gym?'Salle':'Maison/déplacement'} · ${names[state.energy]} · RIR ${d.rir}`;}
function fit(ctx,text,width,max,min){let s=max;while(s>min){ctx.font=`800 ${s}px system-ui,-apple-system,sans-serif`;if(ctx.measureText(text).width<=width)break;s-=2;}return s;}
function wrap(ctx,text,width){
 const words=String(text||'').split(/\s+/).filter(Boolean),out=[];let line='';
 for(let w of words){let t=line?line+' '+w:w;if(line&&ctx.measureText(t).width>width){out.push(line);line=w;}else line=t;}
 if(line)out.push(line);return out;
}
function draw(d,page,total){
 const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350;
 const c=canvas.getContext('2d',{alpha:false});
 c.fillStyle='#0e1d24';c.fillRect(0,0,1080,1350);c.fillStyle='#b5ebc7';c.fillRect(0,0,1080,11);
 c.fillStyle='#def6dc';c.font='850 63px system-ui';c.fillText('FORGE.',58,97);
 c.fillStyle='#b9d2c8';c.font='600 25px system-ui';c.textAlign='right';c.fillText('MON CARNET DE SPORT',1021,88);c.textAlign='left';
 c.fillStyle='#95debd';c.font='750 28px system-ui';c.fillText('SÉANCE PERSONNALISÉE · '+(d.gym?'SALLE':'DÉPLACEMENT'),58,162);
 c.fillStyle='#ffffff';c.font=`800 ${fit(c,d.t.name,958,49,30)}px system-ui`;
 let title=d.t.name;while(c.measureText(title).width>965&&title.length>1)title=title.slice(0,-1);c.fillText(title+(title===d.t.name?'':'…'),58,222);
 c.fillStyle='#1c393e';c.fillRect(58,260,964,105);
 c.fillStyle='#d6efdc';c.font='760 31px system-ui';c.fillText(d.duration+' min  ·  RIR '+d.rir,79,309);
 c.fillStyle='#b4d2c5';c.font='550 25px system-ui';c.fillText((d.gym?'MUSCULATION':'FORMAT '+d.t.format.toUpperCase())+' · '+names[state.energy].toUpperCase(),79,347);
 c.font='680 26px system-ui';c.fillStyle='#a5d7be';c.fillText('BLOC '+(page+1)+' / '+total+'  ·  '+d.time.warm+' MIN ÉCHAUFFEMENT',60,413);
 const selected=d.exercises.slice(page*3,(page+1)*3);
 selected.forEach((x,i)=>{
  let y=438+i*214;
  c.fillStyle='#1b3239';c.fillRect(59,y,962,200);c.strokeStyle='#426559';c.lineWidth=2;c.strokeRect(59,y,962,200);
  c.fillStyle='#a9e9c6';c.font='810 30px system-ui';c.fillText(String(page*3+i+1).padStart(2,'0'),80,y+43);
  let font=fit(c,x.name,832,35,26);c.font=`800 ${font}px system-ui`;c.fillStyle='#fcfff5';let nm=x.name;while(c.measureText(nm).width>820&&nm.length>1)nm=nm.slice(0,-1);c.fillText(nm+(nm===x.name?'':'…'),150,y+50);
  c.fillStyle='#cfedd1';c.font='740 29px system-ui';c.fillText(d.gym?`${x.sets} × ${x.reps}   ·   Repos ${x.rest}`:x.reps,90,y+108);
  c.font='520 25px system-ui';c.fillStyle='#bad3c7';
  wrap(c,x.cue,875).slice(0,2).forEach((l,j)=>c.fillText(l,90,y+151+j*31));
 });
 c.fillStyle='#243c3d';c.fillRect(59,1111,962,109);
 c.fillStyle='#c5e1d4';c.font='680 25px system-ui';c.fillText('APRÈS : '+d.time.cool+' MIN RETOUR AU CALME',79,1150);
 c.font='520 23px system-ui';
 wrap(c,d.mainLabel,885).slice(0,2).forEach((l,i)=>c.fillText(l,79,1182+i*27));
 c.fillStyle='#a6bfb3';c.font='550 25px system-ui';c.fillText('Séance prévue · À adapter selon la récupération',59,1290);
 c.textAlign='right';c.fillText('FORGE '+(page+1)+' / '+total,1020,1290);c.textAlign='left';
 return canvas;
}
function images(d){const n=Math.max(1,Math.ceil(d.exercises.length/3));return Array.from({length:n},(_,i)=>draw(d,i,n));}
function pdf(cvs){
 const enc=new TextEncoder(),parts=[],offsets=[0];let sz=0;
 const add=x=>{const a=typeof x==='string'?enc.encode(x):x;parts.push(a);sz+=a.length;};
 const begin=i=>{offsets[i]=sz;add(i+' 0 obj\n');};
 const end=()=>add('\nendobj\n');
 add('%PDF-1.4\n');begin(1);add('<< /Type /Catalog /Pages 2 0 R >>');end();
 begin(2);add('<< /Type /Pages /Kids [ '+cvs.map((_,i)=>(3+i*3)+' 0 R').join(' ')+' ] /Count '+cvs.length+' >>');end();
 cvs.forEach((canvas,i)=>{
  const p=3+i*3,im=p+1,co=p+2;begin(p);add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 540 675] /Resources << /XObject << /I0 '+im+' 0 R >> >> /Contents '+co+' 0 R >>');end();
  const bin=atob(canvas.toDataURL('image/jpeg',.89).split(',')[1]),jpg=new Uint8Array(bin.length);for(let j=0;j<bin.length;j++)jpg[j]=bin.charCodeAt(j);
  begin(im);add('<< /Type /XObject /Subtype /Image /Width 1080 /Height 1350 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpg.length+' >>\nstream\n');add(jpg);add('\nendstream');end();
  const cmd='q\n540 0 0 675 0 0 cm\n/I0 Do\nQ\n';begin(co);add('<< /Length '+enc.encode(cmd).length+' >>\nstream\n'+cmd+'endstream');end();
 });
 const p=sz,max=2+cvs.length*3;add('xref\n0 '+(max+1)+'\n0000000000 65535 f \n');
 for(let i=1;i<=max;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
 add('trailer\n<< /Size '+(max+1)+' /Root 1 0 R >>\nstartxref\n'+p+'\n%%EOF');
 return new Blob(parts,{type:'application/pdf'});
}
function download(blob,file){
 const link=document.createElement('a'),url=URL.createObjectURL(blob);link.href=url;link.download=file;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),20000);
}
function openPreview(){
 const data=normalized();canvases=images(data);activePage=0;
 preview=document.createElement('div');preview.className='fs-modal';preview.setAttribute('role','dialog');preview.setAttribute('aria-modal','true');
 preview.innerHTML='<div class="fs-modal-body"><div class="fs-modal-top"><span data-fs-counter>Fiche Strava</span><button type="button" data-fs-modal="close">Fermer ×</button></div><img alt="Image de la séance FORGE" data-fs-img><div class="fs-modal-actions"><button type="button" data-fs-modal="prev">← Précédente</button><button type="button" data-fs-modal="next">Suivante →</button><button type="button" data-fs-modal="save">Enregistrer PNG</button><button type="button" class="fs-primary" data-fs-modal="share">Partager</button></div><p class="fs-help">Images portrait 1080 × 1350 px, avec trois exercices maximum par page pour éviter les chevauchements. Ajoute-les à une activité Strava depuis Photos/Fichiers ou utilise le partage iPhone.</p></div>';
 document.body.append(preview);document.body.style.overflow='hidden';paintPreview();
}
function paintPreview(){
 if(!preview)return;
 preview.querySelector('[data-fs-counter]').textContent='Image '+(activePage+1)+' sur '+canvases.length;
 preview.querySelector('[data-fs-img]').src=canvases[activePage].toDataURL('image/png');
 preview.querySelector('[data-fs-modal="prev"]').disabled=activePage===0;
 preview.querySelector('[data-fs-modal="next"]').disabled=activePage===canvases.length-1;
}
function close(){if(preview){preview.remove();preview=null;canvases=[];document.body.style.overflow='';}}
function blobImg(canvas){return new Promise(resolve=>canvas.toBlob(resolve,'image/png'));}
function pngName(){return 'FORGE-'+choose().id+'-'+(activePage+1)+'.png';}
document.addEventListener('change',e=>{
 const sel=e.target.closest('#'+ROOT+' [data-fs-select]');if(!sel)return;
 let key=sel.dataset.fsSelect,value=sel.value;
 state[key]=(key==='duration'?Number(value):value);
 if(key==='venue'){state.duration=value==='gym'?90:30;state.id=value==='gym'?'upper':'circuit-trx';}
 if(key==='equipment'){state.id=state.equipment==='mix'||state.equipment==='trx'?'circuit-trx':state.equipment==='band'?'emom-band':'amrap-body';}
 if(key==='energy'&&value==='fatigue'&&state.venue==='travel'){state.duration=20;}
 store();render();
});
document.addEventListener('click',async e=>{
 const modal=e.target.closest('[data-fs-modal]');
 if(preview){
  if(e.target===preview){close();return}
  if(!modal)return;
  e.preventDefault();
  const a=modal.dataset.fsModal;
  if(a==='close'){close();return}
  if(a==='prev'){activePage=Math.max(0,activePage-1);paintPreview();return}
  if(a==='next'){activePage=Math.min(canvases.length-1,activePage+1);paintPreview();return}
  try{
   const blob=await blobImg(canvases[activePage]);if(!blob)throw Error('Image indisponible');
   if(a==='save'){download(blob,pngName());return}
   if(a==='share'){
    const file=new File([blob],pngName(),{type:'image/png'});
    if(navigator.share&&navigator.canShare&&navigator.canShare({files:[file]})){
     try{await navigator.share({files:[file],title:'Séance FORGE'});}catch(err){if(err.name!=='AbortError')download(blob,pngName());}
    }else download(blob,pngName());
   }
  }catch(err){alert('Export impossible : '+err.message);}
  return;
 }
 const btn=e.target.closest('#'+ROOT+' [data-fs-act]');if(!btn)return;
 e.preventDefault();
 const a=btn.dataset.fsAct;
 if(a==='toggle'){opened=!opened;render();return}
 if(a==='save-plan'){saveLog('prévue');return}
 if(a==='complete'){saveLog('réalisée');return}
 try{
  const data=normalized();
  if(a==='sheet'){
   const blocks=[['Échauffement · '+data.time.warm+' min', data.t.warm||'Mobilité et marche légère.'],['Bloc principal',data.mainLabel,'Répétitions en réserve : '+data.rir]];
   for(const ex of data.exercises)blocks.push([ex.name,data.gym?ex.sets+' séries × '+ex.reps+' · Repos '+ex.rest:ex.reps,ex.cue]);
   blocks.push(['Retour au calme · '+data.time.cool+' min',data.t.cool||'Respiration et mobilité douce.']);
   window.showMobileSheet({brand:'FORGE',title:data.t.name,meta:data.duration+' min · '+(data.gym?'Salle':'Maison / déplacement'),blocks});
  }
 }catch(err){alert('Export impossible : '+err.message);}
});
})();
