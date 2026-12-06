(function ui(){
'use strict';
const E=window.NovaGlass;if(!E)return;
const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n},read=k=>{try{return JSON.parse(localStorage.getItem(k))||{}}catch{return {}}};
const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const home=document.querySelector('[data-home-coach]');if(!home)return;
function mount(){
const pane=home.querySelector('.clear-pane[aria-label="Aujourd’hui"]')||[...home.querySelectorAll('.clear-pane')].find(x=>norm(x.getAttribute('aria-label')).includes('aujourd'));
if(!pane)return false;if(pane.querySelector('.nova-dashboard'))return true;
const d=el('section',null,'nova-dashboard');d.setAttribute('aria-label','Tableau de bord performance');
const heading=el('div',null,'nova-heading');heading.append(el('div','MON COACH','nova-kicker'),el('h2','Indispensables'),el('p','Tes données, tes séances, ta progression.','nova-sub'));d.append(heading);
const metrics=el('div',null,'nova-metrics');d.append(metrics);
const fh=el('h2','Focus','nova-section-title'),focus=el('section',null,'nova-card nova-focus');d.append(fh,focus);
const coach=el('button',null,'nova-card nova-coach');coach.type='button';const coachIcon=el('span','💡','nova-coach-icon'),coachCopy=el('span',null,'nova-coach-copy'),coachTitle=el('strong','Coach du jour'),coachText=el('span','Consulter mes recommandations','nova-sub');coachCopy.append(coachTitle,coachText);coach.append(coachIcon,coachCopy,el('span','›','nova-chevron'));d.append(coach);
const rh=el('h2','Rubriques','nova-section-title'),rub=el('div',null,'nova-rubrics');d.append(rh,rub);
function tab(name,target){const b=[...home.querySelectorAll('.clear-tab')].find(x=>norm(x.textContent).includes(name));if(b){b.click();requestAnimationFrame(()=>{const t=home.querySelector(target);if(t){if(t.tagName==='DETAILS')t.open=true;t.scrollIntoView({block:'start',behavior:'auto'});}});return true}return false}
function scrollCoach(){const rec=home.querySelector('.hc-recommend');if(rec){rec.querySelector('.lab-review')?.setAttribute('open','');rec.scrollIntoView({block:'start',behavior:'auto'})}}
coach.onclick=scrollCoach;
for(const [icon,title,color,href,action] of [['🏃','Course à pied','blue','/sillage/',null],['💪','Musculation','orange','/',null],['📊','Bilans','green',null,()=>{if(!tab('bilan','.lab-review'))document.querySelector('.lab-review')?.scrollIntoView()}],['🧠','Coach','purple',null,()=>{if(!tab('coach','.ultimate-lab'))scrollCoach()}]]){
 const a=el(href?'a':'button',null,'nova-tile nova-'+color);if(href)a.href=href;else{a.type='button';a.onclick=action}a.append(el('span',icon,'nova-tile-icon'),el('strong',title),el('span','›','nova-tile-arrow'));rub.append(a);
}
pane.insertBefore(d,pane.firstChild);
let signature='';function draw(){
const nodes=[...home.querySelectorAll('[data-hc="metrics"] .hc-metric')];const vals=nodes.map(n=>({label:n.querySelector('span')?.textContent||'',value:n.querySelector('strong')?.textContent||'—',base:n.querySelector('small')?.textContent||''}));
const find=needle=>vals.find(v=>norm(v.label).includes(needle))||{value:'—',base:''};
const score=find('score sommeil'),sleep=vals.find(v=>norm(v.label).includes('sommeil')&&!norm(v.label).includes('score'))||{value:'—',base:''},battery=find('body battery'),hrv=find('vfc'),hr=find('fc repos');
const date=E.day(new Date()),Lab=window.DuoCoachLab,rows=Lab?Lab.rows(read('forge-v2-2026'),read('sillage-v1'),window.PLAN||[],{}):[],series=E.series(rows,date);
const verdict=home.querySelector('[data-hc="verdict"]')?.textContent?.trim()||'Consulter mes recommandations';
const sig=JSON.stringify([score,sleep,battery,hrv,hr,series,verdict]);if(sig===signature)return;signature=sig;
metrics.replaceChildren();for(const [icon,title,v,color,percent] of [['😴','Sommeil',score,'blue',true],['⚡','Batterie',battery,'orange',true],['💓','VFC',hrv,'purple',false],['❤️','FC repos',hr,'green',false]]){
 if(percent?E.ring(E.num(v.value))===null:E.num(v.value)===null)continue;
 const c=el('a',null,'nova-card nova-metric nova-'+color);c.href='/recovery/';c.setAttribute('aria-label',title+' : '+v.value+' ; voir la récupération');const t=el('span',icon+' '+title,'nova-metric-label'),g=el('span',null,'nova-ring'),value=el('strong',v.value,'nova-number');const n=percent?E.ring(E.num(v.value)):null;
 if(n!==null){g.style.setProperty('--progress',n+'%');g.classList.add('has-value')}else if(!percent&&E.num(v.value)!==null)g.classList.add('plain-value');else g.classList.add('unknown-value');g.append(value);c.append(t,g);metrics.append(c)
}
focus.replaceChildren();const hasSleep=E.ring(E.num(score.value))!==null||E.num(sleep.value)!==null;if(hasSleep){const line=el('div',null,'nova-focus-top');line.append(el('h3','😴 Sommeil'),el('a','Détails ›','nova-link'));line.lastChild.href='/recovery/';focus.append(line);
const values=el('div',null,'nova-focus-values');for(const [v,t] of [[score.value,'Score'],[sleep.value,'Durée'],[hrv.value,'VFC']]){if(t==='Score'?E.ring(E.num(v))===null:E.num(v)===null)continue;const item=el('div');item.append(el('strong',v),el('small',t));values.append(item)}focus.append(values);
const known=E.ring(E.num(score.value));if(known!==null){const bar=el('div',null,'nova-score-track'),fill=el('span');fill.style.width=known+'%';bar.append(fill);bar.setAttribute('aria-label','Score de sommeil '+known+' sur 100');focus.append(bar)}
if(score.base&&score.base!=='Pas de référence')focus.append(el('p',score.base,'nova-sub'));}
const chart=el('div',null,'nova-chart');chart.append(el('h3','🏃 Distance · 7 jours'));const max=Math.max(1,...series.map(x=>x.km||0)),columns=el('div',null,'nova-columns');for(const x of series){const col=el('div',null,'nova-col'),value=el('span',x.km===null?'—':x.km.toLocaleString('fr-FR',{maximumFractionDigits:1}),'nova-col-value'),track=el('div',null,'nova-col-track'),fill=el('span');if(x.km!==null){fill.style.height=Math.max(3,x.km/max*100)+'%';track.append(fill)}else track.classList.add('nova-no-data');col.append(value,track,el('small',x.date.slice(8,10)+'/'+x.date.slice(5,7)));columns.append(col)}chart.append(columns,el('p','Distances enregistrées en km · — = aucune mesure','nova-sub'));focus.append(chart);coachText.textContent=verdict.slice(0,130);
}
let pending=false;const update=()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;draw()})};const obs=new MutationObserver(records=>{if(records.some(r=>!d.contains(r.target)))update()});obs.observe(home,{subtree:true,childList:true,characterData:true});window.addEventListener('storage',update);window.addEventListener('diary-change',update);document.addEventListener('visibilitychange',update);draw();return true;
}
if(!mount()){const o=new MutationObserver(()=>{if(mount())o.disconnect()});o.observe(home,{subtree:true,childList:true});setTimeout(()=>o.disconnect(),30000)}
})();