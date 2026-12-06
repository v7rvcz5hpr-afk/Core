(function(root){const api=(function core(){
const num=x=>{const s=String(x??'').trim();if(!s||/^[—–-]/.test(s))return null;const m=s.replace(/[\u202f\u00a0]/g,' ').match(/^(\d+(?:[,.]\d+)?)/);return m?Number(m[1].replace(',','.')):null};
const ring=x=>Number.isFinite(x)&&x>=0&&x<=100?x:null;
const day=x=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit'}).format(x);
const shift=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
function series(rows,date){return Array.from({length:7},(_,i)=>{const d=shift(date,i-6),a=rows.filter(x=>x.date===d&&x.sport==='run'&&Number.isFinite(x.km)&&x.km>0);return{date:d,km:a.length?a.reduce((s,x)=>s+x.km,0):null}})}
return{num,ring,day,series};
})();if(typeof module==='object'&&module.exports)module.exports=api;else root.NovaGlass=api})(globalThis);