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
 const status=t=>{window.diaryStatus=t;event()};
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
  put(store,rows);busy=true;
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
 window.duoSync=sync;window.addEventListener('diary-change',()=>{status(auth().token?'Modifications sur cet appareil · synchronisation en attente.':'Enregistré sur cet appareil.');later()});window.addEventListener('online',later);
 window.addEventListener('storage',e=>{if(e.key&&!e.key.startsWith('duo-sync-')&&e.key!=='duo-last-sync'&&!e.key.startsWith('training-weather-'))later()});window.addEventListener('focus',later);setInterval(()=>{if(!document.hidden)sync()},60000);later();
})();

