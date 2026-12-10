/* CORE — Contexte Coach IA fondé sur Supabase (Garmin accès direct).
   Construit le contexte envoyé au Coach à partir du snapshot privé
   chargé par la page (Edge Function coach-hub). Aucun chiffre inventé :
   seules les valeurs du snapshot sont utilisées, et toute donnée
   manquante est signalée explicitement. Le verdict de readiness est
   déterministe (règles explicites ci-dessous), calculé ici, pas par l'IA.
   freddy ne sert plus que de repli silencieux si le snapshot est vide. */
(function () {
  "use strict";

  var WEEK = [
    "Séance A — Pecs, épaules, triceps (1 h 30)",
    "Course — séance qualité",
    "Séance B — Jambes + dos lourd (1 h 30)",
    "Repos",
    "Séance C — Dos volume + bras (1 h 30)",
    "Repos",
    "Sortie longue"
  ];

  var PROGRAM_RULES = [
    "Récupération et santé avant performance.",
    "Progression musculation par RIR : série principale réussie avec au moins 1 RIR → +2,5 kg la semaine suivante ; RIR 0 ou technique dégradée → charge maintenue ou réduite.",
    "Jambes lourdes le mercredi protégées : la qualité course est le mardi, jamais de course dure la veille des jambes.",
    "En cas de fatigue, couper d'abord la course facile (lundi et vendredi), jamais le sommeil.",
    "Séances proposées puis validées par Dylan : le Coach propose, Dylan décide, rien n'est appliqué sans son accord."
  ];

  function num(v) { var n = parseFloat(String(v).replace(",", ".")); return isFinite(n) ? n : null; }
  function fr(n, dec) {
    if (n == null || !isFinite(n)) return "—";
    return Number(n).toLocaleString("fr-FR", { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 });
  }
  function fmtSleepH(h) {
    if (h == null) return null;
    var total = Math.round(h * 60);
    return Math.floor(total / 60) + " h " + String(total % 60).padStart(2, "0");
  }
  function frDate(iso) {
    var d = new Date(String(iso || "") + (String(iso || "").length === 10 ? "T12:00:00" : ""));
    if (isNaN(d)) return String(iso || "");
    return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
  }
  function frDateTime(iso) {
    var d = new Date(iso); if (isNaN(d)) return String(iso || "");
    return d.toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  }
  function todayKey() {
    return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  }
  function dayDiff(aIso, bIso) {
    var a = new Date(aIso + "T12:00:00"), b = new Date(bIso + "T12:00:00");
    if (isNaN(a) || isNaN(b)) return null;
    return Math.round((b - a) / 86400000);
  }
  function avg(vals) {
    var v = vals.filter(function (x) { return x != null && isFinite(x); });
    return v.length ? v.reduce(function (s, x) { return s + x; }, 0) / v.length : null;
  }
  function pctDiff(value, ref) {
    if (value == null || ref == null || ref === 0) return null;
    return Math.round(((value - ref) / ref) * 100);
  }
  function signed(n, unit) {
    if (n == null) return "";
    return (n > 0 ? "+" : n < 0 ? "−" : "") + fr(Math.abs(n), Math.abs(n) % 1 ? 1 : 0) + (unit || "");
  }

  function garminRows(snap) {
    var g = Array.isArray(snap && snap.garmin) ? snap.garmin.slice() : [];
    return g.filter(function (r) { return r && (r.date || r.metric_date); })
      .sort(function (a, b) { return String(b.date || b.metric_date) < String(a.date || a.metric_date) ? -1 : 1; });
  }
  function payloadOf(row) { return (row && row.payload && typeof row.payload === "object") ? row.payload : {}; }

  /* Tendances : payload.trends du jour le plus récent si présent,
     sinon moyennes calculées sur les jours présents dans CORE. */
  function trendsFor(rows, latest) {
    var t = payloadOf(latest).trends;
    if (t && typeof t === "object" && (t.hrv_ms || t.sleep_hours)) return { trends: t, source: "tendances Garmin 7 j / 28 j" };
    var out = {}, keys = ["sleep_hours", "sleep_score", "hrv_ms", "resting_hr_bpm", "steps"];
    keys.forEach(function (k) {
      var vals = rows.map(function (r) { return num(payloadOf(r)[k]); });
      out[k] = { avg_7d: avg(vals.slice(0, 7)), avg_28d: avg(vals.slice(0, 28)), avg_prev_28d: null };
    });
    return { trends: out, source: "moyennes des " + rows.length + " derniers jours présents dans CORE" };
  }

  /* ---------- Verdict de readiness (règles déterministes) ---------- */
  function computeReadiness(p, trends, checkin) {
    p = p || {}; trends = trends || {};
    var signals = [];
    function add(level, text) { signals.push({ level: level, text: text }); }

    var sleep = num(p.sleep_hours);
    if (sleep != null) {
      if (sleep < 6.5) add(2, "sommeil " + fmtSleepH(sleep) + ", sous le seuil de 6 h 30");
      else if (sleep < 7) add(1, "sommeil " + fmtSleepH(sleep) + ", un peu court");
    }
    var score = num(p.sleep_score);
    if (score != null && score < 60) add(1, "score de sommeil " + fr(score) + "/100, faible");

    var hrv = num(p.hrv_ms), hrv28 = trends.hrv_ms ? num(trends.hrv_ms.avg_28d) : null;
    if (hrv != null && hrv28 != null) {
      var d = pctDiff(hrv, hrv28);
      if (d <= -20) add(2, "variabilité cardiaque " + fr(hrv) + " ms, " + fr(Math.abs(d)) + " % sous la moyenne 28 j (" + fr(hrv28, 1) + " ms)");
      else if (d <= -10) add(1, "variabilité cardiaque " + fr(hrv) + " ms, " + fr(Math.abs(d)) + " % sous la moyenne 28 j (" + fr(hrv28, 1) + " ms)");
    }
    var rhr = num(p.resting_hr_bpm), rhr28 = trends.resting_hr_bpm ? num(trends.resting_hr_bpm.avg_28d) : null;
    if (rhr != null && rhr28 != null) {
      var dr = rhr - rhr28;
      if (dr >= 8) add(2, "FC au repos " + fr(rhr) + " bpm, " + signed(Math.round(dr)) + " bpm au-dessus de la moyenne 28 j (" + fr(rhr28, 1) + ")");
      else if (dr >= 5) add(1, "FC au repos " + fr(rhr) + " bpm, " + signed(Math.round(dr)) + " bpm au-dessus de la moyenne 28 j (" + fr(rhr28, 1) + ")");
    }
    var bb = num(p.body_battery_max);
    if (bb != null && bb < 35) add(1, "Body Battery max " + fr(bb) + "/100, recharge faible");
    var stress = num(p.stress_daily) != null ? num(p.stress_daily) : num(p.stress_avg);
    if (stress != null && stress > 60) add(1, "stress moyen " + fr(stress) + ", élevé");

    var painBlock = false;
    if (checkin) {
      var pain = num(checkin.pain), fatigue = num(checkin.fatigue), energy = num(checkin.energy), soreness = num(checkin.soreness);
      if (pain != null && pain >= 4) { add(2, "douleur déclarée " + fr(pain) + "/10 au check-in"); painBlock = true; }
      else if (pain != null && pain >= 1) add(1, "douleur déclarée " + fr(pain) + "/10 au check-in");
      if (fatigue != null && fatigue >= 8) add(2, "fatigue déclarée " + fr(fatigue) + "/10");
      else if (fatigue != null && fatigue >= 6) add(1, "fatigue déclarée " + fr(fatigue) + "/10");
      if (energy != null && energy <= 3) add(2, "énergie déclarée " + fr(energy) + "/10");
      else if (energy != null && energy <= 5) add(1, "énergie déclarée " + fr(energy) + "/10");
      if (soreness != null && soreness >= 7) add(1, "courbatures déclarées " + fr(soreness) + "/10");
    }

    var points = signals.reduce(function (s, x) { return s + x.level; }, 0);
    var verdict, state, conduite;
    var hasPhysio = num(p.sleep_hours) != null || num(p.hrv_ms) != null || num(p.resting_hr_bpm) != null || num(p.body_battery_max) != null;
    if (!hasPhysio && !checkin) {
      return {
        verdict: "Données insuffisantes — décider au ressenti", state: "orange",
        conduite: "Aucune donnée de récupération ni check-in : ne pas conclure, demander le ressenti (énergie, fatigue, douleur) et rester prudent.",
        points: points, signals: signals
      };
    }
    if (painBlock || points >= 4) {
      verdict = "Repos ou séance très légère recommandée"; state = "rouge";
      conduite = "Ne pas forcer : repos, mobilité douce ou marche. Si douleur croissante ou symptôme inhabituel, avis professionnel.";
    } else if (points >= 2) {
      verdict = "Séance allégée recommandée"; state = "orange";
      conduite = "Réduire les charges d'environ 10 % et le volume d'un tiers, garder la technique, aucun échec. Couper la course facile du jour si elle existe.";
    } else if (points === 1) {
      verdict = "Séance maintenue, avec vigilance"; state = "vert";
      conduite = "Séance prévue maintenue, en restant attentif au ressenti pendant l'échauffement ; alléger si les sensations confirment le signal.";
    } else {
      verdict = "Séance maintenue"; state = "vert";
      conduite = "Aucun signal de fatigue dans les données du jour : séance prévue maintenue.";
    }
    return { verdict: verdict, state: state, conduite: conduite, points: points, signals: signals };
  }

  /* ---------- Activités ---------- */
  function normalizeActivity(a) {
    var p = payloadOf(a);
    var dateRaw = a.activity_date || p.activity_date || p.start_time || p.start_time_local || p.date || "";
    var date = String(dateRaw).slice(0, 10);
    var dist = num(p.distance_km) != null ? num(p.distance_km) : (num(p.distance) != null ? (num(p.distance) > 500 ? num(p.distance) / 1000 : num(p.distance)) : null);
    var durMin = num(p.duration_min) != null ? num(p.duration_min)
      : num(p.duration_s) != null ? num(p.duration_s) / 60
      : num(p.duration_seconds) != null ? num(p.duration_seconds) / 60
      : num(p.duration_minutes) != null ? num(p.duration_minutes) : null;
    var type = String(p.activity_type || p.discipline || a.sport || p.type || "");
    var name = p.activity_name || p.name || p.title || type || "Activité";
    return {
      date: date, name: name, type: type,
      distance_km: dist, duration_min: durMin,
      elevation_m: num(p.elevation_gain_m),
      avg_hr: num(p.avg_hr_bpm) != null ? num(p.avg_hr_bpm) : num(p.average_hr_bpm),
      running: /run|course|trail|running|foot|jog/i.test(type + " " + name + " " + (p.discipline || ""))
    };
  }
  function loadSummary(acts, day, days) {
    var inWin = acts.filter(function (a) { var d = dayDiff(a.date, day); return d != null && d >= 0 && d < days; });
    var runs = inWin.filter(function (a) { return a.running && a.distance_km != null; });
    return {
      count: inWin.length,
      runCount: runs.length,
      runKm: runs.reduce(function (s, a) { return s + a.distance_km; }, 0),
      elev: inWin.reduce(function (s, a) { return s + (a.elevation_m || 0); }, 0),
      minutes: inWin.reduce(function (s, a) { return s + (a.duration_min || 0); }, 0)
    };
  }

  function workoutsForDay(snap, day) {
    var all = (Array.isArray(snap.workouts) ? snap.workouts : []).concat(Array.isArray(snap.all_workouts) ? snap.all_workouts : []);
    var seen = {}, out = [];
    all.forEach(function (w) {
      var date = String(w.training_date || w.date || "");
      if (date !== day) return;
      var p = payloadOf(w);
      var status = String(p.status || "").toLowerCase();
      if (["cancelled", "deleted", "superseded"].indexOf(status) > -1) return;
      var k = date + "|" + (w.sport || "") + "|" + (p.title || p.name || "");
      if (seen[k]) return; seen[k] = 1;
      out.push({ sport: w.sport || "", payload: p, status: status });
    });
    return out;
  }
  function workoutLine(w) {
    var p = w.payload;
    var bits = [(p.title || p.name || "Séance") + " (" + String(w.sport || "").toUpperCase() + ")"];
    var dur = p.duration_minutes != null ? p.duration_minutes : p.duration_min;
    if (dur != null) bits.push(dur + " min");
    bits.push("statut : " + (w.status === "validated" ? "validée" : w.status === "proposed" ? "proposée, à valider" : (w.status || "enregistrée")));
    if (p.phase) bits.push("phase : " + p.phase);
    if (p.rir_min != null) bits.push("RIR ≥ " + p.rir_min);
    if (p.rpe_max != null) bits.push("RPE ≤ " + p.rpe_max);
    var line = bits.join(" · ");
    if (Array.isArray(p.blocks) && p.blocks.length) {
      line += " — " + p.blocks.map(function (b) {
        return (b.name || "Bloc") + " : " + (Array.isArray(b.exercises) ? b.exercises.join(", ") : "");
      }).join(" ; ");
    } else if (Array.isArray(p.exercises) && p.exercises.length) {
      line += " — " + p.exercises.join(", ");
    } else if (typeof p.details === "string" && p.details.trim()) {
      line += " — " + p.details.trim();
    }
    if (typeof p.conditions === "string" && p.conditions.trim()) line += " Conditions : " + p.conditions.trim();
    return line;
  }

  /* ---------- Construction du contexte ---------- */
  function buildFromSnapshot(snap, opts) {
    opts = opts || {};
    var day = (snap && snap.day) || opts.day || todayKey();
    var missing = [];
    var rows = garminRows(snap);
    var latest = rows[0] || null;
    var p = payloadOf(latest);
    var latestDate = latest ? String(latest.date || latest.metric_date) : null;
    var tr = trendsFor(rows, latest || {});
    var trends = tr.trends;
    var checkin = (snap && snap.checkin && typeof snap.checkin === "object") ? snap.checkin : null;
    var readiness = computeReadiness(p, trends, checkin);

    var acts = (Array.isArray(snap && snap.activities) ? snap.activities : []).map(normalizeActivity)
      .filter(function (a) { return /^\d{4}-\d{2}-\d{2}$/.test(a.date); })
      .sort(function (a, b) { return b.date < a.date ? -1 : 1; });
    var load7 = loadSummary(acts, day, 7), load28 = loadSummary(acts, day, 28);
    var lastAct = acts[0] || null;

    var todays = workoutsForDay(snap || {}, day);
    var prep = (snap && snap.preparation) || {};
    var races = (Array.isArray(prep.races) ? prep.races.slice() : []).sort(function (a, b) { return String(a.date) < String(b.date) ? -1 : 1; });
    var nextRace = null;
    races.forEach(function (r) { if (!nextRace && dayDiff(day, r.date) != null && dayDiff(day, r.date) >= 0) nextRace = r; });
    var phase = null;
    (Array.isArray(prep.phases) ? prep.phases : []).forEach(function (ph) {
      if (!phase && ph.from && ph.to && day >= ph.from && day <= ph.to) phase = ph;
    });
    var goalsText = snap && snap.goals && typeof snap.goals.goals === "string" ? snap.goals.goals.trim() : null;

    if (!latest) missing.push("aucune donnée Garmin dans CORE");
    else if (latestDate && latestDate < day) missing.push("dernière donnée Garmin datée du " + frDate(latestDate) + " (pas encore celle du jour)");
    if (!checkin) missing.push("check-in du jour non renseigné");
    if (!acts.length) missing.push("aucune activité Garmin dans CORE");
    if (!todays.length) missing.push("aucune séance CORE enregistrée pour aujourd'hui");
    if (!goalsText) missing.push("objectifs validés absents du snapshot");

    /* ----- Version complète ----- */
    var L = [];
    L.push("Date du jour : " + frDate(day) + " (Europe/Paris).");
    L.push("Source des données : Supabase CORE — Garmin en accès direct" +
      (snap && snap.garmin_updated_at ? ", dernière synchronisation le " + frDateTime(snap.garmin_updated_at) : "") +
      (latest && latest.source ? " · source du jour : " + latest.source : "") + ".");
    if (latest) {
      var rec = [];
      if (num(p.sleep_hours) != null) rec.push("sommeil " + fmtSleepH(num(p.sleep_hours)) + (num(p.sleep_score) != null ? " (score " + fr(num(p.sleep_score)) + "/100)" : ""));
      if (num(p.hrv_ms) != null) rec.push("variabilité cardiaque " + fr(num(p.hrv_ms)) + " ms");
      if (num(p.resting_hr_bpm) != null) rec.push("FC au repos " + fr(num(p.resting_hr_bpm)) + " bpm");
      var bbMax = num(p.body_battery_max), bbCh = num(p.body_battery_charged);
      if (bbMax != null) rec.push("Body Battery max " + fr(bbMax) + "/100" + (bbCh != null ? " (rechargée " + fr(bbCh) + ")" : ""));
      else if (bbCh != null) rec.push("Body Battery rechargée " + fr(bbCh));
      var stress = num(p.stress_daily) != null ? num(p.stress_daily) : num(p.stress_avg);
      if (stress != null) rec.push("stress moyen " + fr(stress));
      if (num(p.steps) != null) rec.push("pas " + fr(num(p.steps)));
      L.push("Récupération (" + frDate(latestDate) + ") : " + rec.join(", ") + ".");
      var ecarts = [];
      function ecart(label, value, t, unit, dec) {
        if (value == null || !t) return;
        var a7 = num(t.avg_7d), a28 = num(t.avg_28d), prev = num(t.avg_prev_28d);
        var bits = [];
        if (a7 != null) bits.push("moy. 7 j " + fr(a7, 1) + unit + " (" + signed(pctDiff(value, a7), " %") + ")");
        if (a28 != null) bits.push("moy. 28 j " + fr(a28, 1) + unit + " (" + signed(pctDiff(value, a28), " %") + ")");
        if (prev != null && a28 != null) bits.push("28 j précédents " + fr(prev, 1) + unit);
        if (bits.length) ecarts.push(label + " " + fr(value, dec) + unit + " : " + bits.join(", "));
      }
      ecart("Sommeil", num(p.sleep_hours), trends.sleep_hours, " h", 1);
      ecart("Variabilité", num(p.hrv_ms), trends.hrv_ms, " ms", 0);
      ecart("FC au repos", num(p.resting_hr_bpm), trends.resting_hr_bpm, " bpm", 0);
      if (ecarts.length) L.push("Écarts aux moyennes (" + tr.source + ") : " + ecarts.join(" ; ") + ".");
    }
    L.push("Verdict de readiness calculé par CORE (règles déterministes) : " + readiness.verdict.toUpperCase() + " (état " + readiness.state + ").");
    if (readiness.signals.length) L.push("Signaux qui justifient ce verdict : " + readiness.signals.map(function (s) { return s.text; }).join(" ; ") + ".");
    L.push("Conduite associée : " + readiness.conduite);
    if (checkin) {
      L.push("Check-in du jour : énergie " + fr(num(checkin.energy)) + "/10, fatigue " + fr(num(checkin.fatigue)) + "/10, courbatures " + fr(num(checkin.soreness)) + "/10, douleur " + fr(num(checkin.pain)) + "/10" +
        (num(checkin.available_minutes) != null ? ", temps disponible " + fr(num(checkin.available_minutes)) + " min" : "") +
        (checkin.notes ? ". Note : " + String(checkin.notes).slice(0, 200) : "") + ".");
    }
    if (acts.length) {
      L.push("Charge récente — 7 derniers jours : " + load7.count + " activité(s), " + load7.runCount + " course(s), " + fr(load7.runKm, 1) + " km de course, D+ " + fr(load7.elev) + " m. 28 derniers jours : " + load28.count + " activité(s), " + load28.runCount + " course(s), " + fr(load28.runKm, 1) + " km de course, D+ " + fr(load28.elev) + " m.");
      if (lastAct) {
        var ago = dayDiff(lastAct.date, day);
        L.push("Dernière activité : " + lastAct.name + " le " + frDate(lastAct.date) + (ago != null ? " (il y a " + ago + " jour" + (ago > 1 ? "s" : "") + ")" : "") +
          (lastAct.distance_km != null ? ", " + fr(lastAct.distance_km, 2) + " km" : "") +
          (lastAct.duration_min != null ? ", " + fr(Math.round(lastAct.duration_min)) + " min" : "") +
          (lastAct.elevation_m != null ? ", D+ " + fr(lastAct.elevation_m) + " m" : "") +
          (lastAct.avg_hr != null ? ", FC moy. " + fr(lastAct.avg_hr) + " bpm" : "") + ".");
      }
    }
    if (todays.length) {
      todays.forEach(function (w) { L.push("Séance du jour dans CORE : " + workoutLine(w)); });
    } else {
      var idx = (new Date(day + "T12:00:00").getDay() + 6) % 7;
      L.push("Séance du jour dans CORE : aucune enregistrée. Modèle hebdomadaire habituel pour ce jour : " + WEEK[idx] + ".");
    }
    if (phase) L.push("Phase actuelle (" + frDate(phase.from) + " → " + frDate(phase.to) + ") : " + (phase.focus || "") + (phase.forge ? " FORGE : " + phase.forge : ""));
    if (nextRace) {
      var cd = dayDiff(day, nextRace.date);
      L.push("Prochaine course : " + nextRace.name + " le " + frDate(nextRace.date) + " (dans " + cd + " jours)" +
        (nextRace.target ? ", objectif : " + nextRace.target : "") +
        (nextRace.distance_km ? ", " + fr(nextRace.distance_km, 1) + " km" : "") +
        (nextRace.elevation_m ? ", D+ " + fr(nextRace.elevation_m) + " m" : "") + ".");
    }
    if (races.length > 1) {
      L.push("Calendrier 2027 : " + races.map(function (r) { return r.name + " (" + frDate(r.date) + (r.target ? ", " + r.target : "") + ")"; }).join(" ; ") + ".");
    }
    if (goalsText) L.push("Objectifs validés (source CORE, " + ((snap.goals && snap.goals.validated_date) || "date non précisée") + ") : " + goalsText);
    L.push("Règles du programme de Dylan : " + PROGRAM_RULES.join(" "));
    if (missing.length) L.push("Données manquantes (ne pas inventer) : " + missing.join(" ; ") + ".");
    L.push("Consigne au Coach : appuie-toi uniquement sur les chiffres ci-dessus, cite-les quand tu justifies un conseil, applique le verdict de readiness fourni, propose puis laisse Dylan valider, réponds en français.");

    /* ----- Version compacte (limite 1 400 caractères par message côté Edge Function) ----- */
    var C = [];
    C.push("CORE Coach — " + frDate(day) + ". Source : Garmin accès direct via Supabase" + (snap && snap.garmin_updated_at ? " (synchro " + frDateTime(snap.garmin_updated_at) + ")" : "") + ".");
    if (latest) {
      var cbits = [];
      if (num(p.sleep_hours) != null) cbits.push("sommeil " + fmtSleepH(num(p.sleep_hours)) + (num(p.sleep_score) != null ? " (score " + fr(num(p.sleep_score)) + ")" : ""));
      if (num(p.hrv_ms) != null) {
        var h28 = trends.hrv_ms ? num(trends.hrv_ms.avg_28d) : null;
        cbits.push("HRV " + fr(num(p.hrv_ms)) + " ms" + (h28 != null ? " (" + signed(pctDiff(num(p.hrv_ms), h28), " %") + " vs moy. 28 j " + fr(h28, 1) + ")" : ""));
      }
      if (num(p.resting_hr_bpm) != null) {
        var r28 = trends.resting_hr_bpm ? num(trends.resting_hr_bpm.avg_28d) : null;
        cbits.push("FC repos " + fr(num(p.resting_hr_bpm)) + " bpm" + (r28 != null ? " (moy. 28 j " + fr(r28, 1) + ")" : ""));
      }
      if (num(p.body_battery_max) != null) cbits.push("Body Battery max " + fr(num(p.body_battery_max)));
      var st = num(p.stress_daily) != null ? num(p.stress_daily) : num(p.stress_avg);
      if (st != null) cbits.push("stress " + fr(st));
      C.push("Récupération " + frDate(latestDate) + " : " + cbits.join(", ") + ".");
    }
    C.push("Verdict readiness CORE : " + readiness.verdict.toUpperCase() + " (" + readiness.state + ")" +
      (readiness.signals.length ? " — " + readiness.signals.map(function (s) { return s.text; }).join(" ; ") : " — aucun signal de fatigue") + ".");
    if (acts.length) C.push("Charge : 7 j = " + load7.count + " act., " + fr(load7.runKm, 1) + " km course, D+ " + fr(load7.elev) + " m ; 28 j = " + load28.count + " act., " + fr(load28.runKm, 1) + " km, D+ " + fr(load28.elev) + " m. Dernière activité : " + lastAct.name + " le " + frDate(lastAct.date) + (lastAct.distance_km != null ? " (" + fr(lastAct.distance_km, 1) + " km)" : "") + ".");
    if (todays.length) {
      C.push("Séance du jour CORE : " + todays.map(function (w) {
        var p = w.payload;
        var bits = [(p.title || p.name || "Séance") + " (" + String(w.sport || "").toUpperCase() + ")"];
        var dur = p.duration_minutes != null ? p.duration_minutes : p.duration_min;
        if (dur != null) bits.push(dur + " min");
        bits.push(w.status === "validated" ? "validée" : w.status === "proposed" ? "à valider" : (w.status || "enregistrée"));
        if (p.rir_min != null) bits.push("RIR ≥ " + p.rir_min);
        if (p.rpe_max != null) bits.push("RPE ≤ " + p.rpe_max);
        if (Array.isArray(p.blocks) && p.blocks.length) bits.push("blocs : " + p.blocks.map(function (b) { return b.name || "Bloc"; }).join(", "));
        return bits.join(" · ");
      }).join(" | "));
    }
    if (checkin) C.push("Check-in : énergie " + fr(num(checkin.energy)) + "/10, fatigue " + fr(num(checkin.fatigue)) + "/10, courbatures " + fr(num(checkin.soreness)) + "/10, douleur " + fr(num(checkin.pain)) + "/10.");
    else C.push("Check-in du jour : non renseigné.");
    if (nextRace) C.push("Prochaine course : " + nextRace.name + " dans " + dayDiff(day, nextRace.date) + " jours (" + frDate(nextRace.date) + (nextRace.target ? ", objectif " + nextRace.target : "") + ")." + (phase ? " Phase : " + String(phase.focus || "").slice(0, 80) : ""));
    C.push("Règles : récupération avant performance ; RIR ≥ 1 sur série principale → +2,5 kg la semaine suivante ; jambes lourdes mercredi protégées, qualité course mardi ; en cas de fatigue, couper la course facile avant le sommeil. Applique le verdict, cite les chiffres, n'invente rien, propose puis laisse valider.");
    var compact = C.join("\n");
    if (compact.length > 1350) compact = compact.slice(0, 1347).trimEnd() + "…";

    return { full: L.join("\n"), compact: compact, readiness: readiness, missing: missing, day: day };
  }

  function snapshotHasData(snap) {
    if (!snap || typeof snap !== "object") return false;
    return !!((Array.isArray(snap.garmin) && snap.garmin.length) ||
      (Array.isArray(snap.activities) && snap.activities.length) ||
      (Array.isArray(snap.workouts) && snap.workouts.length) ||
      (Array.isArray(snap.all_workouts) && snap.all_workouts.length));
  }

  var lastBuilt = null;
  function buildCoachContext() {
    var snap = (typeof window !== "undefined") ? window.__corePrivateData : null;
    if (!snapshotHasData(snap)) return null;
    lastBuilt = buildFromSnapshot(snap);
    return lastBuilt.compact;
  }

  /* ---------- État de synchronisation (carte Profil) ---------- */
  function renderSyncState() {
    if (typeof document === "undefined") return;
    var status = document.getElementById("direct-sync-status");
    var summary = document.getElementById("direct-sync-summary");
    if (!status && !summary) return;
    var snap = (typeof window !== "undefined") ? window.__corePrivateData : null;
    if (!snapshotHasData(snap)) {
      if (status) status.textContent = "Connecte-toi pour afficher l'état de synchronisation Garmin.";
      if (summary) summary.textContent = "La synchronisation est automatique : aucune clé ni aucun réglage ne sont requis.";
      return;
    }
    var rows = garminRows(snap);
    var latest = rows[0] || null;
    var latestDate = latest ? String(latest.date || latest.metric_date) : null;
    if (status) {
      status.textContent = "Garmin — accès direct, synchronisé automatiquement" +
        (snap.garmin_updated_at ? " · dernière synchronisation le " + frDateTime(snap.garmin_updated_at) : "") + ".";
    }
    if (summary) {
      summary.textContent = (latestDate ? "Dernière donnée Garmin : " + frDate(latestDate) + (latest && latest.source ? " · source : " + latest.source : "") + ". " : "") +
        rows.length + " jour(s) de récupération et " + (Array.isArray(snap.activities) ? snap.activities.length : 0) +
        " activité(s) dans CORE. Actualisation automatique chaque matin, aucun réglage requis.";
    }
  }

  var api = {
    buildCoachContext: buildCoachContext,
    buildFromSnapshot: buildFromSnapshot,
    computeReadiness: computeReadiness,
    renderSyncState: renderSyncState,
    snapshotHasData: snapshotHasData,
    get lastBuilt() { return lastBuilt; }
  };
  if (typeof window !== "undefined") window.CoreCoachContext = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
