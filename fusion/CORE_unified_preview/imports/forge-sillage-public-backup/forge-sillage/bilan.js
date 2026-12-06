window.Bilan = (() => {
  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)) || {} } catch { return {} }
  }
  function latest() {
    const lifts = Object.values(read('forge-v2-2026').sessions || {})
      .filter(x => x?.completed).map(x => ({at:x.completedAt, score:Number(x.fatigue), sport:'FORGE', detail:(x.items||[]).reduce((n,e)=>n+(e.sets||[]).length,0)+' séries enregistrées'}));
    const journal=read('sillage-v1');
    const runs = Object.entries(journal.edits || {})
      .filter(([,x]) => x?.status==='Réalisée').map(([key,x]) => {
        const log=(journal.logs||[]).find(a=>journal.links?.[a.id]===key);
        return {at:x.completedAt, score:Number(x.fatigue),sport:'SILLAGE',detail:log ? Number(log.minutes||0)+' min enregistrées' : 'sortie validée'};
      });
    const now = Date.now();
    const recent=[...lifts,...runs].filter(x=>Date.parse(x.at)<=now&&now-Date.parse(x.at)<=72*3600000).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));return recent.find(x=>x.score>=6&&x.score<=10&&now-Date.parse(x.at)<=48*3600000)||recent.find(x=>x.score>=1&&x.score<=10)||recent[0];
  }
  function summary() {
    const x = latest();
    if (!x) return 'Aucun bilan enregistré dans les dernières 72 h.';
    return 'Bilan récent '+x.sport+' · '+x.detail+' · '+new Date(x.at).toLocaleDateString('fr-FR')+' · '+(x.score>=1 && x.score<=10 ? 'fatigue '+x.score+'/10.' : 'fatigue non renseignée.');
  }
  return {latest, summary};
})();
