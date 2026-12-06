import {analyze,dialogue,sources} from './garmin-analysis.mjs?v=12';
const E=window.HybridCoachML,p=document.querySelector('[data-home-coach]');
if(E?.multi&&p&&!E.garmin12){
 const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n};
 const read=(key)=>{try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}};
 const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 function localContext(){const date=today(),lab=window.DuoCoachLab,check=read('duo-coach-hub-v1').days?.[date]||{};let rows=[];try{rows=lab?.rows(read('forge-v2-2026'),read('sillage-v1'),window.PLAN||[],read('duo-coach-lab-v1').reviews||{})||[]}catch{}return {date,check,rows,multisport:read('hybrid-multisport-v1')};}
 function getResult(x){const s=window.__garminCoach12Snapshot||{};return analyze({date:x.date,rows:s.rows,updatedAt:s.updatedAt,stale:s.stale||s.today!==x.date,authenticated:s.authenticated,check:x.check,sessions:x.rows,multi:x.multisport});}
 const explicit=q=>/diagnostic(?: sportif| garmin)?|analyse (?:mon|ma|mes|de) (?:garmin|recuperation|vfc|sommeil|frequence cardiaque)|bilan garmin|mes donnees garmin|pourquoi ma vfc|comment interpreter ma vfc|mon etat de forme/.test(String(q).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase());
 const previous=E.multi.answer,previousSelect=E.multi.select;
 E.multi.select=q=>explicit(q)||previousSelect(q);
 E.multi.answer=(q,x,old={},model=[])=>{const a=previous(q,x,old,model);if(a.m?.pain||a.m?.urgent||/^(Prudence prioritaire|Priorité sécurité|Protection prioritaire)/.test(a.text))return a;
  const s=String(q).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/’/g,"'");
  const follow=old?.date===x.date&&old.garminDialogue===true&&/^(?:et |mais |oui|non|fatigue|j.ai dormi|aucune douleur|pas de douleur)/.test(s);
  if(!explicit(q)&&!follow)return a;
  const check={...x.check},previousCheck=old?.date===x.date&&old.garminDialogue&&old.garminAnswers&&typeof old.garminAnswers==='object'?old.garminAnswers:{};const answers={};
  for(const k of ['fatigue','sleep'])if(typeof previousCheck[k]==='number'&&Number.isFinite(previousCheck[k]))answers[k]=previousCheck[k];
  if(previousCheck.pain==='no')answers.pain='no';
  const fatigue=s.match(/fatigue\s*(?:de|:|=)?\s*(\d{1,2})(?:\s*\/\s*10)?/),sleep=s.match(/j.ai dormi\s*(\d{1,2})(?:[,.](\d+))?\s*h/);
  if(fatigue&&+fatigue[1]<=10)answers.fatigue=+fatigue[1];if(sleep){const h=Number(sleep[1]+(sleep[2]?'.'+sleep[2]:''));if(h<=24)answers.sleep=h;}
  if(/^(?:aucune douleur|pas de douleur)(?:\s*[.!]?)$/.test(s)&&check.pain!=='yes')answers.pain='no';
  for(const k of ['fatigue','sleep','pain'])if(Object.hasOwn(answers,k)&&!(k==='pain'&&check.pain==='yes'))check[k]=answers[k];
  const r=getResult({...x,check});return {m:{...a.m,date:x.date,garminDialogue:true,garminAnswers:answers},text:dialogue(q,r)+(Object.keys(answers).length?'\n\nRéponses utilisées uniquement pour ce dialogue du jour ; le bilan enregistré n’est pas modifié.':'')};};
 const d=el('details');d.className='hybrid-garmin-analysis';d.append(el('summary','⌚ Diagnostic sportif Garmin'),el('p','Repères personnels, fraîcheur des mesures, ressenti et charge récente. Aucun score de forme inventé.'));const body=el('div'),go=el('button','Parler au coach de mon diagnostic');go.type='button';d.append(body,go);
 function mount(){const pane=p.querySelector('.clear-pane[aria-label="Aujourd’hui"]');if(!pane)return false;const daily=pane.querySelector('.hybrid-daily-organizer');if(daily)daily.after(d);else pane.prepend(d);return true;}
 function draw(){try{const r=getResult(localContext());body.replaceChildren(el('h3',({protection:'Protection prioritaire',prudence:'Prudence',a_confirmer:'Forme à confirmer',maintenir_sous_reserve:'Maintenir sous réserve'})[r.status]),el('p',r.action));body.append(el('p',r.fresh?'Garmin · relevé authentifié récent':'Garmin · fraîcheur non confirmée'),el('p','Historique utilisable : VFC '+r.coverage.hrv+'/21, FC repos '+r.coverage.restingHR+'/21.'));for(const m of r.metrics){body.append(el('p',m.label+' : '+(m.value===null?'non disponible':m.value.toLocaleString('fr-FR')+' '+m.unit)+(m.baseline?.ready?' · médiane 28 jours : '+m.baseline.median.toLocaleString('fr-FR'):'')+(m.baseline?.recentMedian!=null?' · médiane 7 jours : '+m.baseline.recentMedian.toLocaleString('fr-FR'):'')));}for(const s of r.signals)body.append(el('p','⚠ '+s.text));const more=el('details');more.append(el('summary','Limites et références'));for(const t of r.limitations)more.append(el('p',t));for(const [name,url] of Object.entries(sources)){const a=el('a',name);a.href=url;a.target='_blank';a.rel='noopener noreferrer';const line=el('p');line.append(a);more.append(line);}body.append(more);if(r.questions[0])body.append(el('p','Question du coach : '+r.questions[0]));}catch{body.replaceChildren(el('p','Analyse indisponible. Réessayer après actualisation du bilan.'));}}
 go.onclick=()=>{const tab=[...p.querySelectorAll('.clear-tab')].find(n=>n.textContent.includes('Coach'));tab?.click();const ta=p.querySelector('textarea[aria-label="Question au coach"]');if(ta){ta.value='Analyse mes données Garmin';ta.closest('form')?.requestSubmit();}};
 if(!mount()){const o=new MutationObserver(()=>{if(mount())o.disconnect()});o.observe(p,{childList:true,subtree:true});setTimeout(()=>o.disconnect(),10000);}
 for(const event of ['garmin-coach12-update','storage','diary-change','pageshow'])window.addEventListener(event,()=>{if(d.open)draw()});d.addEventListener('toggle',()=>{if(d.open)draw()});document.addEventListener('visibilitychange',()=>{if(!document.hidden&&d.open)draw()});E.garmin12={getResult,explicit};
}