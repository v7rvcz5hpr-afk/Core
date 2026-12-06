
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s));
const finite=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const num=(v,min,max)=>finite(v,min,max)?v:null;
export function normalizeActivity(a){
 if(!a||a.isParent===true)return null;
 const sport=String(a.activityType?.typeKey||a.activityType||'').toLowerCase();
 if(!/^(running|trail_running|treadmill_running|track_running|indoor_running|virtual_running|ultra_running|street_running|obstacle_run)$/.test(sport)&&a.activityType?.parentTypeId!==1)return null;
 const id=String(a.activityId??'');const date=String(a.startTimeLocal??'').slice(0,10);
 if(!/^\d{1,24}$/.test(id)||!validDate(date))return null;
 const duration=num(a.duration,1,172800)??num(a.movingDuration,1,172800)??num(a.elapsedDuration,1,172800);
 const distance=num(a.distance,1,500000);if(duration===null||distance===null)return null;
 const result={id:'garmin-api:'+id,garminActivityId:id,date,type:'course',title:String(a.activityName||'Course Garmin').slice(0,180),minutes:Math.round(duration/6)/10,km:Math.round(distance/10)/100,source:'Garmin Connect',sport};
 const start=String(a.startTimeGMT||'');if(/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}/.test(start)){const d=new Date(start.replace(' ','T').replace(/Z$/,'')+'Z');if(Number.isFinite(+d))result.startAt=d.toISOString()}
 for(const [key,value,lo,hi] of [['hr',a.averageHR,1,260],['maxHr',a.maxHR,1,280],['elevation',a.elevationGain,0,30000],['cadence',a.averageRunningCadenceInStepsPerMinute,1,300]])if(finite(value,lo,hi))result[key]=Math.round(value);
 return result;
}
const similar=(a,b)=>a.date===b.date&&Number.isFinite(Number(b.km))&&Number(b.km)>0&&Number.isFinite(Number(b.minutes))&&Number(b.minutes)>0&&Math.abs(a.km-Number(b.km))<=0.05&&Math.abs(a.minutes-Number(b.minutes))<=1.5;
const plannedDistance=v=>{const s=String(v??'').replace(',','.').trim();const m=s.match(/^(\d+(?:\.\d+)?)(?:\s*[–-]\s*(\d+(?:\.\d+)?))?$/);return m?(Number(m[1])+Number(m[2]||m[1]))/2:null};
function compatible(a,p){
 if(p.type!=='course'||p.date!==a.date||['Annulée','Report à prévoir','Reportée'].includes(p.status)||/^(repos|marche(?![ –-]course)|valence.*report)/i.test(String(p.title||'')))return false;
 const m=Number(p.minutes),km=plannedDistance(p.km);
 if(!(m>0)&&!(km>0))return false;
 if(m>0&&(a.minutes<m*.5||a.minutes>m*1.7))return false;
 if(km>0&&(a.km<km*.55||a.km>km*1.6))return false;
 return true;
}
export function reconcile(raw,activities,base,today){
 const db={...raw,logs:Array.isArray(raw?.logs)?raw.logs.map(x=>({...x})):[],edits:{...(raw?.edits||{})},links:{...(raw?.links||{})}};
 const incoming=Array.from(new Map((Array.isArray(activities)?activities:[]).filter(a=>a?.type==='course'&&/^garmin-api:\d+$/.test(a.id)&&validDate(a.date)&&a.date<=today&&finite(a.km,.01,500)&&finite(a.minutes,.1,2880)).map(a=>[a.id,a])).values());
 let added=0,merged=0,linked=0,ambiguous=0;const touched=[],pairs=[];
 for(const a of incoming){
  if(db.logs.some(b=>b.id===a.id||b.garminActivityId===a.garminActivityId))continue;
  const match=db.logs.filter(b=>b.type==='course'&&!b.garminActivityId&&similar(a,b));
  if(match.length>1||(match.length===1&&incoming.filter(x=>similar(x,match[0])).length>1)){ambiguous++;continue;}
  if(match.length===1){const b=match[0];b.garminActivityId=a.garminActivityId;b.garminSource='Garmin Connect';if(a.startAt&&!b.startAt)b.startAt=a.startAt;for(const k of ['hr','maxHr','elevation','cadence'])if(b[k]==null&&a[k]!=null)b[k]=a[k];merged++;touched.push(b);}
  else{db.logs.push({...a});added++;touched.push(db.logs.at(-1));}
 }
 const schedule=(Array.isArray(base)?base:[]).map(p=>({...p,...db.edits[p.id],id:p.id}));
 for(const a of touched){
  if(db.links[a.id])continue;
  if(db.logs.filter(b=>b.type==='course'&&b.date===a.date).length!==1)continue;
  const candidates=schedule.filter(p=>compatible(a,p)&&!Object.values(db.links).includes(p.id));
  if(candidates.length!==1)continue;
  const p=candidates[0],prev=db.edits[p.id]||{};
  db.links[a.id]=p.id;db.edits[p.id]={...prev,status:'Réalisée',completedAt:prev.completedAt||a.startAt||a.date+'T12:00:00.000Z'};
  pairs.push({activityId:a.id,planId:p.id});linked++;
 }
 return {db,added,merged,linked,ambiguous,pairs,changed:added+merged+linked>0};
}
