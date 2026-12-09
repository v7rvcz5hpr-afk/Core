/* CORE — Import Garmin local (exports Garmin Connect).
   Parsing 100 % dans le navigateur : aucun envoi serveur.
   Seuls les chiffres présents dans les fichiers importés s'affichent. */
(function () {
  "use strict";
  var KEY = "core-garmin-import-v1";
  var GARMIN_EPOCH = 631065600; // 1989-12-31T00:00:00Z en secondes Unix

  function $(s, r) { return (r || document).querySelector(s); }
  function num(v) { var n = parseFloat(String(v).replace(",", ".")); return isFinite(n) ? n : null; }
  function frDate(iso) {
    var d = new Date(iso); if (isNaN(d)) return String(iso || "");
    return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
  }
  function fmtDur(sec) {
    if (sec == null || !isFinite(sec)) return null;
    sec = Math.round(sec);
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h > 0 ? h + " h " + String(m).padStart(2, "0") : m + " min " + String(s).padStart(2, "0") + " s";
  }
  function sportFr(t) {
    t = String(t || "").toLowerCase();
    if (/run|course|trail|treadmill/.test(t)) return "Course à pied";
    if (/cycl|bike|vélo|velo/.test(t)) return "Vélo";
    if (/swim|natation/.test(t)) return "Natation";
    if (/strength|muscu|weight/.test(t)) return "Musculation";
    if (/walk|marche|hik|randonn/.test(t)) return "Marche / randonnée";
    if (/row|aviron/.test(t)) return "Aviron";
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : "Activité";
  }

  /* ---------- Parsers ---------- */
  function tagText(xml, tag) {
    var m = xml.match(new RegExp("<" + tag + "(?:\\s[^>]*)?>([^<]*)</" + tag + ">", "i"));
    return m ? m[1].trim() : null;
  }
  function allTagText(xml, tag) {
    var out = [], re = new RegExp("<" + tag + "(?:\\s[^>]*)?>([^<]*)</" + tag + ">", "gi"), m;
    while ((m = re.exec(xml))) out.push(m[1].trim());
    return out;
  }

  function parseTCX(text) {
    var acts = [];
    var blocks = text.split(/<Activity[\s>]/i).slice(1);
    if (!blocks.length && /<TrainingCenterDatabase/i.test(text)) blocks = [text];
    blocks.forEach(function (b) {
      var sport = (b.match(/Sport="([^"]+)"/i) || [])[1] || "Activité";
      var start = tagText(b, "Id") || tagText(b, "Time");
      var dists = allTagText(b, "DistanceMeters").map(num).filter(function (v) { return v != null; });
      var times = allTagText(b, "TotalTimeSeconds").map(num).filter(function (v) { return v != null; });
      var hrBlock = b.match(/<AverageHeartRateBpm>[\s\S]*?<Value>(\d+)<\/Value>/i);
      var hrs = allTagText(b, "Value").map(num).filter(function (v) { return v != null && v > 30 && v < 230; });
      var dist = dists.length ? Math.max.apply(null, dists) : null;
      var dur = times.length ? times.reduce(function (a, c) { return a + c; }, 0) : null;
      var hr = hrBlock ? num(hrBlock[1]) : (hrs.length ? Math.round(hrs.reduce(function (a, c) { return a + c; }, 0) / hrs.length) : null);
      if (start) acts.push({ date: new Date(start).toISOString(), type: sportFr(sport), distance_km: dist != null ? dist / 1000 : null, duration_s: dur, avg_hr: hr, source: "TCX" });
    });
    return { activities: acts, health: [] };
  }

  function parseGPX(text) {
    var times = allTagText(text, "time");
    var name = tagText(text, "name") || "Activité GPX";
    var type = tagText(text, "type") || name;
    var pts = [], re = /<trkpt[^>]*lat="([\d.-]+)"[^>]*lon="([\d.-]+)"/gi, m;
    while ((m = re.exec(text))) pts.push([parseFloat(m[1]), parseFloat(m[2])]);
    var dist = null;
    if (pts.length > 1) {
      dist = 0;
      for (var i = 1; i < pts.length; i++) {
        var R = 6371000, p1 = pts[i - 1][0] * Math.PI / 180, p2 = pts[i][0] * Math.PI / 180;
        var dp = (pts[i][0] - pts[i - 1][0]) * Math.PI / 180, dl = (pts[i][1] - pts[i - 1][1]) * Math.PI / 180;
        var a = Math.sin(dp / 2) * Math.sin(dp / 2) + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) * Math.sin(dl / 2);
        dist += 2 * R * Math.asin(Math.sqrt(a));
      }
    }
    var dur = times.length > 1 ? (new Date(times[times.length - 1]) - new Date(times[0])) / 1000 : null;
    var hrs = allTagText(text, "gpxtpx:hr").concat(allTagText(text, "hr")).map(num).filter(function (v) { return v != null && v > 30 && v < 230; });
    var hr = hrs.length ? Math.round(hrs.reduce(function (a, c) { return a + c; }, 0) / hrs.length) : null;
    var acts = times.length ? [{ date: new Date(times[0]).toISOString(), type: sportFr(type), distance_km: dist != null ? dist / 1000 : null, duration_s: dur, avg_hr: hr, source: "GPX" }] : [];
    return { activities: acts, health: [] };
  }

  function splitCSVLine(line, sep) {
    var out = [], cur = "", q = false;
    for (var i = 0; i < line.length; i++) {
      var c = line[i];
      if (c === '"') { if (q && line[i + 1] === '"') { cur += '"'; i++; } else q = !q; }
      else if (c === sep && !q) { out.push(cur); cur = ""; }
      else cur += c;
    }
    out.push(cur); return out.map(function (s) { return s.trim(); });
  }
  function parseDurationStr(s) {
    if (!s) return null;
    var p = String(s).split(":").map(function (x) { return parseFloat(x); });
    if (p.some(isNaN)) return num(s);
    if (p.length === 3) return p[0] * 3600 + p[1] * 60 + p[2];
    if (p.length === 2) return p[0] * 60 + p[1];
    return p[0];
  }
  function parseCSV(text) {
    var lines = text.split(/\r?\n/).filter(function (l) { return l.trim(); });
    if (lines.length < 2) return { activities: [], health: [] };
    var sep = (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ";" : ",";
    var head = splitCSVLine(lines[0], sep).map(function (h) { return h.toLowerCase().replace(/^"|"$/g, ""); });
    function idx(names) { for (var i = 0; i < head.length; i++) for (var j = 0; j < names.length; j++) if (head[i].indexOf(names[j]) > -1) return i; return -1; }
    var iDate = idx(["date"]), iType = idx(["activity type", "type d'activité", "type", "sport"]),
        iDist = idx(["distance"]), iTime = idx(["time", "durée", "duree", "temps", "moving time", "elapsed"]),
        iHR = idx(["avg hr", "fc moy", "fréquence cardiaque moyenne", "average heart", "heart rate"]),
        iSleep = idx(["sleep", "sommeil"]), iRHR = idx(["resting", "repos"]), iHRV = idx(["hrv", "variabilité", "variabilite"]), iBB = idx(["body battery", "énergie", "energie"]);
    var acts = [], health = [];
    for (var r = 1; r < lines.length; r++) {
      var c = splitCSVLine(lines[r], sep);
      var dateRaw = iDate > -1 ? c[iDate] : null;
      var d = dateRaw ? new Date(dateRaw.replace(" ", "T")) : null;
      if (iSleep > -1 || iRHR > -1 || iHRV > -1 || iBB > -1) {
        if (d && !isNaN(d)) health.push({ date: d.toISOString().slice(0, 10), sleep_h: iSleep > -1 ? num(c[iSleep]) : null, resting_hr: iRHR > -1 ? num(c[iRHR]) : null, hrv_ms: iHRV > -1 ? num(c[iHRV]) : null, body_battery: iBB > -1 ? num(c[iBB]) : null });
        continue;
      }
      if (!d || isNaN(d)) continue;
      var distRaw = iDist > -1 ? num(c[iDist]) : null;
      var distKm = distRaw == null ? null : (distRaw > 1000 ? distRaw / 1000 : distRaw);
      acts.push({ date: d.toISOString(), type: sportFr(iType > -1 ? c[iType] : "Activité"), distance_km: distKm, duration_s: iTime > -1 ? parseDurationStr(c[iTime]) : null, avg_hr: iHR > -1 ? num(c[iHR]) : null, source: "CSV" });
    }
    return { activities: acts, health: health };
  }

  function healthFromObj(o, out) {
    if (!o || typeof o !== "object") return;
    var date = o.calendarDate || o.date || o.metric_date || o.day || null;
    var sleep = o.sleep_hours != null ? o.sleep_hours : (o.sleepSeconds != null ? o.sleepSeconds / 3600 : (o.sleepDurationSeconds != null ? o.sleepDurationSeconds / 3600 : null));
    var rhr = o.resting_hr_bpm != null ? o.resting_hr_bpm : (o.restingHeartRate != null ? o.restingHeartRate : null);
    var hrv = o.hrv_ms != null ? o.hrv_ms : (o.lastNightAvg != null ? o.lastNightAvg : (o.hrv != null ? o.hrv : null));
    var bb = o.body_battery_max != null ? o.body_battery_max : (o.bodyBattery != null ? (typeof o.bodyBattery === "object" ? (o.bodyBattery.highestValue != null ? o.bodyBattery.highestValue : null) : o.bodyBattery) : null);
    if (date && (sleep != null || rhr != null || hrv != null || bb != null)) {
      out.push({ date: String(date).slice(0, 10), sleep_h: sleep != null ? Math.round(sleep * 10) / 10 : null, resting_hr: rhr, hrv_ms: hrv, body_battery: bb });
    }
  }
  function parseJSON(text) {
    var data = JSON.parse(text);
    var acts = [], health = [];
    var arr = Array.isArray(data) ? data : (data.activities || data.summarizedActivities || data.items || [data]);
    (Array.isArray(arr) ? arr : []).forEach(function (o) {
      if (!o || typeof o !== "object") return;
      healthFromObj(o, health);
      var start = o.startTimeLocal || o.startTime || o.start_time || o.beginTimestamp || o.date || o.activity_date;
      if (start && (o.distance != null || o.distance_km != null || o.duration != null || o.duration_s != null)) {
        var dist = o.distance_km != null ? num(o.distance_km) : (o.distance != null ? (num(o.distance) > 200000 ? num(o.distance) / 100000 : num(o.distance) / 1000) : null);
        var dur = o.duration_s != null ? num(o.duration_s) : (o.duration != null ? num(o.duration) / 1000 : (o.movingDuration != null ? num(o.movingDuration) / 1000 : null));
        acts.push({ date: new Date(start).toISOString(), type: sportFr(o.activityType && o.activityType.typeKey ? o.activityType.typeKey : (o.activity_type || o.type || o.name || "Activité")), distance_km: dist, duration_s: dur, avg_hr: o.averageHR != null ? num(o.averageHR) : (o.avg_hr != null ? num(o.avg_hr) : null), source: "JSON" });
      }
    });
    if (data && !Array.isArray(data)) healthFromObj(data, health);
    return { activities: acts, health: health };
  }

  /* FIT minimal : messages session (18) — distance, durée, FC moyenne, sport, début */
  function parseFIT(buf) {
    var dv = new DataView(buf);
    if (buf.byteLength < 14) throw new Error("Fichier FIT trop court.");
    var headerSize = dv.getUint8(0);
    var dataSize = dv.getUint32(4, true);
    var pos = headerSize, end = Math.min(headerSize + dataSize, buf.byteLength - 2);
    var defs = {}, acts = [];
    var SPORTS = { 0: "Activité", 1: "Course à pied", 2: "Vélo", 5: "Natation", 10: "Musculation", 11: "Marche / randonnée" };
    var BASE_SIZE = { 0: 1, 1: 1, 2: 1, 3: 2, 4: 2, 5: 4, 6: 4, 7: 1, 8: 4, 9: 8, 10: 1, 11: 2, 12: 4, 13: 1, 14: 8, 15: 8, 16: 8 };
    function readVal(off, base, le) {
      switch (base) {
        case 0: case 2: case 10: case 13: return dv.getUint8(off);
        case 1: return dv.getInt8(off);
        case 3: return dv.getInt16(off, le);
        case 4: case 11: return dv.getUint16(off, le);
        case 5: return dv.getInt32(off, le);
        case 6: case 12: return dv.getUint32(off, le);
        case 8: return dv.getFloat32(off, le);
        case 9: return dv.getFloat64(off, le);
        default: return dv.getUint8(off);
      }
    }
    while (pos < end) {
      var h = dv.getUint8(pos++);
      var compressed = (h & 0x80) !== 0;
      var local = compressed ? (h >> 5) & 3 : h & 0x0f;
      var isDef = !compressed && (h & 0x40) !== 0;
      if (isDef) {
        var le = dv.getUint8(pos + 1) === 0;
        var gnum = dv.getUint16(pos + 2, le);
        var nf = dv.getUint8(pos + 4);
        var fields = [], p = pos + 5;
        for (var i = 0; i < nf; i++) { fields.push({ n: dv.getUint8(p), s: dv.getUint8(p + 1), b: dv.getUint8(p + 2) & 0x1f }); p += 3; }
        var devSize = 0;
        if (h & 0x20) { var nd = dv.getUint8(p); p++; for (var j = 0; j < nd; j++) { devSize += dv.getUint8(p + 1); p += 3; } }
        defs[local] = { g: gnum, le: le, f: fields, dev: devSize };
        pos = p;
      } else {
        var def = defs[local]; if (!def) break;
        var vals = {}, off = pos;
        def.f.forEach(function (f) {
          if (def.g === 18 && [2, 5, 7, 8, 9, 16].indexOf(f.n) > -1) vals[f.n] = readVal(off, f.b, def.le);
          off += f.s;
        });
        off += def.dev || 0;
        if (def.g === 18 && vals[2]) {
          acts.push({
            date: new Date((vals[2] + GARMIN_EPOCH) * 1000).toISOString(),
            type: SPORTS[vals[5]] || "Activité",
            distance_km: vals[9] != null && vals[9] !== 4294967295 ? vals[9] / 100000 : null,
            duration_s: vals[8] != null ? vals[8] / 1000 : (vals[7] != null ? vals[7] / 1000 : null),
            avg_hr: vals[16] != null && vals[16] !== 255 ? vals[16] : null,
            source: "FIT"
          });
        }
        pos = off;
      }
    }
    if (!acts.length) throw new Error("Aucune session lisible dans ce fichier FIT. Essaie l'export TCX ou CSV depuis Garmin Connect.");
    return { activities: acts, health: [] };
  }

  function parseFile(file) {
    var name = (file.name || "").toLowerCase();
    if (/\.fit$/.test(name)) return file.arrayBuffer().then(parseFIT);
    return file.text().then(function (text) {
      if (/\.tcx$/.test(name) || /TrainingCenterDatabase/i.test(text)) return parseTCX(text);
      if (/\.gpx$/.test(name) || /<gpx/i.test(text)) return parseGPX(text);
      if (/\.json$/.test(name) || /^\s*[\[{]/.test(text)) return parseJSON(text);
      return parseCSV(text);
    });
  }

  /* ---------- Stockage ---------- */
  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || { activities: [], health: [], importedAt: null, files: [] }; }
    catch (e) { return { activities: [], health: [], importedAt: null, files: [] }; }
  }
  function save(d) { localStorage.setItem(KEY, JSON.stringify(d)); }
  function merge(store, parsed, fileName) {
    var seen = {};
    store.activities.forEach(function (a) { seen[a.date + "|" + a.type + "|" + Math.round((a.distance_km || 0) * 100)] = 1; });
    var added = 0;
    parsed.activities.forEach(function (a) {
      var k = a.date + "|" + a.type + "|" + Math.round((a.distance_km || 0) * 100);
      if (!seen[k]) { store.activities.push(a); seen[k] = 1; added++; }
    });
    var hseen = {};
    store.health.forEach(function (h) { hseen[h.date] = h; });
    parsed.health.forEach(function (h) { hseen[h.date] = h; });
    store.health = Object.keys(hseen).map(function (k) { return hseen[k]; });
    store.activities.sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
    store.health.sort(function (a, b) { return b.date < a.date ? -1 : 1; });
    store.importedAt = new Date().toISOString();
    if (store.files.indexOf(fileName) < 0) store.files.push(fileName);
    return added;
  }

  /* ---------- Affichage ---------- */
  function render(store) {
    var acts = store.activities, health = store.health;
    var has = acts.length || health.length;
    var src = has ? "Importé le " + frDate(store.importedAt) + " · fichiers Garmin de Dylan, lus sur cet appareil" : "";

    /* Profil : résumé */
    var status = $("#garmin-import-status"), summary = $("#garmin-import-summary"), clearBtn = $("#garmin-import-clear");
    if (summary) {
      summary.textContent = has
        ? acts.length + " activité" + (acts.length > 1 ? "s" : "") + " et " + health.length + " jour" + (health.length > 1 ? "s" : "") + " de santé importés. " + src + "."
        : "Aucune donnée importée pour l'instant. Tes chiffres n'apparaîtront qu'à partir de tes fichiers Garmin.";
    }
    if (clearBtn) clearBtn.hidden = !has;
    if (status && has) status.textContent = "Données Garmin importées : visibles dans Aujourd'hui et Progression.";

    /* Aujourd'hui : récupération (seulement si les métriques sont encore vides) */
    var metrics = $("#today-metrics");
    if (metrics && health.length && metrics.textContent.indexOf("—") > -1) {
      var h = health[0];
      var rows = [["Sommeil", h.sleep_h, " h", 1], ["Variabilité cardiaque", h.hrv_ms, " ms", 0], ["FC au repos", h.resting_hr, " bpm", 0], ["Énergie Garmin", h.body_battery, "/100", 0]];
      metrics.replaceChildren();
      rows.forEach(function (r) {
        var d = document.createElement("div"), b = document.createElement("strong"), s = document.createElement("span");
        d.className = "today-metric";
        b.textContent = r[1] == null ? "—" : (typeof r[1] === "number" ? r[1].toFixed(r[3]) : r[1]) + r[2];
        s.textContent = r[0]; d.append(b, s); metrics.append(d);
      });
      var dateEl = $("#today-data-date"); if (dateEl) dateEl.textContent = "Données du " + frDate(h.date) + " · import local";
      var note = $("#today-data-note"); if (note) note.textContent = "Valeurs lues dans ton export Garmin. Les jours absents restent vides, sans estimation.";
    }
    /* Aujourd'hui : dernière activité */
    var actBox = $("#today-activity-content");
    if (actBox && acts.length && /Connecte Garmin|Aucune activité/.test(actBox.textContent)) {
      var a = acts[0];
      actBox.replaceChildren();
      var box = document.createElement("div"), b = document.createElement("strong"), s = document.createElement("span");
      box.className = "today-data-item";
      b.textContent = a.type;
      s.textContent = frDate(a.date) + " · " + (a.distance_km != null ? a.distance_km.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " km" : "distance non renseignée") + (a.duration_s ? " · " + fmtDur(a.duration_s) : "") + (a.avg_hr ? " · FC moy. " + a.avg_hr + " bpm" : "");
      box.append(b, s); actBox.append(box);
    }

    /* Progression : volume 4 semaines + activités récentes */
    var vol = $("#progression-volume");
    if (vol && acts.length) {
      var weeks = [0, 0, 0, 0], now = new Date();
      acts.forEach(function (a) {
        if (!/Course/.test(a.type) || a.distance_km == null) return;
        var diff = Math.floor((now - new Date(a.date)) / (7 * 864e5));
        if (diff >= 0 && diff < 4) weeks[3 - diff] += a.distance_km;
      });
      var max = Math.max.apply(null, weeks.concat([1]));
      vol.replaceChildren();
      weeks.forEach(function (w, i) {
        var row = document.createElement("div"); row.className = "garmin-week";
        var lab = document.createElement("span"); lab.textContent = i === 3 ? "Cette semaine" : "Il y a " + (3 - i) + " sem.";
        var bar = document.createElement("div"); bar.className = "garmin-bar";
        var fill = document.createElement("i"); fill.style.width = Math.round(w / max * 100) + "%"; bar.append(fill);
        var val = document.createElement("strong"); val.textContent = w.toLocaleString("fr-FR", { maximumFractionDigits: 1 }) + " km";
        row.append(lab, bar, val); vol.append(row);
      });
      var p = document.createElement("p"); p.className = "note";
      p.textContent = "Volume de course calculé depuis tes activités importées. " + src + ".";
      vol.append(p);
    }
    var list = $("#garmin-import-activities");
    if (list) {
      list.replaceChildren();
      if (!acts.length) {
        var e = document.createElement("p"); e.className = "note"; e.textContent = "Importe un export Garmin pour voir tes activités ici."; list.append(e);
      } else {
        acts.slice(0, 10).forEach(function (a) {
          var row = document.createElement("div"); row.className = "garmin-act";
          var left = document.createElement("div");
          var t = document.createElement("strong"); t.textContent = a.type;
          var sub = document.createElement("span");
          sub.textContent = frDate(a.date) + (a.avg_hr ? " · FC moy. " + a.avg_hr + " bpm" : "") + " · " + a.source;
          left.append(t, sub);
          var right = document.createElement("div"); right.className = "garmin-act-nums";
          right.textContent = (a.distance_km != null ? a.distance_km.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " km" : "—") + (a.duration_s ? " · " + fmtDur(a.duration_s) : "");
          row.append(left, right); list.append(row);
        });
      }
    }
    var empty = $("#progression-empty-state");
    if (empty && has) empty.hidden = true;
    var todayEmpty = $("#today-empty-state");
    if (todayEmpty && has) todayEmpty.hidden = true;
  }

  /* ---------- Câblage ---------- */
  function init() {
    var input = $("#garmin-import-input");
    if (!input) return;
    var status = $("#garmin-import-status");
    input.addEventListener("change", function () {
      var files = Array.prototype.slice.call(input.files || []);
      if (!files.length) return;
      if (status) status.textContent = "Lecture de " + files.length + " fichier" + (files.length > 1 ? "s" : "") + "…";
      var store = load(), totalAdded = 0, errors = [];
      var chain = Promise.resolve();
      files.forEach(function (f) {
        chain = chain.then(function () {
          return parseFile(f).then(function (parsed) {
            if (!parsed.activities.length && !parsed.health.length) throw new Error("aucune donnée reconnue");
            totalAdded += merge(store, parsed, f.name);
          }).catch(function (err) { errors.push(f.name + " : " + (err && err.message ? err.message : "fichier illisible")); });
        });
      });
      chain.then(function () {
        save(store); render(store);
        if (status) {
          status.textContent = errors.length
            ? (totalAdded || store.activities.length ? "Import partiel. " : "") + "Problème : " + errors.join(" · ")
            : "Import terminé : " + totalAdded + " nouvelle" + (totalAdded > 1 ? "s" : "") + " activité" + (totalAdded > 1 ? "s" : "") + ". Tout reste sur cet appareil.";
        }
        input.value = "";
      });
    });
    var clearBtn = $("#garmin-import-clear");
    if (clearBtn) clearBtn.addEventListener("click", function () {
      localStorage.removeItem(KEY);
      render(load());
      var m = $("#today-metrics");
      if (m) m.querySelectorAll("strong").forEach(function (b) { b.textContent = "—"; });
      if (status) status.textContent = "Données importées effacées de cet appareil.";
    });
    render(load());
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { parseTCX: parseTCX, parseGPX: parseGPX, parseCSV: parseCSV, parseJSON: parseJSON, parseFIT: parseFIT, merge: merge };
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else init();
})();
