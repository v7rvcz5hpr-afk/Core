export const day=x=>{if(typeof x!=='string')return '';if(/^\d{4}-\d{2}-\d{2}$/.test(x))return Number.isFinite(Date.parse(x))?x:'';const d=new Date(x);return Number.isFinite(+d)?new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Paris'}).format(d):''};
export const shift=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const arr=x=>Array.isArray(x)?x:[],num=x=>x!==null&&x!==''&&x!==undefined&&typeof x!=='boolean'&&Number.isFinite(Number(x))?Number(x):null;
const positive=x=>{const n=num(x);return n!==null&&n>0?n:null};
const sum=xs=>xs.length?xs.reduce((a,b)=>a+b,0):null;
const mean=xs=>xs.length?sum(xs)/xs.length:null;
const round=x=>x===null?null:Math.round(x*10)/10;
const range=x=>{const s=String(x??'').replaceAll(',','.').trim();const m=s.match(/^(\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d+(?:\.\d+)?))?$/);return m?(Number(m[1])+Number(m[2]||m[1]))/2:null};
const rest=p=>['Annulée','Report à prévoir','Reportée'].includes(p.status)||/^(repos|marche(?![ –-]course)|valence.*report)/i.test(p.title||'');
export const metrics={bench:{label:'Développé couché',unit:'kg',ids:['bench'],estimate:true},squat:{label:'Squat',unit:'kg',ids:['squat'],estimate:true},dead:{label:'Soulevé de terre',unit:'kg',ids:['dead'],estimate:true},pullups:{label:'Tractions sans lest',unit:'rép.',ids:['pullbw','pullw']},pushups:{label:'Pompes sans lest',unit:'rép.',ids:[],pattern:/^pompes?(?: classiques?| strictes?)?$/i},dips:{label:'Dips sans lest',unit:'rép.',ids:[],pattern:/^dips?(?: stricts?)?$/i}};
function exerciseBest(logs,metric){const m=metrics[metric];if(!m)return null;const vals=[];for(const l of logs)for(const e of arr(l.items)){if(!m.ids.includes(e.id)&&!m.pattern?.test(String(e.name||'')))continue;for(const st of arr(e.sets)){if(st.done===false||st.completed===false)continue;const kg=num(st.kg),reps=positive(st.reps);if(!reps)continue;if(m.estimate&&kg>0&&reps<=10)vals.push(kg*(reps===1?1:1+reps/30));else if(!m.estimate&&(kg===null||kg===0)&&reps<=100)vals.push(reps)}}return vals.length?round(Math.max(...vals)):null}
export function aggregate({start='2026-11-23',count=52,today,run={},force={},plan=[],forceWeeks=[],reviews={},metric='bench',venue='salle'}){
 const unique=new Map();for(const a of arr(run.logs)){if(a?.type==='course'&&a.id&&day(a.date)){const k=a.garminActivityId?'g:'+a.garminActivityId:String(a.id);if(!unique.has(k))unique.set(k,a)}}
 const logs=[...unique.values()].filter(a=>day(a.date)<=today);
 const links=run.links||{},linked=new Set(logs.map(a=>links[a.id]).filter(Boolean));
 const planned=arr(plan).map(p=>({...p,...run.edits?.[p.id],id:p.id})).filter(p=>p.type==='course'&&!rest(p)&&(positive(p.minutes)||positive(range(p.km))));
 const byId=new Map(arr(plan).map(x=>[x.id,x]));
 const manual=Object.entries(run.edits||{}).filter(([id,e])=>e.status==='Réalisée'&&!linked.has(id)&&!rest({...byId.get(id),...e})).map(([id,e])=>({id,date:day(e.completedAt)||day(e.date)||day(byId.get(id)?.date)})).filter(x=>x.date&&x.date<=today);
 const strength=Object.values(force.sessions||{}).filter(s=>s?.completed&&day(s.completedAt||s.date)&&day(s.completedAt||s.date)<=today);
 const out=[];
 for(let i=0;i<count;i++){const a=shift(start,7*i),b=shift(a,6),inside=d=>d>=a&&d<=b;
  const r=logs.filter(x=>inside(day(x.date))),m=manual.filter(x=>inside(x.date)),f=strength.filter(x=>inside(day(x.completedAt||x.date))),p=planned.filter(x=>inside(x.date)),w=forceWeeks.find(x=>x.start===a)||null;
  const k=r.map(x=>positive(x.km)).filter(x=>x!==null),minutes=r.map(x=>positive(x.minutes)).filter(x=>x!==null),pairs=r.filter(x=>positive(x.km)&&positive(x.minutes)),pr=p.map(x=>range(x.km)).filter(x=>x!==null&&x>0);
  const rp=r.map(x=>num(reviews['run:'+x.id]?.rpe)).filter(x=>x!==null&&x>=0&&x<=10);
  const sets=f.flatMap(x=>arr(x.items).flatMap(y=>arr(y.sets))).filter(x=>x.done!==false&&x.completed!==false&&positive(x.reps));
  const loads=sets.filter(x=>positive(x.kg)).map(x=>Number(x.kg)*Number(x.reps));
  const fr=f.map(x=>num(x.rpe)).filter(x=>x!==null&&x>=0&&x<=10);
  const future=a>today,plannedForce=w?arr(w.workouts).filter(x=>!x.optional).length:null;
  out.push({n:i+1,start:a,end:b,future,partial:a<=today&&b>today,runCount:r.length+m.length||null,plannedRun:p.length||null,km:round(sum(k)),kmKnown:k.length,runLogged:r.length,manual:m.length,plannedKm:pr.length===p.length&&p.length?round(sum(pr)):null,plannedKmKnown:pr.length,minutes:round(sum(minutes)),pace:pairs.length?Math.round(sum(pairs.map(x=>Number(x.minutes)))*60/sum(pairs.map(x=>Number(x.km)))):null,elevation:round(sum(r.map(x=>num(x.elevation)).filter(x=>x!==null&&x>=0))),runRpe:round(mean(rp)),forceCount:f.length||null,plannedForce:plannedForce||null,sets:sets.length||null,tonnage:round(sum(loads)),forceRpe:round(mean(fr)),best:exerciseBest(f.filter(x=>x.venue===venue),metric),runRows:r.map(x=>({title:x.title||'Course',date:x.date,km:positive(x.km),minutes:positive(x.minutes),linked:!!links[x.id]})),forceRows:f.map(x=>({title:x.title||'Séance '+(x.session||''),date:day(x.completedAt||x.date),venue:x.venue||''})),phase:p.find(x=>x.phase)?.phase||w?.name||''});
 }
 return out;
}
