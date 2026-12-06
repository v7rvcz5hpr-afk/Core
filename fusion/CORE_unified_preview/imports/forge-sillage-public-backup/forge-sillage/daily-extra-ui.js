(()=>{'use strict';
const p=document.querySelector('[data-home-coach]'),E=window.DuoDailyExtra;if(!p||!E)return;
const key='duo-daily-extra-v1',read=k=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch{return {}}},el=(tag,s,c)=>{const n=document.createElement(tag);if(s)n.textContent=s;if(c)n.className=c;return n};
function mount(){
 const pane=p.querySelector('.clear-pane[aria-label="Aujourd’hui"]');if(!pane)return false;if(pane.querySelector('.duo-extra'))return true;
 const card=el('section','','duo-extra');card.setAttribute('aria-label','Suggestion du jour');const head=el('div','','extra-head');head.append(el('span','⚡','extra-symbol'),el('div','SUGGESTION DU JOUR','extra-kicker'));card.append(head);
 const title=el('h3','','extra-title'),meta=el('p','','extra-meta'),reason=el('p','','extra-reason'),details=el('details','','extra-details'),list=el('ol','','extra-blocks');details.append(el('summary','Voir les exercices'),list);
 const mark=el('button','✓ Marquer comme réalisée','extra-mark');mark.type='button';const undo=el('button','Annuler la validation','extra-undo');undo.type='button';const status=el('p','','extra-status');status.setAttribute('role','status');card.append(title,meta,reason,details,mark,undo,status);
 const before=pane.querySelector('.focus-actions');pane.insertBefore(card,before||null);
 let current=null,last='';
 function draw(){const d=E.paris(),check=read('duo-coach-hub-v1').days?.[d]||{},db=read(key),done=!!db[d],level=p.querySelector('[data-hc="verdict"]')?.dataset.level||'';
 const multi=window.HybridCoachML?.multi?.stats(read('hybrid-multisport-v1'),d);const load=E.context(d,read('forge-v2-2026'),read('sillage-v1'),window.PLAN||[]);const x=E.choose({date:d,check:multi?.pain?{...check,pain:'yes'}:check,level:multi?.hard?'récupération':level,load,done:done||!!multi?.today.length}),sig=JSON.stringify([d,x,done]);if(sig===last)return;last=sig;current={d,x};card.dataset.kind=x.kind;title.textContent=x.emoji+' '+x.title;meta.textContent=(x.minutes?x.minutes+' min · ':'')+x.effort;reason.textContent=x.reason;list.replaceChildren(...x.blocks.map(([time,desc])=>{const li=el('li');li.append(el('strong',time),el('span',desc));return li}));details.hidden=!x.blocks.length;mark.hidden=!x.minutes||done;undo.hidden=!done;status.textContent=done?'Enregistré sur cet appareil · commun aux deux sports.':'Optionnel · une seule suggestion par jour, pour les deux sports.';}
 mark.onclick=()=>{if(!current?.x.minutes)return;const db=read(key);db[current.d]={title:current.x.title,minutes:current.x.minutes,at:new Date().toISOString()};try{localStorage.setItem(key,JSON.stringify(db));draw()}catch{status.textContent='Impossible d’enregistrer sur cet appareil.'}};
 undo.onclick=()=>{const db=read(key);delete db[E.paris()];try{localStorage.setItem(key,JSON.stringify(db));draw()}catch{status.textContent='Impossible de modifier la validation.'}};
 const verdict=p.querySelector('[data-hc="verdict"]');if(verdict)new MutationObserver(draw).observe(verdict,{attributes:true,childList:true,subtree:true,attributeFilter:['data-level']});
 window.addEventListener('storage',draw);window.addEventListener('diary-change',draw);window.addEventListener('pageshow',draw);p.addEventListener('submit',()=>setTimeout(draw,0));document.addEventListener('visibilitychange',()=>{if(!document.hidden)draw()});draw();return true;
}
if(!mount()){const o=new MutationObserver(()=>{if(mount())o.disconnect()});o.observe(p,{childList:true,subtree:true});setTimeout(()=>o.disconnect(),10000)}
})();