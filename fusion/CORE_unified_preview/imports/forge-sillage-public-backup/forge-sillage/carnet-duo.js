(()=>{
'use strict';
const $=s=>document.querySelector(s), force=window.CarnetForce;
const read=(k,d={})=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const day=(d=new Date())=>d.toLocaleDateString('sv-SE'), shift=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()+n);return day(d)};
const node=(t,s)=>Object.assign(document.createElement(t),{textContent:s??''});
function button(label,act,primary=false){const b=node('button',label);b.type='button';if(primary)b.className='duo-primary';b.onclick=act;return b}
function field(box,label,t='input',value=''){const l=node('label',label),x=node(t);x.value=value;l.append(x);box.append(l);return x}
function numeric(box,label,value,max){const x=field(box,label,'input',value??'');x.type='number';x.min='0';x.step='any';x.max=max;return x}
function record(k,v){localStorage.setItem('training-page-duo-'+encodeURIComponent(k),JSON.stringify({...v,at:new Date().toISOString()}));window.dispatchEvent(new Event('diary-change'))}
const entry=k=>read('training-page-duo-'+encodeURIComponent(k));
const book=()=>read('sillage-v1');function runs(){const edits=book().edits||{};return (window.PLAN||[]).map(x=>({...x,...edits[x.id]}))}
const savedAt=t=>t?new Date(t).toLocaleString('fr-FR',{dateStyle:'short',timeStyle:'short'}):'';
function dialog(title){const d=node('dialog');d.className='duo-dialog';d.setAttribute('aria-label',title);d.append(node('h2',title),button('Fermer',()=>d.close()));document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});d.showModal();return d}
function rows(){
 const r=book(),plans=runs(),forceBook=read('forge-v2-2026'),out=[],linked=new Set();
 for(const a of new Map((r.logs||[]).filter(a=>a.type==='course').map(a=>[a.id,a])).values()){
  const id=r.links?.[a.id],p=plans.find(x=>x.id===id);if(id)linked.add(id);
  out.push({id:'activity-'+a.id,pid:id?'run-'+id:null,date:a.date,title:a.title||'Sortie Garmin',a,p});
 }
 for(const p of plans.filter(p=>p.status==='Réalisée'&&!linked.has(p.id)))out.push({id:'run-'+p.id,date:p.date,title:p.title,p});
 for(const [key,s] of Object.entries(forceBook.sessions||{}).filter(([,v])=>v?.completed&&v.completedAt))out.push({id:'force-'+key,date:day(new Date(s.completedAt)),title:s.title||'FORGE · séance '+s.session,s});
 for(const k of Object.keys(localStorage).filter(k=>k.startsWith('training-page-duo-terrain-'))){const v=read(k);if(v.done)out.push({id:decodeURIComponent(k.slice('training-page-duo-'.length)),date:v.date,title:v.title,variant:v})}
 for(const [date,v] of Object.entries(read('duo-daily-extra-v1'))){if(v?.title&&v.minutes>0)out.push({id:'extra-'+date,date,title:'⚡ '+v.title,extra:v});}
 return out.sort((a,b)=>b.date.localeCompare(a.date));
}
function note(row){return {...(row.pid?entry(row.pid):{}),...entry(row.id)}}
function line(box,label,value,unit=''){if(value!==undefined&&value!==null&&value!=='')box.append(node('p',label+' · '+value+(unit?' '+unit:'')))}
function detail(row){
 const d=dialog(row.title),v=note(row),a=row.a||{},p=row.p;
 d.append(node('p',row.date));if(row.extra)line(d,'Durée déclarée du complément',row.extra.minutes,'min');
 if(p){line(d,'Prévu',p.title);line(d,'Durée prévue',p.minutes,'min');line(d,'Distance prévue',p.km,'km');line(d,'D+ prévu',p.elevation??v.targetGain,'m')}
 if(row.a){line(d,'Durée Garmin',a.minutes,'min');line(d,'Distance Garmin',a.km,'km');line(d,'D+ Garmin',a.elevationGain??a.elevation??a.ascent,'m')}
 if(row.s){line(d,'Compte rendu FORGE',row.s.notes);for(const e of row.s.items||[])line(d,e.name,(e.sets||[]).map(x=>x.reps+' rép.').join(' / '))}
 if(row.variant)for(const e of row.variant.sets||[])line(d,e.name,e.reps);
 const form=node('form');d.append(form);const feel=field(form,'Ressenti de la séance','textarea',v.feel??p?.victory??row.s?.victory??'');feel.maxLength=1000;
 const legs=field(form,'État des jambes','select');for(const label of ['Non renseigné','Bonnes sensations','Jambes lourdes'])legs.add(new Option(label,label));legs.value=v.legs||'Non renseigné';
 const trail=!!(row.a||p);let gain,targetGain,flat,fuel,finish,minutes;
 if(trail){const section=node('details');section.open=true;section.append(node('summary','Bilan EcoTrail'));form.append(section);
 minutes=numeric(section,'Durée réalisée (min)',v.minutes??a.minutes,3000);
 targetGain=numeric(section,'D+ prévu (m)',v.targetGain??p?.elevation,20000);gain=numeric(section,'D+ réalisé (m)',v.gain??a.elevationGain??a.elevation??a.ascent,20000);
 flat=numeric(section,'Première difficulté sur le plat (km)',v.flat,600);fuel=field(section,'Aliments et boissons réellement pris','textarea',v.fuel||'');finish=field(section,'Sensations en fin de sortie','textarea',v.finish||'')}
 const stamp=node('p',v.at?'Enregistré sur cet appareil le '+savedAt(v.at):'');stamp.setAttribute('role','status');
 const save=node('button','Enregistrer mon bilan');save.className='duo-primary';form.append(save,stamp);
 form.onsubmit=e=>{e.preventDefault();try{record(row.id,{...note(row),feel:feel.value,legs:legs.value,...(trail?{minutes:minutes.value,targetGain:targetGain.value,gain:gain.value,flat:flat.value,fuel:fuel.value,finish:finish.value}:{})});stamp.textContent='Enregistré sur cet appareil le '+savedAt(entry(row.id).at);refresh()}catch{stamp.textContent='Échec de sauvegarde. Garde cette fenêtre ouverte pour réessayer.'}};
}
function journal(){const d=dialog('Journal commun');const data=rows();if(!data.length)d.append(node('p','Tes activités importées et tes séances validées apparaîtront ici.'));
 const filters=node('div'),list=node('div');d.append(filters,list);
 function draw(trail){list.replaceChildren();for(const row of data.filter(r=>!trail||r.a||r.p)){const article=node('article'),n=note(row);article.append(node('strong',row.title),node('p',row.date+(row.a?' · Garmin':row.extra?' · Complément':'')),button('Ouvrir le bilan',()=>detail(row)));line(article,'Ressenti',n.feel);if(n.flat!==''&&n.flat!=null)line(article,'Difficulté sur le plat',n.flat,'km');line(article,'Ravitaillement',n.fuel);list.append(article)}}
 filters.append(button('Toutes les séances',()=>draw(false)),button('Course à pied',()=>draw(true)));draw(false);
 const link=node('a','Importer ou associer une activité');link.href='/sillage/?duo=import';d.append(link);
}
function equipment(){
 const selected=force.selected(),exercises=force.exercises(),d=dialog('Adapter au matériel'),form=node('form');d.append(form);
 const prefs=entry('materiel'),gear=field(form,'Matériel disponible','select'),duration=numeric(form,'Temps disponible (min)',prefs.duration||25,180);duration.min=5;
 for(const s of ['Barre de traction','TRX','Élastique','Poids du corps'])gear.add(new Option(s,s));gear.value=prefs.gear||'Barre de traction';
 const list=node('div'),status=node('p');status.setAttribute('role','status');form.append(list);let fields=[];
 function compose(){list.replaceChildren();fields=[];const count=Number(duration.value)<=15?2:Number(duration.value)<=30?3:5,names=[];
 for(const e of exercises){const name=e.name.toLowerCase();let variant;
 if(/traction|tirage|rowing|pull|row/.test(name))variant=({'Barre de traction':'Tractions strictes','TRX':'Rowing au TRX','Élastique':'Rowing assis à l’élastique','Poids du corps':'Élévations des bras en W au sol'})[gear.value];
 else if(/squat|presse à cuisses|fente|jambe/.test(name))variant=gear.value==='TRX'?'Fentes assistées au TRX':'Squats au poids du corps';
 else if(/soulevé|ischio|deadlift|hip/.test(name))variant='Pont fessier au sol';
 else if(/développé|pompe|pector|dips/.test(name))variant=gear.value==='TRX'?'Pompes inclinées au TRX':'Pompes au sol';
 else if(/gainage|planche|abdo|core/.test(name))variant='Gainage (secondes)';
 else if(/curl|biceps/.test(name)&&gear.value==='Élastique')variant='Curl à l’élastique';
 else variant='';if(variant&&!names.includes(variant))names.push(variant);if(names.length===count)break}
 if(!names.length){list.append(node('p','Aucune variante identifiée pour les exercices de cette fiche.'));return}
 const prior=rows().filter(r=>r.variant);
 for(const name of names){const old=prior.flatMap(r=>r.variant.sets||[]).find(e=>e.name===name);const x=field(list,name+' · séries réalisées (ex. 8 / 7 / 6)','input','');x.placeholder=old?'Dernière fois : '+old.reps:'Répétitions ou secondes par série';x.maxLength=90;fields.push({name,x})}}
 gear.onchange=compose;duration.onchange=compose;compose();
 const submit=node('button','Enregistrer la variante réalisée');form.append(submit,status);form.onsubmit=e=>{e.preventDefault();const sets=fields.filter(f=>f.x.value.trim()).map(f=>({name:f.name,reps:f.x.value.trim()}));if(!sets.length){status.textContent='Renseigne au moins une série réalisée.';return}
 try{record('materiel',{gear:gear.value,duration:duration.value});record('terrain-'+selected+'-'+day(),{date:day(),done:true,title:'FORGE · '+gear.value,selected,sets,duration:Number(duration.value)});status.textContent='Variante enregistrée dans le journal commun.';refresh()}catch{status.textContent='Sauvegarde impossible sur cet appareil.'}};
}
function suggest(box,all){
 const today=day(),long=runs().filter(p=>p.date>=today&&p.minutes>0&&(/longue/i.test(p.title)||p.minutes>=75)&&!['Réalisée','Annulée'].includes(p.status));
 for(const leg of all.filter(r=>r.legs&&!r.done&&!r.optional&&r.date>=today&&r.date<=shift(today,7))){
 const tired=rows().find(r=>r.date<=today&&r.date>=shift(today,-2)&&note(r).legs==='Jambes lourdes');
 if(tired&&leg.date<=shift(today,2)&&leg.duration>20){const key='duree-'+leg.id+'-'+tired.id;
 if(!entry(key).decision){const cut=Math.max(20,leg.duration-15),c=node('details');c.append(node('summary','Coach · adapter la durée'),node('p',leg.title+' · '+leg.date+'. Tu as indiqué « jambes lourdes » le '+tired.date+'. Créneau proposé : '+cut+' min au lieu de '+leg.duration+' min.'),button('Accepter '+cut+' min',()=>{force.shorten(leg,cut);record(key,{decision:'acceptée'});refresh()}),button('Garder la durée',()=>{record(key,{decision:'conservée'});refresh()}));box.append(c)}}
 const conflict=long.find(p=>p.date>=shift(leg.date,-1)&&p.date<=shift(leg.date,1));if(!conflict)continue;
 const date=Array.from({length:7},(_,i)=>shift(leg.start,i)).filter(d=>d>=today&&d!==leg.date&&!all.some(r=>!r.optional&&r.date===d)&&!runs().some(p=>p.date===d&&p.minutes>0)&&long.every(p=>d<shift(p.date,-1)||d>shift(p.date,1))).sort((a,b)=>Math.abs(Date.parse(a)-Date.parse(leg.date))-Math.abs(Date.parse(b)-Date.parse(leg.date)))[0];if(!date)continue;
 const key='decision-'+leg.id+'-'+conflict.date+'-'+leg.date;if(entry(key).keep)continue;
 const c=node('details');c.append(node('summary','Coach · ajuster la semaine'),node('p',leg.title+' est prévue le '+leg.date+'. '+conflict.title+' tombe le '+conflict.date+'. Créneau libre proposé : '+date+'.'));
 c.append(button('Accepter le déplacement',()=>{force.move(leg,date);refresh()}),button('Garder le programme',()=>{record(key,{keep:true});refresh()}));box.append(c);break}
}
const home=$('[data-home-coach]'),mount=node('section');mount.className='duo-card';
function refresh(){
 if(!home)return;const pane=home.querySelector('.clear-pane')||home;if(!mount.isConnected){pane.prepend(mount);const plan=pane.querySelector('.daily-plan');if(plan){const more=node('details');more.className='duo-plan-detail';more.append(node('summary','Programme du jour'));plan.before(more);more.append(plan)}}mount.replaceChildren();
 const today=day(),data=rows(),all=force?.rows()||[],recent=data.filter(r=>r.date===today&&(force?r.s||r.variant:r.a||r.p));
 const upcoming=(force?all.filter(r=>!r.done&&!r.optional):runs().filter(r=>r.minutes>0&&!['Réalisée','Annulée'].includes(r.status))).filter(r=>r.date>=today).sort((a,b)=>a.date.localeCompare(b.date))[0];
 mount.append(node('small',recent.length?'Séance enregistrée':upcoming?.date===today?'Aujourd’hui':'Prochaine séance'));
 const row=recent[0];mount.append(node('h3',row?.title||upcoming?.title||'Aucune séance prévue'));
 if(row)mount.append(button('Faire mon bilan',()=>detail(row),true));
 else if(upcoming){mount.append(node('p',upcoming.date+' · '+(upcoming.duration||upcoming.minutes)+' min'),button('Voir ma séance',()=>{if(force)force.open(upcoming);else {switchTab('planning');w=weekOf(upcoming.date);returnToSession(upcoming.id,'')}},true))}
 mount.append(button('Journal commun',journal));if(force)suggest(mount,all);else {const a=node('a','Revoir ma semaine de force');a.href='/?duo=semaine';mount.append(a)}
}
function attach(){if(!force)return;const form=$('#logger')||$('#app [data-venue]')?.parentElement;if(form&&!$('#duo-equipment')){const b=button('Adapter au matériel',equipment);b.className='duo-equipment';b.id='duo-equipment';form.prepend(b)}}
refresh();attach();if(force&&new URLSearchParams(location.search).get('duo')==='semaine'){const choice=mount.querySelector('details');if(choice){choice.open=true;choice.scrollIntoView()}}if(force&&$('#app'))new MutationObserver(attach).observe($('#app'),{childList:true,subtree:true});
for(const e of ['diary-change','diary-restored','storage','pageshow'])window.addEventListener(e,refresh);
if(!force&&new URLSearchParams(location.search).get('duo')==='import')document.querySelector('[data-tab="transfers"]')?.click();
})();
