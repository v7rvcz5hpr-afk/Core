/* CORE canonical training read model. Pure normalization only: no storage, network, or database writes. */
(function(root){
 "use strict";
 const VERSION="core-training-record-v1";
 const text=value=>value===null||value===undefined?"":String(value).trim();
 const number=value=>value!==null&&value!==undefined&&value!==""&&Number.isFinite(Number(value))?Number(value):null;
 const positive=value=>{const n=number(value);return n!==null&&n>0?n:null};
 function isoDate(value){
  if(!value)return null;
  if(typeof value==="string"){
   const match=value.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T)/);
   if(match){
    const y=Number(match[1]),m=Number(match[2]),d=Number(match[3]),check=new Date(Date.UTC(y,m-1,d));
    if(check.getUTCFullYear()!==y||check.getUTCMonth()!==m-1||check.getUTCDate()!==d)return null;
   }
  }
  const date=new Date(value);return Number.isFinite(date.getTime())?date.toISOString():null;
 }
 function identify(row,payload,index,source){
  const value=row&&(row.id??row.activity_id??row.garmin_activity_id);
  const nested=payload&&(payload.id??payload.activity_id??payload.garmin_activity_id);
  const key=value??nested;
  return key===null||key===undefined||text(key)===""?null:String(key);
 }
 function normalizeActivity(row,index){
  if(!row||typeof row!=="object")return null;
  const p=row.payload&&typeof row.payload==="object"?row.payload:row;
  const source=text(row.source)||"core.activities",sourceKey=identify(row,p,index,source);
  const date=isoDate(row.activity_date||row.date||p.activity_date||p.start_time||p.date);
  const distanceKm=positive(row.distance_km??p.distance_km??p.distanceKm??p.distance);
  const seconds=positive(p.duration_s??p.elapsed_time_s??p.duration_seconds??p.duration_sec);
  const durationMinutes=positive(row.duration_min??row.duration_minutes??p.duration_min??p.duration_minutes)??(seconds!==null?seconds/60:null);
  const sport=text(row.sport||p.sport||p.discipline||p.activity_type||p.type).toLowerCase();
  const title=text(p.activity_name||p.name||p.title||p.discipline||p.activity_type)||"Activité";
  const running=/run|course|trail|running|foot|jog/i.test(sport+" "+title);
  const missingFields=[];
  if(!date)missingFields.push("date");
  if(!distanceKm)missingFields.push("distanceKm");
  if(!durationMinutes)missingFields.push("durationMinutes");
  return {schemaVersion:VERSION,id:sourceKey?"core:"+source+":"+encodeURIComponent(sourceKey):null,source,sourceKey,recordType:running?"running_activity":"activity",date,title,sport,distanceKm,durationMinutes,status:text(row.status||p.status)||"recorded",missingFields};
 }
 function normalizeActivities(rows){
  return (Array.isArray(rows)?rows:[]).map(normalizeActivity).filter(Boolean).sort((a,b)=>(b.date||"").localeCompare(a.date||""));
 }
 function normalizeWorkout(row,index){
  if(!row||typeof row!=="object")return null;
  const p=row.payload&&typeof row.payload==="object"?row.payload:row;
  const source=text(row.source)||"core.planned_workouts";
  const sourceKey=text(row.id||p.id)||null;
  const date=isoDate(row.training_date||row.date||p.training_date||p.date);
  const title=text(p.title||p.name)||text(row.sport).toUpperCase()||"Séance";
  const durationMinutes=positive(row.duration_minutes??p.duration_minutes??p.duration_min);
  const status=text(row.status||p.status)||"proposed";
  const missingFields=[];if(!date)missingFields.push("date");if(!durationMinutes)missingFields.push("durationMinutes");
  return {schemaVersion:VERSION,id:sourceKey?"core:"+source+":"+encodeURIComponent(sourceKey):null,source,sourceKey,recordType:"planned_workout",date,title,sport:text(row.sport||p.sport).toLowerCase(),durationMinutes,status,missingFields};
 }
 function normalizeLegacyCandidate(candidate){
  if(!candidate||typeof candidate!=="object")return null;
  const source=text(candidate.source)||"legacy.unknown",sourceKey=text(candidate.sourceKey)||null;
  const date=isoDate(candidate.date),recordType=text(candidate.type||candidate.recordType)||"legacy_record";
  const distanceKm=positive(candidate.distanceKm),durationMinutes=positive(candidate.durationMinutes);
  const title=text(candidate.title)||"Archive historique";
  const sport=/forge/i.test(source)?"forge":/sillage/i.test(source)?"sillage":"hybrid";
  const missingFields=[];if(!date)missingFields.push("date");if(recordType==="running_activity"&&!distanceKm)missingFields.push("distanceKm");if(!durationMinutes)missingFields.push("durationMinutes");
  const exerciseCount=number(candidate.exerciseCount);
  return {schemaVersion:VERSION,id:sourceKey?"legacy:"+source+":"+encodeURIComponent(sourceKey):null,source,sourceKey,recordType,date,title,sport,distanceKm,durationMinutes,status:text(candidate.status)||"recorded",missingFields,...(exerciseCount!==null?{exerciseCount}:{})};
 }
 function normalizeWorkouts(rows){
  return (Array.isArray(rows)?rows:[]).map(normalizeWorkout).filter(Boolean).filter(x=>!["cancelled","deleted","superseded"].includes(x.status.toLowerCase())).sort((a,b)=>(a.date||"").localeCompare(b.date||""));
 }
 root.CORETrainingModel=Object.freeze({version:VERSION,normalizeActivity,normalizeActivities,normalizeWorkout,normalizeWorkouts,normalizeLegacyCandidate});
})(typeof window!=="undefined"?window:globalThis);
