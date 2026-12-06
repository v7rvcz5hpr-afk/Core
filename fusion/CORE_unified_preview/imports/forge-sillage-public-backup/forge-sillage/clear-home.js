(()=>{'use strict';const p=document.querySelector('[data-home-coach]');if(!p)return;
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
const direct=[...p.children],find=s=>p.querySelector(s),byText=s=>direct.find(x=>x.tagName==='DETAILS'&&x.querySelector('summary')?.textContent.includes(s));
const top=find('.hc-top'),date=find('.daily-date'),plan=find('.daily-plan'),rec=find('.hc-recommend'),verdict=find('[data-hc="verdict"]'),metrics=find('[data-hc="metrics"]'),garmin=byText('Garmin'),check=byText('ressenti'),week=find('.hybrid-week'),progress=byText('Progression'),lab=byText('Laboratoire'),chat=byText('Hybrid Coach');
if(!top||!plan||!rec||!metrics||!check||!chat)return;
p.classList.add('clear-home','duo-coach-focus');
const tabs=el('div','','clear-tabs focus-tabs');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Rubriques du coach');
const area=el('div','','clear-area');const more=el('details','','focus-more');more.append(el('summary','📈 Historique et analyses'));for(const n of [week,progress,lab])if(n)more.append(n);
const settings=el('details','','focus-more');settings.append(el('summary','⚙️ Réglages et localisation'));for(const n of [...direct.filter(x=>x.matches('.daily-location,.daily-location-status')),find('.hc-note')])if(n)settings.append(n);
const hint=el('p','Coach Multisport : équilibre tes disciplines, ta charge et tes priorités.','focus-note');chat.before(hint);
if(verdict)rec.prepend(verdict);
const actions=el('div','','focus-actions'),checkBtn=el('button','📝 Faire mon bilan'),chatBtn=el('button','💬 Parler au coach');checkBtn.type=chatBtn.type='button';actions.append(checkBtn,chatBtn);
const groups=[['🎯','Aujourd’hui',[plan,rec,find('.hybrid-daily-organizer'),find('.hybrid-multisport'),actions]],['📝','Bilan',[check,metrics,garmin,more,settings]],['💬','Coach',[hint,chat]]];
const buttons=[],panels=[];for(const x of direct)if(x.tagName==='H3'&&x.textContent.includes('Ma santé'))x.remove();
for(const [icon,label,nodes] of groups){const b=el('button','','clear-tab');b.type='button';const i=el('span',icon);i.setAttribute('aria-hidden','true');b.append(i,el('span',label));tabs.append(b);const pane=el('section','','clear-pane');pane.setAttribute('aria-label',label);for(const n of nodes.filter(Boolean))pane.append(n);area.append(pane);buttons.push(b);panels.push(pane);b.onclick=()=>show(buttons.indexOf(b));}
function show(i){buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));panels.forEach((x,j)=>x.hidden=i!==j);if(i===2)chat.open=true;}
checkBtn.onclick=()=>{show(1);check.open=true;check.querySelector('summary')?.focus()};chatBtn.onclick=()=>{show(2);chat.querySelector('textarea')?.focus()};
p.append(tabs,area);if(date)top.after(date);
const ph=plan.querySelector('h3');if(ph)ph.textContent='📅 Séance prévue';
const quote=document.querySelector('[data-daily-coach] small');if(quote)quote.textContent='LE MOT DU JOUR';
const title=top.querySelector('h2');if(title)title.textContent='Ton coach';
const subtitle=top.querySelector('small');if(subtitle)subtitle.textContent='MON ESPACE SPORTIF';
const navIcons=p.dataset.homeCoach==='forge'?{'home':'🏠','programme':'💪','tracking':'📈','more':'☰'}:{home:'🏠',planning:'🏃',journal:'📈',transfers:'⌚',profile:'🎯'};
const nav=document.querySelector(p.dataset.homeCoach==='forge'?'.mobile-nav.hybrid-mobile-nav':'nav[aria-label="Rubriques"]');
function icons(){if(!nav)return;for(const b of nav.querySelectorAll('button:not([hidden])')){const k=b.dataset.hybrid||b.dataset.nav||b.dataset.tab,i=b.querySelector('span[aria-hidden]');if(i&&navIcons[k]&&i.textContent!==navIcons[k])i.textContent=navIcons[k]}}
icons();if(nav)new MutationObserver(icons).observe(nav,{childList:true,subtree:true});show(0);
})();