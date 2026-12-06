(()=>{'use strict';
const names=['Accueil','Séances','Suivi','Coach','Plus'];
function fix(){const dock=document.querySelector('.p15-dock');if(!dock)return false;const buttons=Array.from(dock.querySelectorAll(':scope > button[data-p15]'));if(buttons.length!==5)return false;
for(const b of buttons){const n=names[Number(b.dataset.p15)];if(!n)continue;const l=b.querySelector('.m14-label');if(l&&l.textContent!==n)l.textContent=n;b.setAttribute('aria-label',n);
if(l){for(const [k,v] of Object.entries({'max-width':'none','min-width':'0','width':'auto','overflow':'visible','text-overflow':'clip','white-space':'nowrap','letter-spacing':'0','font-size':'clamp(.75rem, 3vw, .875rem)','line-height':'1.25'})){if(l.style.getPropertyValue(k)!==v||l.style.getPropertyPriority(k)!=='important')l.style.setProperty(k,v,'important');}}}
document.documentElement.dataset.centered16='ready';return true}
function start(){if(fix())return;const observer=new MutationObserver(()=>{if(fix())observer.disconnect()});observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','data-p15']});setTimeout(()=>observer.disconnect(),15000)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();