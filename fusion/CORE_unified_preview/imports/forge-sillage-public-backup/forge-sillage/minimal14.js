(()=>{'use strict';
function start(){
const home=document.querySelector('[data-home-coach]');if(!home||document.body.classList.contains('minimal14'))return;
const run=home.dataset.homeCoach==='sillage',nav=document.querySelector(run?'nav[aria-label="Rubriques"]':'.mobile-nav.hybrid-mobile-nav'),desktop=document.querySelector('.desktop-nav');
if(!nav)return;
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt)n.textContent=txt;return n};
const button=(icon,label,action)=>{const b=el('button','m14-nav-item');b.type='button';const e=el('span','m14-icon',icon);e.setAttribute('aria-hidden','true');b.append(e,el('span','m14-label',label));b.onclick=action;return b};
const decorate=(b,icon,label)=>{if(!b)return;b.classList.add('m14-nav-item');b.setAttribute('aria-label',label);const e=el('span','m14-icon',icon);e.setAttribute('aria-hidden','true');b.replaceChildren(e,el('span','m14-label',label));};
const primary=run?nav.querySelector('[data-tab="home"]'):nav.querySelector('[data-hybrid="home"]');
const sessions=run?nav.querySelector('[data-tab="planning"]'):nav.querySelector('[data-nav="programme"]');
const tracking=run?nav.querySelector('[data-tab="journal"]'):nav.querySelector('[data-hybrid="tracking"]');
if(!primary||!sessions||!tracking)return;
document.body.classList.add('minimal14');nav.classList.add('m14-dock');
const coachTab=()=>Array.from(home.querySelectorAll('.clear-tab')).find(b=>b.textContent.includes('Coach'));
const dayTab=()=>Array.from(home.querySelectorAll('.clear-tab')).find(b=>b.textContent.includes('Aujourd'));
const selectedCoach=()=>coachTab()?.getAttribute('aria-pressed')==='true';
function showCoach(){primary.click();requestAnimationFrame(()=>{const t=coachTab();if(t){t.click();const box=home.querySelector('.coach-compact13');if(box){box.open=true;box.scrollIntoView({block:'start',behavior:'auto'});}}sync();});}
const coach=button('🤖','Coach',showCoach);coach.dataset.m14='coach';coach.setAttribute('aria-label','Coach');
decorate(primary,'🏠','Accueil');decorate(sessions,run?'🏃':'💪','Séances');decorate(tracking,'📈','Suivi');
const originalMore=run?null:nav.querySelector('[data-hybrid="more"]');
let extra,dialog=null;
if(run){
const transfers=nav.querySelector('[data-tab="transfers"]'),profile=nav.querySelector('[data-tab="profile"]');
if(transfers&&profile){
for(const b of [transfers,profile]){b.classList.add('m14-nav-secondary');b.hidden=true;}
dialog=el('dialog','m14-more-dialog');dialog.setAttribute('aria-label','Plus · SILLAGE');const head=el('div','m14-more-head');head.append(el('h2','','⚙️ Plus'));const close=el('button','m14-close','✕');close.type='button';close.setAttribute('aria-label','Fermer');close.onclick=()=>dialog.close();head.append(close);dialog.append(head);
const grid=el('div','m14-more-grid');
for(const [icon,label,target] of [['⌚','Import Garmin',transfers],['🎯','Objectifs et repères',profile]])grid.append(button(icon,label,()=>{dialog.close();target.click();sync();}));
const recovery=el('a','m14-nav-item');recovery.href='/recovery/';recovery.append(el('span','m14-icon','💓'),el('span','m14-label','Récupération'));grid.append(recovery);dialog.append(grid);document.body.append(dialog);
extra=button('⚙️','Plus',()=>{if(!dialog.open)dialog.showModal();});extra.dataset.m14='more';dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
nav.append(coach,extra);
}
}else if(originalMore){decorate(originalMore,'⚙️','Plus');nav.insertBefore(coach,originalMore);extra=originalMore;
const icons={programme:'💪',agenda:'📅',coach:'🏋️',academy:'📚',mobility:'🧘',watch:'⌚',advice:'🥗',settings:'⚙️',tracking:'📈'};
const sheet=document.getElementById('hybrid-more-sheet');if(sheet){sheet.classList.add('m14-sheet');const title=sheet.querySelector('#hybrid-more-title');if(title)title.textContent='⚙️ Plus';for(const b of sheet.querySelectorAll('.hybrid-menu-grid button')){const icon=b.querySelector('span');if(icon&&icons[b.dataset.hybrid])icon.textContent=icons[b.dataset.hybrid];}}
}
let deskCoach=null,deskHome=null;
if(desktop&&!run){desktop.classList.add('m14-desktop');deskHome=desktop.querySelector('[data-nav="dashboard"]');const ds=desktop.querySelector('[data-nav="programme"]'),dj=desktop.querySelector('[data-nav="journal"]');
if(deskHome&&ds&&dj){
const more=el('details','m14-desktop-more');more.append(el('summary','','⚙️ Plus'));
const others=[...desktop.querySelectorAll('button')].filter(b=>![deskHome,ds,dj].includes(b));const emoji={agenda:'📅',coach:'🏋️',academy:'📚',watch:'⌚',conseils:'🥗',reglages:'⚙️'};
for(const b of others){const k=b.dataset.nav||b.dataset.hybrid;const old=b.querySelector('.nav-icon');if(old&&emoji[k])old.textContent=emoji[k];more.append(b);}
desktop.querySelectorAll('.hybrid-nav-label').forEach(n=>n.remove());
deskCoach=button('🤖','Coach',showCoach);deskCoach.classList.add('nav-item');desktop.append(deskCoach,more);
decorate(deskHome,'🏠','Accueil');decorate(ds,'💪','Séances');decorate(dj,'📈','Suivi');
}}
function sync(){
const activeHome=primary.classList.contains('active')||primary.getAttribute('aria-current')==='page'||(!run&&deskHome?.classList.contains('active'));
const c=!!activeHome&&selectedCoach();
for(const b of [coach,deskCoach].filter(Boolean)){b.classList.toggle('m14-selected',c);if(b.getAttribute('aria-current')!==(c?'page':'false'))b.setAttribute('aria-current',c?'page':'false');}
for(const b of [primary,deskHome].filter(Boolean)){b.classList.toggle('m14-unselected',c);}
if(run&&extra){const isMore=['transfers','profile'].includes(document.body.dataset.runPage);extra.classList.toggle('m14-selected',isMore);if(extra.getAttribute('aria-current')!==(isMore?'page':'false'))extra.setAttribute('aria-current',isMore?'page':'false');}
}
primary.addEventListener('click',()=>requestAnimationFrame(()=>{dayTab()?.click();sync()}));
deskHome?.addEventListener('click',()=>requestAnimationFrame(()=>{dayTab()?.click();sync()}));
const activeObserver=new MutationObserver(sync);activeObserver.observe(nav,{subtree:true,attributes:true,attributeFilter:['class','aria-current']});if(desktop)activeObserver.observe(desktop,{subtree:true,attributes:true,attributeFilter:['class']});activeObserver.observe(home,{subtree:true,attributes:true,attributeFilter:['aria-pressed']});sync();
function organize(){
 const today=home.querySelector('.clear-pane[aria-label="Aujourd’hui"]'),bilan=home.querySelector('.clear-pane[aria-label="Bilan"]');if(!today||!bilan)return false;
 if(!today.querySelector('.m14-organize')){
  const daily=home.querySelector('.hybrid-daily-organizer'),multi=home.querySelector('.hybrid-multisport');if(daily&&multi){const group=el('details','m14-organize');group.append(el('summary','','🗓️ Organiser ma journée'));daily.before(group);group.append(daily,multi);const s=daily.querySelector('summary');if(s)s.textContent='🎯 Créneau et priorité';const m=multi.querySelector('summary');if(m)m.textContent='🌍 Activité multisport';}
 }
 const garmin=home.querySelector('.hybrid-garmin-analysis');if(garmin&&garmin.parentElement!==bilan)bilan.prepend(garmin);
 const nova=today.querySelector('.nova-dashboard');if(nova&&!nova.classList.contains('m14-nova')){
  nova.classList.add('m14-nova');const heading=nova.querySelector('.nova-heading');if(heading){const h=heading.querySelector('h2');if(h)h.textContent='Ma forme';}
  const focus=nova.querySelector('.nova-focus');if(focus){const detail=el('details','m14-focus-details');detail.append(el('summary','','📊 Sommeil et distances'),focus);bilan.append(detail);}
  const quick=nova.querySelector('.nova-rubrics');if(quick){const details=el('details','m14-quick');details.append(el('summary','','✨ Accès rapides'),quick);nova.append(details);}
  for(const h of nova.querySelectorAll('.nova-section-title'))h.remove();
 }
 const h=home.querySelector('.hc-top h2');if(h)h.textContent='Mon espace sportif';
 return !!(garmin&&nova);
}
if(!organize()){const obs=new MutationObserver(()=>{if(organize())obs.disconnect();});obs.observe(home,{subtree:true,childList:true});setTimeout(()=>obs.disconnect(),15000);}
document.documentElement.dataset.m14='ready';
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();