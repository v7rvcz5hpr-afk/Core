(()=>{
 const help='https://forum.intervals.icu/t/import-and-download-workout-and-activity-fit-files/19295';
 let dialog;
 window.duoGarminFile=(bytes,name,meta)=>{
  if(!dialog){dialog=document.createElement('dialog');dialog.className='garmin-phone';dialog.setAttribute('aria-labelledby','phone-fit-title');document.body.append(dialog)}
  dialog.innerHTML='<h2 id="phone-fit-title">⌚ Séance pour ma Garmin</h2><p data-file></p><div class="phone-actions"><button data-share>Partager le FIT</button><button data-get>Enregistrer le FIT</button></div><details data-send><summary>📲 Programmer depuis mon iPhone</summary><form><p>Envoie cette séance à ton calendrier Intervals.icu. Pour la retrouver sur la montre, active la synchronisation des entraînements Garmin dans Intervals.icu.</p><label>Date de la séance<input type="date" required data-day></label><label>Clé API personnelle Intervals.icu<input type="password" required autocomplete="off" data-key></label><small>La clé est transmise directement à Intervals.icu pour cet envoi et effacée à la fermeture.</small><button type="submit">Envoyer la séance à Intervals.icu</button></form></details><details><summary>Transférer avec Fichiers, sans clé API</summary><p>Depuis Safari, enregistre le FIT dans Fichiers. Dans Intervals.icu, ouvre ta bibliothèque d’entraînements et importe le fichier dans un dossier. Place la séance au calendrier.</p><p>Dans les paramètres Intervals.icu, relie ton compte Garmin et autorise l’envoi des entraînements planifiés. Synchronise ensuite ta montre dans Garmin Connect. Vérifie les étapes sur la montre, notamment pour la musculation.</p><a href="https://intervals.icu/" target="_blank" rel="noopener">Ouvrir Intervals.icu</a> · <a data-help target="_blank" rel="noopener">Guide FIT</a></details><p role="status"></p><button data-close>Fermer</button>';
  const file=new File([bytes],name,{type:'application/octet-stream'}),q=s=>dialog.querySelector(s);
  q('[data-file]').textContent=name;q('[data-send]').hidden=!meta;
  if(meta){q('[data-day]').value=meta.date;q('form').onsubmit=async event=>{
   event.preventDefault();const status=q('[role=status]'),submit=q('[type=submit]');submit.disabled=true;status.textContent='Envoi à Intervals.icu…';
   try{let raw='';for(const byte of new Uint8Array(await file.arrayBuffer()))raw+=String.fromCharCode(byte);
    const payload={category:'WORKOUT',start_date_local:q('[data-day]').value+'T00:00:00',name:meta.title,type:meta.type,external_id:meta.id,filename:name,file_contents_base64:btoa(raw)};
    const r=await fetch('https://intervals.icu/api/v1/athlete/0/events/bulk?upsert=true',{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',headers:{Authorization:'Basic '+btoa('API_KEY:'+q('[data-key]').value.trim()),'Content-Type':'application/json'},body:JSON.stringify([payload]),signal:AbortSignal.timeout(18000)});
    if(!r.ok)throw Error(r.status===401||r.status===403?'Clé refusée. Vérifie ta clé Intervals.icu.':'Envoi non confirmé. Vérifie le calendrier ou utilise le fichier FIT.');
    const result=await r.json();if(!Array.isArray(result)||!result[0]?.id)throw Error('Vérifie la présence de la séance dans ton calendrier Intervals.icu.');
    q('[data-key]').value='';status.textContent='Séance enregistrée dans Intervals.icu. Synchronise Garmin Connect pour vérifier sa réception sur ta montre.';
   }catch(error){status.textContent=error.name==='TypeError'||error.name==='TimeoutError'?'Envoi non confirmé. Vérifie le calendrier avant de réessayer.':error.message}finally{submit.disabled=false}
  }}
  dialog.onclose=()=>{q('[data-key]').value=''};q('[data-help]').href=help;
  const download=()=>{const u=URL.createObjectURL(file),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000)};
  q('[data-get]').onclick=download;q('[data-share]').hidden=!navigator.canShare?.({files:[file]});
  q('[data-share]').onclick=async()=>{try{await navigator.share({files:[file]})}catch(e){if(e.name!=='AbortError')q('[role=status]').textContent='Partage indisponible. Utilise « Enregistrer le FIT ».'}};
  q('[data-close]').onclick=()=>dialog.close();dialog.showModal();
 };
 document.addEventListener('click',async e=>{const b=e.target.closest('[data-watch-run]');if(!b)return;b.disabled=true;try{
 const session=plan().find(x=>x.id===b.dataset.watchRun),original=base.find(x=>x.id===session.id);
 const {runFit}=await import('/garmin-fit.mjs');window.duoGarminFile(runFit(session,original),'SILLAGE-'+session.date+'-'+session.id+'.fit',{id:'sillage-'+session.id,date:session.date,title:session.title,type:'Run'});
 }catch{const m=document.querySelector('#message');if(m)m.textContent='Export FIT indisponible. Réessaie avec une connexion.'}finally{b.disabled=false}});
})();
