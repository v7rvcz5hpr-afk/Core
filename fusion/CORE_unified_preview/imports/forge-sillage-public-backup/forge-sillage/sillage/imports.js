(() => {
  "use strict";
  const DB_KEY = "forge-v2-2026";

  const normal = value => String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
  const numeric = value => {
    if (value == null || !String(value).trim() || value === "--") return null;
    const n = Number(String(value).replace(/[\s\u202f]/g, "").replace(",", "."));
    return Number.isFinite(n) && n >= 0 ? n : null;
  };
  function dateOnly(value) {
    let text = String(value || "").trim();
    const fr = text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (fr) text = fr[3] + "-" + fr[2].padStart(2, "0") + "-" + fr[1].padStart(2, "0");
    const day = text.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
    if (!day) return "";
    const parsed = new Date(day+"T12:00:00Z");
    return Number.isFinite(+parsed) && parsed.toISOString().slice(0,10) === day ? day : "";
  }
  function minutes(value) {
    const v = String(value || "").trim();
    if (!v.includes(":")) return numeric(v);
    const tokens = v.split(":").map(numeric);
    if (tokens.length > 3 || tokens.some(n=>n===null)) return null;
    return tokens.reduce((t,n)=>t*60+n,0)/60;
  }
  function parseCsv(text) {
    const first = text.replace(/^\uFEFF/,"").split(/\r?\n/,1)[0];
    const sep = first.includes(";") ? ";" : first.includes("\t") ? "\t" : ",";
    const rows=[]; let row=[], field="", quoted=false;
    for(let i=0;i<text.length;i++){
      const ch=text[i];
      if(ch==='"'){
        if(quoted && text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;
      }else if(!quoted && ch===sep){row.push(field);field="";}
      else if(!quoted && ch==="\n"){row.push(field.replace(/\r$/,""));rows.push(row);row=[];field="";}
      else field+=ch;
    }
    if(quoted) throw Error("Guillemets CSV incomplets.");
    if(field || row.length){row.push(field.replace(/\r$/,""));rows.push(row);}
    const headers=(rows.shift() || []).map(normal);
    if(!headers.includes("date")) throw Error("La colonne Date manque. Utilise l’export CSV de la liste des activités Garmin Connect.");
    if(!headers.some(h=>["type d'activite","type d’activite","activity type","type","type d activite"].includes(h))) throw Error("Colonne de type d’activité introuvable.");
    const parseRow = parts => {
      const get=(...names)=>parts[headers.findIndex(h=>names.includes(h))]||"";
      const sport=normal(get("type d’activite","type d'activite","activity type","type","type d activite"));
      if (!/^(?:(?:trail|ultra trail|ultramarathon|running|trail running|track running|treadmill running|virtual run|indoor running|road running|course|course à pied|course a pied|course sur tapis|course sur piste|tapis de course))(?:$| \()/.test(sport)) return null;
      const type = "course";
      const rawDate=get("date");
      const date=dateOnly(rawDate);
      const unit=headers.find(h=>/^distance/.test(h)) || "";
      const distance=numeric(get(unit));
      const km=distance===null?null:distance*(/\bmi\b|mile/.test(unit)?1.609344:1);
      const duration=minutes(get("duree","temps","time","elapsed time","temps ecoule","moving time"));
      if(!date || !(km>0))return null;
      const title=get("titre","title","nom","name") || "Course Garmin";
      return {id:"garmin-csv:"+rawDate+":"+type+":"+km+":"+title,date,type,title,km,minutes:duration,source:"Garmin CSV",elevation:numeric(get("ascension totale","total ascent","denivele positif")),hr:numeric(get("frequence cardiaque moyenne","fc moyenne","avg hr"))};
    };
    return rows.map(parseRow).filter(Boolean);
  }
  function unpack(data){
    if(data?.app!=="FORGE")throw Error("Sauvegarde FORGE non reconnue.");
    let db;
    if(data.format===1 && typeof data.items?.[DB_KEY]==="string")db=JSON.parse(data.items[DB_KEY]);
    else if(data.version===2)db=data.data;
    if(!db || typeof db.sessions!=="object" || !db.sessions || Array.isArray(db.sessions))throw Error("Cette sauvegarde ne contient pas le carnet FORGE attendu.");
    return db;
  }
  function fromForge(data){
    const db=unpack(data), list=[];
    for(const [key,run] of Object.entries(db.v4?.garminRuns || {})){
      if(!run || !dateOnly(run.date) || !(numeric(run.distanceKm)>0))continue;
      list.push({id:run.ecotrailId || "forge-run:"+key,date:dateOnly(run.date),type:"course",title:String(run.name || "Course FORGE"),km:numeric(run.distanceKm),minutes:numeric(run.durationMin),source:"FORGE · "+String(run.origin || "carnet")});
    }
    return list;
  }
  window.mountTransfers=function(element,onActivities,openJournal=()=>{}){
    element.innerHTML='<p>Les activités importées et les ajustements du planning sont conservés dans ce navigateur.</p><div class="transfer-grid"><section class="transfer-card"><h3>Activités Garmin</h3><p>Sur iPhone, choisis une sortie depuis Fichiers ou iCloud Drive (FIT, TCX ou CSV des activités). Pour un ZIP, touche-le dans Fichiers pour le décompresser. Le journal conserve le résumé de course.<br><a href="https://connect.garmin.com/modern/activities" target="_blank" rel="noopener">Ouvrir Garmin Connect dans Safari</a> · <a href="https://support.garmin.com/fr-FR/?faq=W1TvTPW8JZ6LfJSfK512Q8" target="_blank" rel="noopener">Comment exporter une activité</a></p><label>⌚ Choisir une activité <input type="file" accept=".fit,.tcx,.csv,application/octet-stream,text/xml,application/xml,text/csv" data-garmin></label></section><section class="transfer-card"><h3>Récupérer mes anciennes courses</h3><p>Dans FORGE, télécharge ta sauvegarde depuis « Sauvegarde et cloud » ou « Mes données ». Importe le JSON pour retrouver tes anciennes sorties de course à pied.</p><p><a href="https://forge-musculation-dylan.vercel.app/" target="_blank" rel="noopener noreferrer">Ouvrir mon site FORGE</a></p><label>Sauvegarde FORGE <input type="file" accept=".json,application/json" data-forge></label></section></div><p role="status" aria-live="polite" data-status></p><button type="button" data-journal hidden>Voir le journal</button>';
    const status=element.querySelector("[data-status]");
    const journal=element.querySelector("[data-journal]");
    journal.onclick=openJournal;

    for(const selector of ["garmin","forge"]){
      const input=element.querySelector("[data-"+selector+"]");
      input.onchange=async()=>{
        const file=input.files?.[0]; if(!file)return;
        element.querySelector('[data-review]')?.remove();
        let stage="lecture";
        try{
          if(file.size>12*1024*1024)throw Error("Fichier trop volumineux (maximum 12 Mo).");
          let entries;
          if(selector==="forge"){const data=JSON.parse(await file.text());entries=fromForge(data);}
          else if(/\.(fit|tcx)$/i.test(file.name)){
            status.textContent="Lecture de l’activité…";const parser=await import('/garmin-fit.mjs');
            entries=/\.fit$/i.test(file.name)?parser.parseFit(await file.arrayBuffer()):parser.parseTcx(await file.text());
          }else if(/\.csv$/i.test(file.name))entries=parseCsv(await file.text());else throw Error("Choisis un fichier FIT, TCX ou CSV.");
          element.querySelector('[data-review]')?.remove();
          const review=document.createElement('section');review.dataset.review='';status.after(review);
          const existing=JSON.parse(localStorage.getItem('sillage-v1')||'{}').logs||[];
          stage="validation";const seen=[...existing],choices=[];
          for(const activity of entries){
           const exact=seen.some(x=>x.id===activity.id);
           const similar=!exact&&seen.some(x=>x.date===activity.date&&Math.abs(x.km-activity.km)<0.03&&
             (x.minutes==null||activity.minutes==null||Math.abs(x.minutes-activity.minutes)<2));
           const label=document.createElement('label'),check=document.createElement('input');
           check.type='checkbox';check.disabled=exact;check.checked=!exact&&!similar;
           label.append(check,document.createTextNode((exact?'Déjà importée':similar?'À vérifier':'Nouvelle')+' · '+activity.date+' · '+activity.title+' · '+Number(activity.km).toFixed(2)+' km'));
           review.append(label);choices.push({activity,check});seen.push(activity);
          }
          const duplicates=choices.filter(x=>x.check.disabled).length;status.textContent=entries.length?(duplicates+' déjà présente(s) · '+(entries.length-duplicates)+' à examiner.'):'Aucune sortie exploitable dans ce fichier.';
          if(entries.length){
           const confirm=document.createElement('button');confirm.type='button';confirm.textContent='Importer la sélection';
           confirm.onclick=async()=>{confirm.disabled=true;try{const added=await onActivities(choices.filter(x=>x.check.checked).map(x=>x.activity));status.textContent=added+' sortie'+(added===1?'':'s')+' ajoutée'+(added===1?'':'s')+' · '+choices.filter(x=>x.check.disabled).length+' déjà présente(s).';journal.hidden=false;review.remove()}catch{status.textContent='Sauvegarde impossible dans ce navigateur. Libère de l’espace puis réessaie.';confirm.disabled=false}};
           review.append(confirm);
          }
        }catch(e){status.textContent="Échec de "+stage+" · "+e.message;}
        input.value="";
      };
    }

  };
  window.ecotrailTransferFormats={parseCsv,fromForge};
})();

