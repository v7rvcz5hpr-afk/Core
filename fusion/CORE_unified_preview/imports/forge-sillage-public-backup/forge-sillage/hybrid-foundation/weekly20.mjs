// Weekly20: reversible overlays, never writes completed activities.
export const KEY='training-page-weekly20-v1';
const num=(v)=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
export const shift=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
export const monday=d=>shift(d,-((new Date(d+'T12:00:00Z').getUTCDay()+6)%7));
export const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function read(store,k,def={}){try{let v=JSON.parse(store.getItem(k));if(typeof v==='string')v=JSON.parse(v);return v??def}catch{return def}}
export const signature=s=>JSON.stringify([s.id,s.date,s.title,s.minutes,s.km??null,s.note??null,s.status??null,s.overrideAt??null]);
const blocked=s=>s.completed===true||s.completedAt||['Réalisée','Annulée','Report à prévoir'].includes(s.status);
export function effectiveRun(s,db,today){const p=db?.active?.changes?.find(c=>c.sport==='run'&&c.id===String(s.id));if(!p||blocked(s)||s.date<today||p.before!==signature(s))return s;return {...s,...p.after,weekly20:true}}
export function forceRule(db,id,today,done){if(done)return null;const p=db?.active?.changes?.find(c=>c.sport==='force'&&c.id===id&&c.date>=today&&c.date<=db.active.end);return p||null}
export function proposal({today,start,runPlan=[],running={},forge={},forgeData={},rows=[],gate,check,legacy={},competitionDate}){
 const end=shift(start,6),activeDate=d=>d>=start&&d<=end&&d>today,changes=[],notes=[],races=typeof competitionDate==='string'&&competitionDate>=start&&competitionDate<=shift(end,3);
 const risk=gate?.allow!==true;const severe=check?.pain?.present===true||legacy.pain==='yes'||['alerte','recuperation'].includes(gate?.status);
 const recentUltra=rows.some(r=>r.sport==='run'&&r.km>=50&&r.date>=shift(today,-13)&&r.date<=today);
 const linked=new Set(Object.values(running.links||{}).map(String));
 const runs=runPlan.map(s=>({...s,...running.edits?.[s.id]})).filter(s=>s.type==='course'&&activeDate(s.date)&&!blocked(s)&&!linked.has(String(s.id))&&num(s.minutes)&&s.minutes>0&&!/^(repos|marche)/i.test(s.title||''));
 for(const s of runs){const hard=/fraction|seuil|tempo|intervall|vma|allure specifique|cote|longue|trail/.test(norm(s.title))||s.minutes>=75;
 if(!risk&&!recentUltra&&!races)continue;
 if(!hard&&s.minutes<=30&&!severe)continue;
 const minutes=severe?0:Math.min(s.minutes,recentUltra?30:hard?40:30);
 const after={title:minutes?'Endurance facile · réévaluation le jour J':'Repos · réévaluation le jour J',minutes,km:'',note:minutes?'Effort 2–3/10, terrain régulier, sans fractionné ni objectif kilométrique. Uniquement après bilan favorable et absence de douleur. Sinon repos.':'Aucun effort concerné tant que les symptômes ne sont pas réévalués. Pas de rattrapage.'};
 changes.push({sport:'run',id:String(s.id),date:s.date,title:s.title,before:signature(s),oldMinutes:s.minutes,after,why:severe?'Signal de sécurité déclaré.':recentUltra?'Ultra récent : reprise progressive.':races?'Échéance proche : réduire les efforts exigeants.':'Récupération non confirmée : proposition prudente.'});}
 const weeks=Array.isArray(forgeData.weeks)?forgeData.weeks:[];
 for(const w of weeks){if(w.end<start||w.start>end||w.n> (Number(forge.program?.weeks)||24))continue;
 for(const [i,s] of (w.workouts||[]).entries()){const id=w.n+'-'+s.key;if(s.optional||forge.sessions?.[id]?.completed||forge.sessions?.[id]?.completedAt||forge.drafts?.[id])continue;
 const dates=Object.entries(forge.calendar||{}).filter(([d,v])=>d>=w.start&&d<=w.end&&Array.isArray(v)&&v.some(x=>x.type===s.key&&!blocked(x))).map(([d])=>d);
 const date=dates.length===1?dates[0]:dates.length===0?shift(w.start,[0,2,4,5][i]??0):null;
 if(!date||!activeDate(date)||w.mode!=='salle')continue;
 const near=runs.some(r=>(/longue|trail/i.test(r.title)||r.minutes>=75)&&r.date>=date&&r.date<=shift(date,1));
 if(severe){notes.push(date+' · '+s.title+' : suspendre les efforts concernés, réévaluer avant toute reprise.');continue;}
 if(!risk&&!recentUltra&&!races&&!near)continue;
 changes.push({sport:'force',id,date,title:s.title,after:{maxSets:2,minRir:4},why:near?'Préserver les jambes avant une longue sortie.':recentUltra?'Reprise post-ultra.':races?'Compétition proche.':'Consolider sans surcharge.',defaultDate:dates.length===0});
 }}
 if(!weeks.length)notes.push('Planning détaillé FORGE absent sur cette page : ouvre FORGE pour inclure la musculation.');
 if(severe)notes.push('Un signal de sécurité interdit toute progression. Réévalue les symptômes ; avis médical si nécessaire.');
 notes.push('Les adaptations sont conditionnelles au bilan du jour. Aucun volume supplémentaire, aucune séance passée ou réalisée modifiée.');
 return {id:start+'-'+Date.now(),start,end,changes,notes,createdAt:new Date().toISOString()};
}
export function activate(db,p){return {...db,active:p,previous:db.active??null,updatedAt:new Date().toISOString()}}
export function undo(db){return {...db,active:db.previous??null,previous:null,updatedAt:new Date().toISOString()}}
export function topic(q){const s=norm(q);return /nutrition|glucide|ravitail|hydrat/.test(s)?'nutrition':/traction|pompe|dips|calisthen|poids du corps/.test(s)?'bodyweight':/musculation|force|squat|couche|hypertroph/.test(s)?'strength':/trail|ultra/.test(s)?'trail':/recuperation|sommeil|fatigue/.test(s)?'recovery':/course|running|marathon|10\s*km|5\s*km|semi|endurance/.test(s)?'running':'hybrid'}
export function route(q){const s=norm(q);if(/^(annule|annuler|retablis|reviens).*(semaine|adaptation|programme|proposition)/.test(s))return 'undo';if(/^(accepte|valide|applique|confirme).*(semaine|adaptation|programme|proposition)/.test(s))return 'accept';if(/(reprogramm|adapte|organise|modifie|planifie|ajuste).*(semaine|hebdomadaire)|semaine prochaine|proposition hebdomadaire/.test(s))return 'plan';if(/(recherch|cherche|etude|publication|scientifique|source|documentation|article)/.test(s))return 'research';return null}
