import {assess,VERSION} from './hybrid-foundation.mjs';
import {context,day,readNote,saveNote,GOALS,recordValue,fmt,validDay} from './hybrid-bridge.mjs';
const read=k=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch{return {}}};
const prefix='training-page-hybrid-checkin-',goalKey='training-page-hybrid-goals-v1';
const syncNote=(k,v)=>{saveNote(localStorage,k,v);window.dispatchEvent(new Event('diary-change'));};
const node=(tag,txt)=>{const x=document.createElement(tag);if(txt!==undefined)x.textContent=txt;return x};
function install(){
 if(document.querySelector('[data-hybrid-foundation]'))return;
 const host=document.querySelector('.coach-compact13')||document.querySelector('[data-home-coach]');
 if(!host)return;
 const box=node('details');box.dataset.hybridFoundation='';box.className='hf-panel';
 box.append(node('summary','🧠 Diagnostic sportif hybride'));
 const intro=node('p','Analyse non médicale du bilan, des activités du carnet et des relevés Garmin authentifiés disponibles. Les seuils sont des repères de prudence.');box.append(intro);
 const form=node('form');form.className='hf-form';const fields={};
 function field(key,title,type,choices,min,max){const label=node('label',title);let input=node(type==='select'?'select':'input');if(type==='select'){for(const [v,t] of choices){const o=node('option',t);o.value=v;input.append(o)}}else{input.type='number';input.min=min;input.max=max;input.step='1';input.placeholder='Non renseigné';input.inputMode='numeric'}input.name=key;fields[key]=input;label.append(input);form.append(label);return input}
 for(const [k,t] of [['energy','Énergie (0–10)'],['fatigue','Fatigue (0–10)'],['soreness','Courbatures (0–10)'],['mood','Moral (0–10)'],['sleep','Sommeil ressenti (0–10)'],['workLoad','Charge professionnelle (0–10)']])field(k,t,'number',null,0,10);
 const bool=[['','Non renseigné'],['no','Non'],['yes','Oui']];
 field('pain','Douleur inhabituelle ?', 'select',bool);
 const painWrap=node('div');painWrap.className='hf-pain';painWrap.hidden=true;
 for(const [k,t] of [['worsening','Douleur en aggravation ?'],['alteredMovement','Foulée ou mouvement modifié ?'],['severe','Douleur importante ?'],['swelling','Gonflement marqué ?'],['cannotBearWeight','Impossible de prendre appui ?']]){const el=field(k,t,'select',bool);painWrap.append(el.parentElement)}
 form.append(painWrap);fields.pain.addEventListener('change',()=>{painWrap.hidden=fields.pain.value!=='yes'});
 field('sick','Maladie ou fièvre ?', 'select',bool);
 field('concerningSymptoms','Symptômes inquiétants (ex. malaise, douleur thoracique) ?', 'select',bool);
 field('sport','Séance envisagée','select',[['route','Course route'],['trail','Trail'],['force','Musculation'],['calisthenics','Poids du corps'],['velo','Vélo'],['mobilite','Mobilité'],['repos','Repos']]);
 field('intensity','Intensité prévue','select',[['easy','Facile'],['moderate','Modérée'],['hard','Exigeante']]);
 const minutes=field('minutes','Durée prévue (min)','number',null,0,600);minutes.value='40';minutes.required=true;
 field('availableMinutes','Temps disponible (min)','number',null,0,600);
 field('distanceKm','Distance prévue (km, facultatif)','number',null,0,300).step='0.1';
 const submit=node('button','Enregistrer et analyser');submit.type='submit';submit.className='hf-action';form.append(submit);
 const result=node('div');result.className='hf-result';result.setAttribute('aria-live','polite');
 form.addEventListener('submit',e=>{e.preventDefault();if(!form.reportValidity())return;const n=k=>fields[k].value===''?null:Number(fields[k].value),b=k=>fields[k].value===''?null:fields[k].value==='yes';const now=new Date().toISOString(),pain=b('pain');const checkin={at:now,energy:n('energy'),fatigue:n('fatigue'),soreness:n('soreness'),mood:n('mood'),sleep:n('sleep'),workLoad:n('workLoad'),availableMinutes:n('availableMinutes'),sick:b('sick'),concerningSymptoms:b('concerningSymptoms'),pain:pain===null?null:{present:pain,...Object.fromEntries(['worsening','alteredMovement','severe','swelling','cannotBearWeight'].map(k=>[k,pain?b(k):null]))}};
 let rows=[];try{rows=window.DuoCoachLab?.rows(read('forge-v2-2026'),read('sillage-v1'),window.PLAN||[],read('duo-coach-lab-v1').reviews||{})||[]}catch{} const goal=readNote(localStorage,goalKey,{}),ctx=context(now,window.__garminCoach12Snapshot,rows,goal.competitionDate);
 const planned={sport:fields.sport.value,minutes:n('minutes'),intensity:fields.intensity.value,distanceKm:n('distanceKm')};
 const a=assess({now,checkin,planned,...ctx});let saved=false;try{syncNote(prefix+day(now),{checkin,planned,decision:{status:a.status,version:a.version,reasons:a.reasons,workout:a.workout},updatedAt:now});saved=true}catch{}

 const labels={favorable:'Favorable',vigilance:'Vigilance',recuperation:'Récupération',alerte:'Alerte'};result.replaceChildren(node('h3',labels[a.status]),node('p',a.workout.sport==='repos'?'Recommandation : repos des efforts concernés.':'Recommandation : '+a.workout.minutes+' min, intensité '+({easy:'facile',moderate:'modérée',hard:'exigeante'}[a.workout.intensity]||'à préciser')+', selon les sensations.'),node('p','Confiance : '+(a.confidence==='limited'?'limitée':'modérée')+' · Garmin '+(ctx.garminFresh?'authentifié, relevé récent':'non disponible ou ancien')+' · '+ctx.activities.length+' activités documentées.'),node('p',saved?'Bilan conservé sur cet appareil ; synchronisation via le carnet FORGE si connecté.':'Échec de sauvegarde locale. Recommandation affichée uniquement.'));
 const ul=node('ul');for(const r of a.reasons)ul.append(node('li',r.message));result.append(ul,node('p',a.resume),node('p',a.extra),node('small','Moteur '+VERSION+' · seuils heuristiques, non médicaux.'));const more=node('details');more.append(node('summary','Données, charge et limites'));for(const s of a.positive)more.append(node('p','✓ '+s));for(const s of a.missing)more.append(node('p','Non disponible : '+s));for(const d of [7,30,90,365]){const w=a.windows[d];more.append(node('p',d+' j : '+w.count+' activités · '+(w.runKm===null?'km inconnus':w.runKm.toLocaleString('fr-FR',{maximumFractionDigits:1})+' km')+' · sRPE '+(w.sessionLoad===null?'inconnu':w.sessionLoad+' UA')+' ('+w.knownLoadCount+'/'+w.count+' documentées)'));}more.append(node('small','Dates des activités du carnet au jour près ; historique potentiellement incomplet.'));result.append(more)});
 function restore(){const rec=readNote(localStorage,prefix+day(new Date()),null);if(!rec||form.contains(document.activeElement))return;const c=rec.checkin||{},p=rec.planned||{};for(const k of ['energy','fatigue','soreness','mood','sleep','workLoad','availableMinutes'])fields[k].value=c[k]??'';for(const k of ['sick','concerningSymptoms'])fields[k].value=typeof c[k]==='boolean'?(c[k]?'yes':'no'):'';fields.pain.value=typeof c.pain?.present==='boolean'?(c.pain.present?'yes':'no'):'';painWrap.hidden=fields.pain.value!=='yes';for(const k of ['worsening','alteredMovement','severe','swelling','cannotBearWeight'])fields[k].value=typeof c.pain?.[k]==='boolean'?(c.pain[k]?'yes':'no'):'';for(const k of ['sport','intensity','minutes','distanceKm'])if(p[k]!=null)fields[k].value=p[k];}restore();window.addEventListener('diary-restored',restore);
 box.append(form,result);host.append(box);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
const observedHome=document.querySelector('[data-home-coach]');if(observedHome){let pending=false;new MutationObserver(()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;if(!observedHome.querySelector('[data-hybrid-foundation]'))install()})}).observe(observedHome,{childList:true,subtree:true});}