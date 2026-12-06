
import {reconcile} from './garmin-activity-core.mjs?v=1';
if(location.pathname.startsWith('/sillage')){
 const KEY='sillage-v1',REV='duo-coach-lab-v1',day=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(new Date());
 const read=(key)=>{try{return JSON.parse(localStorage.getItem(key)||'{}')||{}}catch{return {}}};
 const el=(tag,text)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;return e};
 const button=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b};
 let busy=false,checked=0,message='Connexion Garmin privée requise.',card,status,activityBox,refreshButton,login;
 const getReview=id=>read(REV).reviews?.['run:'+id]||{};
 const reviewed=v=>typeof v.rpe==='number'&&v.rpe>=0&&v.rpe<=10&&['yes','no'].includes(v.pain)&&['full','partial','modified'].includes(v.completion)&&!!v.goal;
 const formatDate=s=>s.split('-').reverse().join('/');
 function openReview(id){
  const home=document.querySelector('[data-home-coach]');
  const tabs=home?.querySelector('.clear-tabs');const tab=[...tabs?.querySelectorAll('button')||[]].find(b=>b.textContent.includes('Bilan'));tab?.click();
  const go=()=>{const panel=[...home?.querySelectorAll('.lab-review')||[]].find(x=>x.querySelector('.lab-form'));const sel=panel?.querySelector('select');if(!panel||!sel||![...sel.options].some(o=>o.value==='run:'+id))return false;sel.value='run:'+id;sel.dispatchEvent(new Event('change',{bubbles:true}));panel.open=true;panel.scrollIntoView({block:'start',behavior:'smooth'});return true};
  if(!go())setTimeout(()=>{if(!go()){message='Ouvre Bilan après séance puis sélectionne ta sortie.';draw()}},250);
 }
 function mount(){
  const home=document.querySelector('[data-home-coach] .clear-pane[aria-label="Aujourd’hui"]');
  if(!home)return false;
  if(card?.isConnected)return true;
  card=el('section');card.dataset.garminActivities='1';card.style.cssText='border:1px solid #8093a888;border-radius:16px;padding:14px;margin:12px 0;display:grid;gap:9px;';
  const title=el('h3','⌚ Courses Garmin');title.style.margin='0';status=el('p');status.setAttribute('aria-live','polite');status.style.margin='0';
  refreshButton=button('Actualiser mes courses',()=>sync(true));login=el('a','Connexion privée Garmin');login.href='/recovery/';activityBox=el('div');card.append(title,status,refreshButton,login,activityBox);
  const season=home.querySelector('[data-superhalfs-2027]');if(season)season.before(card);else home.prepend(card);
  draw();return true;
 }
 function draw(){
  if(!card?.isConnected)return;
  const db=read(KEY),logs=(Array.isArray(db.logs)?db.logs:[]).filter(a=>a.type==='course'&&(a.garminActivityId||String(a.id).startsWith('garmin-api:'))).sort((a,b)=>b.date.localeCompare(a.date)||String(b.startAt||'').localeCompare(String(a.startAt||'')));
  const recent=logs.filter(a=>a.date>=new Date(Date.parse(day())-13*86400000).toISOString().slice(0,10));
  const pending=recent.filter(a=>!reviewed(getReview(a.id)));
  status.textContent=message;refreshButton.disabled=busy;login.hidden=!/connexion|connecte-toi/i.test(message);activityBox.replaceChildren();
  if(pending.length){const p=el('strong',pending.length+' bilan'+(pending.length===1?'':'s')+' à compléter');activityBox.append(p)}
  const items=[...new Map([...pending.slice(0,3),...recent.slice(0,3)].map(a=>[a.id,a])).values()].slice(0,5);
  for(const a of items){
   const item=el('div');item.style.cssText='display:grid;gap:5px;border-top:1px solid #8093a855;padding:9px 0';
   const heading=el('strong',a.title);const metrics=el('small',[formatDate(a.date),Number(a.km).toLocaleString('fr-FR')+' km',Math.round(Number(a.minutes))+' min',Number.isFinite(a.hr)?a.hr+' bpm':null,Number.isFinite(a.elevation)?a.elevation+' m D+':null].filter(Boolean).join(' · '));
   const p=el('small',db.links?.[a.id]?'✓ Rattachée au programme':'Sortie enregistrée au journal · à associer si nécessaire');
   const r=button(reviewed(getReview(a.id))?'Voir mon ressenti':'Noter mon ressenti',()=>openReview(a.id));item.append(heading,metrics,p,r);activityBox.append(item);
  }
 }
 function restoreReviews(pairs){
  const db=read(REV);if(!db.reviews)return;
  let changed=false;for(const p of pairs){const a='run:'+p.activityId,b='manual:'+p.planId;if(!db.reviews[a]&&db.reviews[b]){db.reviews[a]={...db.reviews[b]};changed=true}}
  if(changed)localStorage.setItem(REV,JSON.stringify(db));
 }
 async function sync(force=false){
  if(busy||document.hidden||!navigator.onLine||(!force&&Date.now()-checked<120000))return;
  if(document.querySelector('dialog[open]')||(!force&&document.activeElement?.matches('input,textarea,select')))return;
  busy=true;checked=Date.now();message='Synchronisation des courses…';draw();
  try{
   const r=await fetch('/api/garmin-activities',{credentials:'same-origin',cache:'no-store',signal:AbortSignal.timeout(55000)});
   if(r.status===401){message='Connecte-toi à Garmin dans l’espace privé pour activer les imports.';return}
   if(!r.ok)throw Error('Garmin indisponible ('+r.status+')');
   const data=await r.json();if(!Array.isArray(data.activities))throw Error('Format non reconnu');
   if(document.querySelector('dialog[open]')||document.activeElement?.matches('input,textarea,select')){checked=0;message='Import différé pendant ta saisie.';return}
   const previous=read(KEY);const result=reconcile(previous,data.activities,window.PLAN||[],day());
   if(result.changed){
    localStorage.setItem(KEY,JSON.stringify(result.db));try{restoreReviews(result.pairs)}catch{}
    window.dispatchEvent(new Event('diary-restored'));window.dispatchEvent(new Event('diary-change'));
   }
   message='Garmin · '+new Date(data.updatedAt).toLocaleTimeString('fr-FR',{hour:'2-digit',minute:'2-digit'})+' · '+(result.added?result.added+' nouvelle(s) course(s)':'à jour')+(result.linked?' · '+result.linked+' rattachée(s)':'')+(result.ambiguous?' · '+result.ambiguous+' rapprochement(s) à vérifier':'')+(data.truncated?' · liste partielle':'');
  }catch(e){message='Synchronisation impossible pour le moment. Journal conservé.'}
  finally{busy=false;draw()}
 }
 const boot=()=>{if(!mount()){const mo=new MutationObserver(()=>{if(mount())mo.disconnect()});mo.observe(document.body,{childList:true,subtree:true});setTimeout(()=>mo.disconnect(),20000)}sync();setInterval(()=>sync(),120000)};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
 for(const e of ['pageshow','focus','online'])window.addEventListener(e,()=>sync());
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
 for(const e of ['diary-change','diary-restored','storage'])window.addEventListener(e,()=>{mount();draw()});
}
