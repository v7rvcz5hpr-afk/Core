(()=>{'use strict';
const root=document.documentElement; root.classList.add('duo-clean');
const media=matchMedia('(max-width:800px)');
const selectors='.mobile-nav, nav[aria-label="Rubriques"]';
const groups=[/aujourd|accueil|home|dashboard|tableau/,/programme|planning|agenda|plan|seance|entrainement/,/coach/,/progres|progression|statistique|journal|carnet|bilan|historique|suivi/];
const states=new Map();
const norm=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const label=e=>norm([e.getAttribute('aria-label'),e.dataset.nav,e.dataset.tab,e.textContent].filter(Boolean).join(' '));
function mount(nav){
 if(states.has(nav)||!media.matches)return;
 const items=[...nav.children].filter(e=>e.matches('button,a')&&!e.hidden&&getComputedStyle(e).display!=='none');
 if(items.length<=5||items.length!==nav.children.length)return;
 const keep=[]; for(const group of groups){const hit=items.find(e=>!keep.includes(e)&&group.test(label(e)));if(!hit)return;keep.push(hit)}
 const extra=items.filter(e=>!keep.includes(e));
 const more=document.createElement('button');more.type='button';more.className='duo-clean-more';more.textContent='··· Plus';more.setAttribute('aria-expanded','false');
 const controller=new AbortController();const opts={signal:controller.signal};
 let opened=false;
 function active(){more.classList.toggle('duo-clean-current',extra.some(e=>e.matches('[aria-current]:not([aria-current="false"]),[aria-selected="true"],.active,.is-active')))}
 function toggle(value,restore=false){opened=value;nav.classList.toggle('duo-clean-open',value);more.setAttribute('aria-expanded',String(value));extra.forEach(e=>e.classList.toggle('duo-clean-collapsed',!value));if(restore)more.focus();active()}
 extra.forEach(e=>e.classList.add('duo-clean-extra'));
 nav.classList.add('duo-clean-nav');nav.append(more);toggle(false);
 more.addEventListener('click',()=>toggle(!opened),opts);
 nav.addEventListener('click',e=>{if(opened&&extra.some(x=>x.contains(e.target)))toggle(false,true)},opts);
 document.addEventListener('keydown',e=>{if(opened&&e.key==='Escape'){e.preventDefault();toggle(false,true)}},opts);
 document.addEventListener('pointerdown',e=>{if(opened&&!nav.contains(e.target))toggle(false)},opts);
 const observer=new MutationObserver(active);extra.forEach(e=>observer.observe(e,{attributes:true,attributeFilter:['aria-current','aria-selected','class']}));
 states.set(nav,{more,extra,observer,controller});
}
function reset(nav,s){s.controller.abort();s.observer.disconnect();s.more.remove();s.extra.forEach(e=>e.classList.remove('duo-clean-extra','duo-clean-collapsed'));nav.classList.remove('duo-clean-nav','duo-clean-open');states.delete(nav)}
function refresh(){for(const [nav,s] of states)if(!media.matches||!nav.isConnected||!s.more.isConnected||s.extra.some(e=>e.parentElement!==nav))reset(nav,s);if(media.matches)document.querySelectorAll(selectors).forEach(mount)}
let queued=false;function schedule(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;refresh()})}
function init(){refresh();new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});media.addEventListener('change',refresh);window.addEventListener('load',refresh,{once:true})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();