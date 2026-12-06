/* Preferences only: no personal or Garmin data is stored here. */
(()=>{"use strict";
const root=document.documentElement;
const by=id=>document.getElementById(id);
const read=(k,f)=>{try{return localStorage.getItem(k)||f}catch{return f}};
const write=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const valid=(v,allowed,f)=>allowed.includes(v)?v:f;
const old=read("hub-theme","");
let theme=valid(read("hub-appearance-mode",old==="dark"?"night":"auto"),["auto","day","evening","night"],"auto");
let contrast=valid(read("hub-appearance-contrast","normal"),["normal","high"],"normal");
let size=valid(read("hub-appearance-text","normal"),["normal","large"],"normal");
function currentTheme(hour){return hour>=7&&hour<19?"day":hour>=19&&hour<22?"evening":"night"}
function localHour(){return Number(new Intl.DateTimeFormat("en-GB",{timeZone:"Europe/Paris",hour:"2-digit",hourCycle:"h23"}).format(new Date()))}
function apply(){
 const active=theme==="auto"?currentTheme(localHour()):theme;
 root.dataset.theme=active;root.dataset.contrast=contrast;root.dataset.text=size;
 const label={day:"☀️ Journée",evening:"🌅 Soirée",night:"🌙 Nuit"}[active];
 const control=by("theme-choice");if(control)control.value=theme;
 if(by("contrast-choice"))by("contrast-choice").checked=contrast==="high";
 if(by("text-choice"))by("text-choice").value=size;
 if(by("appearance-info"))by("appearance-info").textContent=label+(theme==="auto"?" · mode automatique":" · mode manuel")+(contrast==="high"?" · contraste renforcé":"");
 const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=active==="night"?"#111a19":active==="evening"?"#f4eadc":"#f4f6f2";
}
apply();
by("theme-choice").addEventListener("change",e=>{theme=valid(e.target.value,["auto","day","evening","night"],"auto");write("hub-appearance-mode",theme);apply()});
by("contrast-choice").addEventListener("change",e=>{contrast=e.target.checked?"high":"normal";write("hub-appearance-contrast",contrast);apply()});
by("text-choice").addEventListener("change",e=>{size=e.target.value==="large"?"large":"normal";write("hub-appearance-text",size);apply()});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)apply()});
document.addEventListener("keydown",e=>{if(e.key==="Escape"&&by("appearance").open){by("appearance").open=false;by("appearance").querySelector("summary").focus()}});
setInterval(()=>{if(theme==="auto")apply()},60000);
})();