'use strict';
window.DuoField=(()=>{
 const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const num=v=>Number(v).toLocaleString('fr-FR',{maximumFractionDigits:1});
 const shift=(d,n)=>{const t=new Date(d+'T12:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)};
 function modal(title){
  const dialog=document.createElement('dialog');dialog.className='field-dialog';
  dialog.innerHTML='<header><h2>'+h(title)+'</h2><button type="button" aria-label="Fermer">×</button></header><div class="field-body"></div>';
  dialog.querySelector('button').onclick=()=>dialog.close();
  document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
  return dialog.lastElementChild;
 }
 function download(name,mime,text){
  const url=URL.createObjectURL(new Blob([text],{type:mime})),a=document.createElement('a');
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
 }
 const icsText=s=>String(s).replace(/\\/g,'\\\\').replace(/\r\n|\r|\n/g,'\\n').replace(/[;,]/g,c=>'\\'+c);
 function fold(line){
  const enc=new TextEncoder();let out='',size=0;
  for(const ch of line){const n=enc.encode(ch).length;if(size+n>75){out+='\r\n ';size=1}out+=ch;size+=n}return out;
 }
 function calendarText(rows){
  const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//FORGE Sillage//Calendrier sportif//FR','CALSCALE:GREGORIAN'];
  for(const r of rows){const parts=r.time.split(':').map(Number);const start=new Date(r.day+'T00:00:00');
   start.setHours(parts[0],parts[1],0,0);const end=new Date(+start+r.min*60000);
   const fmt=t=>t.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
   lines.push('BEGIN:VEVENT','UID:'+encodeURIComponent(r.id)+'@forge-sillage','DTSTAMP:'+stamp,'DTSTART:'+fmt(start),'DTEND:'+fmt(end),'SUMMARY:'+icsText(r.title),'END:VEVENT');
  }return [...lines,'END:VCALENDAR'].map(fold).join('\r\n')+'\r\n';
 }
 function calendar(rows,start){
  const b=modal('Ma semaine dans Calendrier');
  if(!rows.length){b.textContent='Aucune séance planifiée cette semaine.';return}
  b.innerHTML='<p>Semaine du '+h(start)+' · horaires locaux de cet appareil. Choisis les séances et leur heure de départ.</p><form>'+rows.map((r,i)=>'<div class="field-event"><label><input type="checkbox" data-include="'+i+'" '+(r.optional?'':'checked')+'> '+h(r.title)+'</label><small>'+h(r.day)+' · '+h(r.min)+' min</small><label>Départ <input type="time" value="'+r.time+'" required></label></div>').join('')+'<button>Exporter les séances cochées (.ics)</button><p role="status"></p></form>';
  b.querySelector('form').onsubmit=e=>{e.preventDefault();const items=[...b.querySelectorAll('.field-event')].flatMap((el,i)=>el.querySelector('[type=checkbox]').checked?[{...rows[i],time:el.querySelector('[type=time]').value}]:[]);
   if(!items.length){b.querySelector('[role=status]').textContent='Coche au moins une séance.';return}
   download('FORGE-Sillage-'+start+'.ics','text/calendar;charset=utf-8',calendarText(items));};
 }
 function fuel(s,save){
  const b=modal('Mon ravito testé'),v=s.fuel||{};
  const fields=[['packed','Ce que j’emporte','Gels, flasques, aliments et quantités'],['used','Ce que j’ai consommé','Quantités réellement bues et mangées']];
  b.innerHTML='<p>'+h(s.title)+' · '+h(s.date)+'</p><form>'+fields.map(([k,label,ph])=>'<label>'+label+'<textarea name="'+k+'" maxlength="600" placeholder="'+ph+'">'+h(v[k])+'</textarea></label>').join('')+'<label>Durée réelle (min)<input name="duration" type="number" min="1" max="3000" value="'+h(v.duration||'')+'"></label><label>Tolérance<select name="feel"><option value="">À renseigner</option>'+['Bien toléré','Mitigé','Difficile'].map(x=>'<option '+(x===v.feel?'selected':'')+'>'+x+'</option>').join('')+'</select></label><label>À retenir<textarea name="note" maxlength="600">'+h(v.note)+'</textarea></label><button>Enregistrer mon ravito</button><p role="status"></p></form>';
  b.querySelector('form').onsubmit=e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));try{save({fuel:data});b.closest('dialog').close()}catch{b.querySelector('[role=status]').textContent='Stockage indisponible. Tes saisies sont encore affichées.'}};
 }
 function summary(s){
  const v=s.fuel;
  return '<article><h4>'+h(s.title)+'</h4><small>'+h(s.date)+(v.duration?' · '+h(v.duration)+' min réalisées':'')+'</small>'+[['Emporté',v.packed],['Consommé',v.used],['Tolérance',v.feel],['À retenir',v.note]].filter(x=>x[1]).map(([label,value])=>'<p><b>'+label+'</b> · '+h(value)+'</p>').join('')+(s.loop?'<p>Parcours conservé · '+num(s.loop.km)+' km</p>':'')+'</article>';
 }
 function routeCard(r){
  const pts=r.coords.filter(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])).slice(0,3001);if(pts.length<2)return '<p>Tracé indisponible.</p>';const xy=profile=>{const xx=pts.map((p,i)=>profile?i:p[0]),yy=pts.map(p=>profile?p[2]:p[1]),x=Math.min(...xx),y=Math.min(...yy),dx=Math.max(...xx)-x||1,dy=Math.max(...yy)-y||1;
   const scale=Math.min(284/(dx*Math.cos(pts[0][1]*Math.PI/180)),100/dy);
   return pts.map((p,i)=>[profile?8+284*(xx[i]-x)/dx:8+(xx[i]-x)*Math.cos(pts[0][1]*Math.PI/180)*scale,profile?110-96*(yy[i]-y)/dy:110-(yy[i]-y)*scale].map(v=>v.toFixed(1)).join(',')).join(' ')};
  const svg=(label,points)=>'<figure><figcaption>'+label+'</figcaption><svg viewBox="0 0 300 120" role="img" aria-label="'+label+'"><polyline fill="none" stroke="currentColor" stroke-width="2.5" points="'+points+'"/></svg></figure>';
  return '<p><strong>'+num(r.km)+' km</strong> · '+(r.up==null?'Dénivelé indisponible':'D+ '+num(r.up)+' m')+' · environ '+r.minutes+' min à ton allure</p>'+svg('Tracé du parcours',xy(false))+(pts.every(p=>Number.isFinite(p[2]))?svg('Profil d’altitude',xy(true)):'')+'<small>Itinéraire piéton calculé par BRouter · données © OpenStreetMap. Les accès et conditions du jour sont à vérifier.</small>';
 }
 async function locate(query){
  const coord=query.match(/^\s*(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)\s*$/);
  if(coord){const lat=+coord[1],lon=+coord[2];if(Math.abs(lat)<85&&Math.abs(lon)<=180)return [lon,lat];throw Error('Coordonnées hors limites.')}
  const url=new URL('https://data.geopf.fr/geocodage/search');url.search=new URLSearchParams({q:query,limit:1});
  const r=await fetch(url,{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error('Recherche du départ indisponible.');
  const f=(await r.json()).features?.[0];if(!f)throw Error('Départ introuvable. Essaie une adresse française ou des coordonnées latitude, longitude.');return f.geometry.coordinates;
 }
 async function candidate(start,km,angle){
  const radius=km/4.6,cos=Math.cos(start[1]*Math.PI/180);
  const waypoint=a=>[start[0]+radius*Math.sin(a)/(111*cos),start[1]+radius*Math.cos(a)/111];
  const via=[start,waypoint(angle),waypoint(angle+1.22),start];
  const url=new URL('https://brouter.de/brouter');url.search=new URLSearchParams({lonlats:via.map(p=>p.map(x=>x.toFixed(5)).join(',')).join('|'),profile:'hiking-mountain',alternativeidx:0,format:'geojson'});
  const res=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!res.ok)throw Error('Calcul piéton indisponible.');
  const f=(await res.json()).features[0],p=f.properties,raw=f.geometry.coordinates,dist=Number(p['track-length'])/1000;
  if(!Number.isFinite(dist)||dist<=0||!Array.isArray(raw)||raw.length<3)throw Error('Pas de boucle exploitable.');
  const stride=Math.max(1,Math.ceil(raw.length/3000)),coords=raw.filter((x,i)=>i%stride===0||i===raw.length-1);
  const msgs=p.messages||[],head=msgs[0]||[],tag=head.indexOf('WayTags'),len=head.indexOf('Distance');
  const path=msgs.slice(1).reduce((sum,m)=>sum+(/highway=(path|track|bridleway)|surface=(ground|dirt|gravel|fine_gravel|unpaved|grass)/.test(m[tag])?Number(m[len])||0:0),0);
  return {coords,km:dist,up:p['filtered ascend']==null?null:Number(p['filtered ascend']),trail:Math.min(1,path/(dist*1000))};
 }
 function routes(s,save){
  const b=modal('Trouver un parcours'),v=s.loop;
  b.innerHTML='<p>'+h(s.title)+'</p><form><label>Départ<input required name="start" minlength="3" placeholder="Adresse en France ou latitude, longitude"></label><label>Durée disponible (min)<input name="minutes" type="number" min="10" max="480" required value="'+Math.min(480,Math.max(10,Number(s.minutes)||60))+'"></label><label>Allure envisagée (min/km)<input name="pace" type="number" step="0.1" min="3" max="18" required value="6"></label><label>Terrain préféré<select name="terrain"><option value="trail">Chemins et sentiers</option><option value="mix">Mixte</option><option value="road">Davantage de routes</option></select></label><button>Rechercher une boucle</button><small>Le départ saisi sert à interroger le géocodage IGN et le calculateur BRouter. Le tracé est conservé si tu le demandes.</small></form><p role="status"></p><div data-result></div>';
  const result=b.querySelector('[data-result]'),status=b.querySelector('[role=status]');
  function show(r,saved){result.innerHTML=routeCard(r)+'<div><button data-gpx>Télécharger le GPX</button> '+(saved?'':'<button data-keep>Conserver pour cette sortie</button>')+'</div>';
   result.querySelector('[data-gpx]').onclick=()=>download('Sillage-'+s.date+'.gpx','application/gpx+xml','<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="Sillage" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>'+h(s.title)+'</name><trkseg>'+r.coords.filter(p=>Array.isArray(p)&&Number.isFinite(p[0])&&Number.isFinite(p[1])).map(p=>'<trkpt lat="'+p[1]+'" lon="'+p[0]+'">'+(Number.isFinite(p[2])?'<ele>'+p[2]+'</ele>':'')+'</trkpt>').join('')+'</trkseg></trk></gpx>');
   if(!saved)result.querySelector('[data-keep]').onclick=()=>{try{save({loop:r});show(r,true);status.textContent='Parcours enregistré pour cette séance.'}catch{status.textContent='Stockage insuffisant. Tu peux télécharger le GPX.'}}}
  if(v)show(v,true);
  b.querySelector('form').onsubmit=async e=>{e.preventDefault();const form=e.target,btn=form.querySelector('button'),d=Object.fromEntries(new FormData(form)),km=d.minutes/d.pace;btn.disabled=true;status.textContent='Recherche de deux boucles piétonnes…';
   try{const start=await locate(d.start),r=[];
    for(const angle of [0.5,3.5]){if(!b.isConnected)return;try{r.push(await candidate(start,km,angle))}catch{}}
    if(!r.length)throw Error('Aucune boucle calculée. Essaie un départ près d’un chemin ou réessaie plus tard.');
    const score=x=>Math.abs(x.km-km)/km+(d.terrain==='trail'?1-x.trail:d.terrain==='road'?x.trail:0)*0.35;
    r.sort((a,b)=>score(a)-score(b));const best=r[0];best.minutes=Math.round(best.km*d.pace);show(best,false);status.textContent='Durée demandée : '+d.minutes+' min · estimation : '+best.minutes+' min.';
   }catch(err){status.textContent=err.message}finally{btn.disabled=false}};
 }
 return {modal,calendar,calendarText,fuel,summary,routes,shift,h};
})();
