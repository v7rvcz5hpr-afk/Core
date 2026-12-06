(()=>{'use strict';const motion=matchMedia('(prefers-reduced-motion: reduce)');
const body=document.body;body.classList.add('duo-flow');document.documentElement.dataset.duoFlow='ready';
let last='',pending=false,animation=null;
const visible=e=>e&&!e.hidden&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
function view(){const home=document.querySelector('[data-home-coach]'),pane=[...home?.querySelectorAll('.clear-pane')||[]].find(visible),dock=document.querySelector('.p15-dock');
const active=[...dock?.querySelectorAll('button[data-p15]')||[]].find(b=>b.matches('.active,.m14-selected,[aria-current="page"]')&&!b.classList.contains('m14-unselected'));
const key=[body.dataset.runPage||'',active?.dataset.p15||'',pane?.getAttribute('aria-label')||''].join('|');
const content=document.querySelector('#screen,#app');return {key,target:visible(pane)&&(!visible(content)||!content.childElementCount||['0','3'].includes(active?.dataset.p15))?pane:visible(content)?content:pane}}
function refresh(){pending=false;const v=view();if(v.key===last)return;const first=!last;last=v.key;if(first||motion.matches||!visible(v.target)||typeof v.target.animate!=='function')return;animation?.cancel();animation=v.target.animate([{opacity:.93,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:160,easing:'cubic-bezier(.2,.7,.2,1)'});}
function schedule(){if(pending)return;pending=true;requestAnimationFrame(()=>requestAnimationFrame(refresh))}
function init(){refresh();document.addEventListener('click',e=>{if(e.target.closest('.p15-dock button,.m14-desktop button,.clear-tabs button,[data-tab],[data-nav]'))schedule()},{passive:true});const dock=document.querySelector('.p15-dock'),home=document.querySelector('[data-home-coach]');const obs=new MutationObserver(schedule);if(dock)obs.observe(dock,{subtree:true,attributes:true,attributeFilter:['class','aria-current','aria-pressed']});for(const pane of home?.querySelectorAll('.clear-pane')||[])obs.observe(pane,{attributes:true,attributeFilter:['hidden','aria-hidden']});obs.observe(body,{attributes:true,attributeFilter:['data-run-page']});motion.addEventListener('change',()=>{if(motion.matches)animation?.cancel()});}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();