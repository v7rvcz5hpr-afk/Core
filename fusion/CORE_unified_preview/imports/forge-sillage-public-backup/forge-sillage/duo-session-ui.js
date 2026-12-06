(()=>{'use strict';
const values=[20,30,45,60,75,90];
function sameOptions(a,b){return a.length>0&&a.length===b.length&&a.map(x=>x.dataset.duration).join(',')===b.map(x=>x.dataset.duration).join(',')}
function simplifyForge(){
 const primary=document.querySelector('.h2line .segment:has(>button[data-duration])');
 const secondary=document.querySelector('#forge-flex-panel .flex-set:has(>button[data-duration])');
 if(!secondary)return;
 const group=secondary.parentElement;
 const visible=primary&&primary.getClientRects().length>0&&getComputedStyle(primary).visibility!=='hidden';
 group.classList.toggle('duo-duration-redundant',!!visible&&sameOptions([...primary.querySelectorAll('button[data-duration]')],[...secondary.querySelectorAll('button[data-duration]')]));
}
function initRun(){
 const input=document.querySelector('#editor #duration');if(!input||document.querySelector('.duo-run-durations'))return;
 const grid=document.createElement('div');grid.className='duo-run-durations';grid.setAttribute('role','group');grid.setAttribute('aria-label','Durées rapides en minutes');
 for(const n of values){const b=document.createElement('button');b.type='button';b.dataset.duoMinutes=String(n);b.textContent=n+' min';b.setAttribute('aria-pressed','false');grid.append(b)}
 const refresh=()=>grid.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(input.value!==''&&Number(input.value)===Number(b.dataset.duoMinutes))));
 grid.addEventListener('click',e=>{const b=e.target.closest('button[data-duo-minutes]');if(!b)return;input.value=b.dataset.duoMinutes;input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}));refresh()});
 input.addEventListener('input',refresh);input.addEventListener('change',refresh);input.before(grid);
 const dialog=input.closest('dialog');if(dialog)new MutationObserver(refresh).observe(dialog,{attributes:true,attributeFilter:['open']});
 document.addEventListener('click',()=>requestAnimationFrame(refresh));refresh();
}
let queued=false;function refresh(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;simplifyForge();initRun()})}
function start(){refresh();new MutationObserver(refresh).observe(document.body,{childList:true,subtree:true});window.addEventListener('resize',refresh)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();