(()=>{
 const read=(key,d)=>{try{return JSON.parse(localStorage.getItem(key))??d}catch{return d}};
 const put=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
 const auth=()=>{
  // CORE shares this origin with the training iframe. Prefer its verified Supabase session.
  const session=read('sb-fbdtqpmlnoqddnuxvppf-auth-token',null);
  if(session?.access_token&&session?.user?.email)return {token:session.access_token,username:session.user.email};
  return read('forge-cloud-auth-v1',{});
 };
 const event=()=>window.dispatchEvent(new Event('diary-status'));
 let panel=null,panelStatus=null,panelMeta=null,panelGarmin=null,panelForge=null,panelButton=null,panelIcon=null;
 const stateOf=t=>/Synchronisation en cours|Synchronisation demandée|Sauvegarde FORGE en cours/i.test(t)?'syncing':/^Synchronisé/i.test(t)?'synced':/Hors ligne/i.test(t)?'offline':/Enregistré sur cet appareil|Sur cet appareil/i.test(t)?'local':/attente|non confirmé|Reconnecte|refusée|erreur/i.test(t)?'pending':'neutral';
 function paintPanel(){
  if(!panel)return;
  const text=window.diaryStatus||'Préparation de la synchronisation…',state=stateOf(text);
  panel.dataset.state=state;
  panelStatus.textContent=text;
  const raw=read('sillage-v1',{}),data=raw&&typeof raw==='object'?raw:{},count=(Array.isArray(data.logs)?data.logs.length:0)+Object.keys(data.edits||{}).length+Object.keys(data.links||{}).length;
  const last=read('duo-last-sync',null),stamp=last?Date.parse(last):NaN;
  const lastText=Number.isFinite(stamp)?'Dernière synchronisation confirmée · '+new Date(stamp).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}):'Aucune synchronisation confirmée';
  panelMeta.textContent=count.toLocaleString('fr-FR')+' élément'+(count>1?'s':'')+' du carnet sur cet appareil · '+lastText;
  const garmin=document.querySelector('[data-hc="status"]'),garminText=(garmin?.textContent||'').trim().replace(/\s+/g,' ').slice(0,140);
  if(panelGarmin)panelGarmin.textContent='Bilan Garmin · '+(garminText||'statut non disponible dans cette vue');
  if(panelForge){const cloud=window.forgeSyncStatus||'',auth=read('forge-cloud-auth-v1',{}),forgeRaw=read('forge-v2-2026',{}),forgeData=forgeRaw&&typeof forgeRaw==='object'?forgeRaw:{},completed=Object.values(forgeData.sessions||{}).filter(x=>x?.completed).length,planned=Object.values(forgeData.calendar||{}).reduce((sum,items)=>sum+(Array.isArray(items)?items.length:0),0);panelForge.textContent=document.body.dataset.premium==='forge'?'Cloud FORGE · '+(cloud||(auth?.token?'Compte connecté · prêt à synchroniser':'Compte non connecté · données locales conservées'))+' · '+completed+' séances validées localement · '+planned+' éléments au calendrier':'FORGE local · '+completed+' séances validées · '+planned+' éléments au calendrier · sauvegarde cloud à actualiser depuis FORGE';}
  if(panelButton)panelButton.disabled=busy||!!window.__forgeSyncBusy;
  if(panelIcon)panelIcon.classList.toggle('is-spinning',state==='syncing');
 }
 function mountPanel(){
  const main=document.querySelector('main');if(!main||panel)return;
  const style=document.createElement('style');style.id='core-data-status-style';
  style.textContent=`.core-sync-panel{box-sizing:border-box;display:flex;align-items:center;gap:13px;width:min(100%,1080px);margin:14px auto 16px;padding:13px 15px;border:1px solid color-mix(in srgb,currentColor 15%,transparent);border-radius:17px;background:color-mix(in srgb,currentColor 3.5%,transparent);color:inherit;animation:core-sync-arrive 260ms cubic-bezier(.16,1,.3,1) both}.core-sync-mark{display:grid;place-items:center;flex:0 0 42px;width:42px;height:42px;border-radius:13px;background:color-mix(in srgb,#c5a873 16%,transparent);color:var(--gold2,#c5a873)}.core-sync-mark svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.core-sync-copy{flex:1;min-width:0}.core-sync-title{display:block;font-size:13px;font-weight:750;line-height:1.35;letter-spacing:-.01em}.core-sync-status{display:flex;align-items:center;gap:7px;margin:3px 0 0;font-size:12px;line-height:1.45;overflow-wrap:anywhere}.core-sync-status:before{content:"";flex:0 0 7px;width:7px;height:7px;border-radius:50%;background:currentColor;opacity:.65}.core-sync-panel[data-state="synced"] .core-sync-status:before{background:#5eaa86;opacity:1}.core-sync-panel[data-state="syncing"] .core-sync-status:before{background:#c5a873;opacity:1}.core-sync-meta,.core-sync-garmin,.core-sync-forge{display:block;margin-top:3px;font-size:11px;line-height:1.45;opacity:.72;overflow-wrap:anywhere}.core-sync-button{display:inline-flex;align-items:center;justify-content:center;gap:8px;flex:0 0 auto;min-height:44px;padding:9px 13px;border:1px solid color-mix(in srgb,#c5a873 42%,transparent);border-radius:12px;background:var(--gold2,#f0d9a8);color:#171b22;font:inherit;font-size:12px;font-weight:750;cursor:pointer;transition:transform 130ms ease,filter 130ms ease,opacity 130ms ease}.core-sync-button:active{transform:scale(.97)}.core-sync-button:disabled{opacity:.6;cursor:progress}.core-sync-button svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.core-sync-button svg.is-spinning{animation:core-sync-rotate 850ms linear infinite}@keyframes core-sync-arrive{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:translateY(0)}}@keyframes core-sync-rotate{to{transform:rotate(360deg)}}@media(max-width:520px){.core-sync-panel{align-items:flex-start;gap:10px;padding:12px}.core-sync-mark{width:36px;height:36px;flex-basis:36px;border-radius:11px}.core-sync-button{min-height:42px;padding:8px 10px}.core-sync-meta{font-size:10.5px}}@media(prefers-reduced-motion:reduce){.core-sync-panel{animation:core-sync-fade 140ms ease-out both}.core-sync-button,.core-sync-button svg{transition:none!important;animation:none!important}@keyframes core-sync-fade{from{opacity:0}to{opacity:1}}}`;
  document.head.append(style);
  panel=document.createElement('section');panel.className='core-sync-panel';panel.setAttribute('aria-label','État de synchronisation des données');
  const mark=document.createElement('span');mark.className='core-sync-mark';mark.setAttribute('aria-hidden','true');mark.innerHTML='<svg viewBox="0 0 24 24"><path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.2 9a6.5 6.5 0 0 1 11-2L20 12M4 12l2.8 5a6.5 6.5 0 0 0 11-2"/></svg>';
  const copy=document.createElement('div');copy.className='core-sync-copy';
  const title=document.createElement('strong');title.className='core-sync-title';title.textContent='Données du carnet';
  panelStatus=document.createElement('p');panelStatus.className='core-sync-status';panelStatus.setAttribute('role','status');panelStatus.setAttribute('aria-live','polite');
  panelMeta=document.createElement('small');panelMeta.className='core-sync-meta';
  panelGarmin=document.createElement('small');panelGarmin.className='core-sync-garmin';panelGarmin.setAttribute('aria-label','État du bilan Garmin');
  panelForge=document.createElement('small');panelForge.className='core-sync-forge';panelForge.setAttribute('aria-label',document.body.dataset.premium==='forge'?'État de la sauvegarde cloud FORGE':'Données FORGE disponibles localement');
  copy.append(title,panelStatus,panelMeta,panelGarmin);if(panelForge)copy.append(panelForge);
  panelButton=document.createElement('button');panelButton.type='button';panelButton.className='core-sync-button';panelButton.setAttribute('aria-label','Synchroniser les données du carnet');
  panelIcon=document.createElementNS('http://www.w3.org/2000/svg','svg');panelIcon.setAttribute('viewBox','0 0 24 24');panelIcon.setAttribute('aria-hidden','true');
  const path1=document.createElementNS('http://www.w3.org/2000/svg','path');path1.setAttribute('d','M20 7v5h-5M4 17v-5h5');
  const path2=document.createElementNS('http://www.w3.org/2000/svg','path');path2.setAttribute('d','M6.2 9a6.5 6.5 0 0 1 11-2L20 12M4 12l2.8 5a6.5 6.5 0 0 0 11-2');
  panelIcon.append(path1,path2);const label=document.createElement('span');label.textContent='Synchroniser';panelButton.append(panelIcon,label);
  panel.append(mark,copy,panelButton);main.before(panel);
  const garminStatus=document.querySelector('[data-hc="status"]');if(garminStatus)new MutationObserver(paintPanel).observe(garminStatus,{childList:true,subtree:true,characterData:true});
  panelButton.addEventListener('click',async()=>{if(busy)return;status('Synchronisation demandée…');const jobs=[sync()];if(document.body.dataset.premium==='forge'&&typeof window.forgeSync==='function')jobs.push(window.forgeSync());await Promise.allSettled(jobs);paintPanel()});
  paintPanel();
 }
 const status=t=>{window.diaryStatus=t;event();paintPanel()};
 function snapshot(){
  const r={},s=read('sillage-v1',{});
  for(const [k,v] of Object.entries(s.edits||{}))r['edit:'+encodeURIComponent(k)]=v;
  for(const [k,v] of Object.entries(s.links||{}))r['link:'+encodeURIComponent(k)]=v;
  for(const a of s.logs||[])r['log:'+encodeURIComponent(a.id)]=a;if(s.program?.updatedAt)r['pref:sillage-program-v1']=s.program;
  for(const k of Object.keys(localStorage)){
   if(k.startsWith('training-page-'))r['note:'+k]=read(k,'');
   if(k.startsWith('duo-win-'))r['win:'+k]=read(k,'');
   if(['duo-booking','duo-settings','training-weather-city'].includes(k))r['pref:'+k]=read(k,null);
  }return r;
 }
 function apply(records){
  const s=read('sillage-v1',{});s.edits??={};s.links??={};
  const logs=new Map((s.logs||[]).map(v=>[v.id,v]));let changed=false;
  for(const [key,{v}] of Object.entries(records)){const cut=key.indexOf(':'),type=key.slice(0,cut),k=decodeURIComponent(key.slice(cut+1));
   if(['__proto__','constructor','prototype'].includes(k))continue;
   if(type==='edit'||type==='link'){const obj=type==='edit'?s.edits:s.links;if(v===null)delete obj[k];else obj[k]=v;changed=true}
   else if(type==='log'){if(v===null)logs.delete(k);else logs.set(k,v);changed=true}else if(type==='pref'&&k==='sillage-program-v1'&&v&&typeof v==='object'&&Date.parse(v.updatedAt)>=(Date.parse(s.program?.updatedAt)||0)){s.program=v;changed=true}
   else if(k.startsWith('duo-win-')||k.startsWith('training-page-')||['duo-settings','duo-booking','training-weather-city'].includes(k)){if(v===null)localStorage.removeItem(k);else put(k,v)}
  }
  if(changed){s.logs=[...logs.values()];put('sillage-v1',s)}
  window.dispatchEvent(new Event('diary-restored'));
 }
 let busy=false,timer;
 async function sync(){
  if(busy)return;if(!navigator.onLine){status('Hors ligne · données conservées sur cet appareil.');return}
  const a=auth();if(!a.token){status('Sur cet appareil · connexion CORE requise pour synchroniser.');return}
  const owner=read('duo-sync-owner','');
  if(owner&&owner!==a.username){status('Ce navigateur contient le carnet d’un autre compte. Utilise un profil de navigateur distinct.');return}
  put('duo-sync-owner',a.username);
  const store='duo-sync-rows-'+a.username;
  const rows=read(store,{}),before=snapshot(),patch={};
  for(const k of new Set([...Object.keys(rows),...Object.keys(before)])){
   if(k==='pref:sillage-program-v1'&&!Object.hasOwn(before,k)){if(rows[k]?.pending)delete rows[k];continue}const v=before[k]??null;
   if(!rows[k]||JSON.stringify(rows[k].v)!==JSON.stringify(v)){rows[k]={v,t:Date.now(),pending:true}}
   if(rows[k].pending)patch[k]={t:rows[k].t,v:rows[k].v};
  }
  put(store,rows);busy=true;status('Synchronisation en cours…');
  try{
   const response=await fetch('/api/diary',{method:'POST',headers:{Authorization:'Bearer '+a.token,apikey:'sb_publishable_V8MoV-ouGO4ecFo5xOMc9Q_R2-VM9Cc','Content-Type':'application/json'},body:JSON.stringify({records:patch}),signal:AbortSignal.timeout(18000)});
   if(!response.ok)throw Error(response.status===401?'Reconnecte ton compte FORGE.':'Synchronisation en attente.');
   const {records,at}=await response.json();if(auth().token!==a.token)return;
   const current=snapshot(),updates={};
   for(const [k,row] of Object.entries(records)){
    if(JSON.stringify(current[k])!==JSON.stringify(before[k]))continue;
    if(JSON.stringify(row.v)!==JSON.stringify(current[k]??null))updates[k]=row;
    rows[k]=row;
   }
   if(Object.keys(updates).length)apply(updates);
   put(store,rows);put('duo-last-sync',at);
   status('Synchronisé le '+new Date(at).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}));
  }catch(e){status(e.message+' Données conservées sur cet appareil.')}finally{busy=false}
 }
 const later=()=>{clearTimeout(timer);timer=setTimeout(sync,1500)};
 window.duoSync=sync;mountPanel();window.addEventListener('diary-status',paintPanel);window.addEventListener('diary-restored',paintPanel);window.addEventListener('storage',paintPanel);window.addEventListener('forge-sync-status',paintPanel);window.addEventListener('online',paintPanel);window.addEventListener('offline',()=>{status('Hors ligne · données conservées sur cet appareil.')});window.addEventListener('diary-change',()=>{status(auth().token?'Modifications sur cet appareil · synchronisation en attente.':'Enregistré sur cet appareil.');later()});window.addEventListener('online',later);
 window.addEventListener('storage',e=>{if(e.key&&!e.key.startsWith('duo-sync-')&&e.key!=='duo-last-sync'&&!e.key.startsWith('training-weather-'))later()});window.addEventListener('focus',later);setInterval(()=>{if(!document.hidden)sync()},60000);later();
})();

