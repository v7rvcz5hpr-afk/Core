(()=>{'use strict';
function init(){
 const body=document.body,nav=document.querySelector('.m14-dock'),home=document.querySelector('[data-home-coach]');if(!nav||!home||body.classList.contains('portrait15'))return;
 const run=home.dataset.homeCoach==='sillage',mq=matchMedia('(max-width:800px)'),ns='http://www.w3.org/2000/svg';
 const paths={Accueil:['M3 10.5 12 3l9 7.5','M5 9v12h14V9','M10 21v-7h4v7'],Séances:run?['M5 18l4-6 4 3 5-9','M4 21h16','M13 4h7v7']:['M3 9v6m3-9v12m12-12v12m3-9v6M6 12h12'],Suivi:['M4 4v16h16','M7 15l4-4 3 3 6-7'],Coach:['M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-9l-5 3v-3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2','M8 10h.01M12 10h.01M16 10h.01'],Plus:['M5 6h14M5 12h14M5 18h14']};
 const visible=[...nav.children].filter(b=>b.tagName==='BUTTON'&&!b.hidden&&!b.classList.contains('m14-nav-secondary'));
 if(visible.length!==5)return;
 for(const [i,b] of visible.entries()){
   const label=['Accueil','Séances','Suivi','Coach','Plus'][i];b.dataset.p15=String(i);b.setAttribute('aria-label',label);
   const old=b.querySelector('.m14-icon');if(old)old.classList.add('p15-old-icon');
   const svg=document.createElementNS(ns,'svg');for(const [k,val] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.7','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false',class:'p15-icon'}))svg.setAttribute(k,val);
   for(const d of paths[label]){const p=document.createElementNS(ns,'path');p.setAttribute('d',d);svg.append(p);}b.prepend(svg);
 }
 let scroll=run?null:document.querySelector('.shell'),placeholder=null,wrapper=null;
 if(!run&&!scroll)return;
 const roots=run?[...body.children].filter(n=>n.matches('.sport-switch,header,main.wrap,.atmosphere-bar,.atmosphere-controls')):[];
 if(run&&!roots.some(n=>n.matches('main.wrap')))return;
 function viewport(){
   if(!mq.matches)return;
   const v=window.visualViewport;if(v&&Math.abs(v.scale-1)<.02){body.style.setProperty('--p15-vh',v.height+'px');body.style.setProperty('--p15-top',Math.max(0,v.offsetTop)+'px');}
   else{body.style.removeProperty('--p15-vh');body.style.removeProperty('--p15-top');}
 }
 function setMode(){
   if(mq.matches){
     if(run&&!wrapper){placeholder=document.createComment('portrait15 original menu');nav.before(placeholder);wrapper=document.createElement('div');wrapper.className='p15-scroll';body.insertBefore(wrapper,roots[0]);for(const n of roots)wrapper.append(n);body.insertBefore(nav,wrapper.nextSibling);scroll=wrapper;}
     if(scroll)scroll.classList.add('p15-scroll');
     body.classList.add('p15-mobile');viewport();
   }else{
     body.classList.remove('p15-mobile');body.style.removeProperty('--p15-vh');body.style.removeProperty('--p15-top');
     if(run&&wrapper){if(placeholder?.parentNode)placeholder.replaceWith(nav);for(const n of roots)body.insertBefore(n,wrapper);wrapper.remove();wrapper=null;placeholder=null;scroll=null;}
     else scroll?.classList.remove('p15-scroll');
   }
 }
 body.classList.add('portrait15');nav.classList.add('p15-dock');
 setMode();mq.addEventListener('change',setMode);
 window.addEventListener('resize',viewport,{passive:true});window.visualViewport?.addEventListener('resize',viewport,{passive:true});window.visualViewport?.addEventListener('scroll',viewport,{passive:true});
 nav.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!mq.matches||!scroll)return;if(b.dataset.p15==='0'||b.dataset.p15==='1'||b.dataset.p15==='2'||b.dataset.tab==='transfers'||b.dataset.tab==='profile')scroll.scrollTo({top:0,behavior:'instant'});},true);
 // Keep the old routing and the original controls intact. No second dock.
 document.documentElement.dataset.portrait15='ready';
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();