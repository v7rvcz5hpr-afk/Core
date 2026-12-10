/* CORE — Repli Garmin local (ancien canal freddy, MCP Streamable HTTP).
   Le canal principal est désormais Supabase en accès Garmin direct
   (voir coach-context.js) : ce module ne sert plus que de repli
   silencieux si le snapshot Supabase est vide, à partir des données
   déjà présentes sur cet appareil. Aucune synchronisation automatique
   freddy n'est lancée, et aucune clé n'est demandée à l'écran.
   Aucun chiffre n'est inventé : seules les valeurs déjà stockées
   s'affichent, avec source et date de synchronisation. */
(function () {
  "use strict";

  var CFG_KEY = "core-freddy-sync-v1";
  var DATA_KEY = "core-freddy-data-v1";
  var IMPORT_KEY = "core-garmin-import-v1";
  var SIX_HOURS = 6 * 3600 * 1000;

  var HEALTH_METRICS = [
    "sleep_durationInSeconds", "sleep_overallSleepScore", "hrv_lastNightAvg",
    "daily_restingHeartRateInBeatsPerMinute", "dailyBodyBattery_chargedValue",
    "dailyBodyBattery_drainedValue", "daily_averageStressLevel", "daily_steps"
  ];
  var ACTIVITY_METRICS = [
    "activity_activityName", "activity_activityType", "activity_distance",
    "activity_duration", "activity_averageHR", "activity_elapsedDuration",
    "activity_startTimeLocal", "activity_startTimeGMT"
  ];

  function $(s, r) { return (r || document).querySelector(s); }
  function num(v) { var n = parseFloat(String(v).replace(",", ".")); return isFinite(n) ? n : null; }
  function frDate(iso) {
    var d = new Date(iso); if (isNaN(d)) return String(iso || "");
    return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
  }
  function frDateTime(iso) {
    var d = new Date(iso); if (isNaN(d)) return String(iso || "");
    return d.toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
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

  /* ---------- Stockage local ---------- */
  function loadJSON(key, fallback) {
    try { var raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; }
    catch (e) { return fallback; }
  }
  function saveJSON(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }
  function loadCfg() { return loadJSON(CFG_KEY, null); }
  function loadData() { return loadJSON(DATA_KEY, { health: [], activities: [], syncedAt: null }); }
  function loadImport() { return loadJSON(IMPORT_KEY, { activities: [], health: [], importedAt: null }); }

  /* ---------- Client MCP (JSON-RPC, transport Streamable HTTP) ---------- */
  function parseMcpPayload(text, contentType) {
    var messages = [];
    if (contentType && contentType.indexOf("text/event-stream") > -1 || /^data:/m.test(text)) {
      text.split(/\r?\n/).forEach(function (line) {
        if (line.indexOf("data:") === 0) {
          var payload = line.slice(5).trim();
          if (payload && payload !== "[DONE]") { try { messages.push(JSON.parse(payload)); } catch (e) {} }
        }
      });
    } else if (text.trim()) {
      try { messages.push(JSON.parse(text)); } catch (e) {}
    }
    return messages;
  }

  function mcpCall(url, key, sessionId, body) {
    var headers = {
      "Content-Type": "application/json",
      "Accept": "application/json, text/event-stream",
      "Authorization": "Bearer " + key
    };
    if (sessionId) headers["Mcp-Session-Id"] = sessionId;
    return fetch(url, { method: "POST", headers: headers, body: JSON.stringify(body) }).then(function (res) {
      var sid = res.headers.get("mcp-session-id") || res.headers.get("Mcp-Session-Id") || sessionId;
      return res.text().then(function (text) {
        var messages = parseMcpPayload(text, res.headers.get("content-type") || "");
        var reply = null;
        messages.forEach(function (m) { if (m && m.id != null && String(m.id) === String(body.id)) reply = m; });
        if (!reply && messages.length) reply = messages[messages.length - 1];
        if (!res.ok && !reply) throw new Error("freddy a répondu " + res.status + ". Vérifie ton adresse directe et ta clé MCP.");
        if (reply && reply.error) throw new Error("freddy : " + (reply.error.message || "erreur MCP"));
        return { reply: reply, sessionId: sid, status: res.status };
      });
    });
  }

  function queryMetrics(url, key, sessionId, metrics, days) {
    return mcpCall(url, key, sessionId, {
      jsonrpc: "2.0", id: 2, method: "tools/call",
      params: { name: "query_metrics", arguments: { metrics: metrics, days: days } }
    }).then(function (out) {
      var result = out.reply && out.reply.result;
      if (!result) throw new Error("Réponse freddy illisible.");
      if (result.isError) {
        var t = result.content && result.content[0] && result.content[0].text;
        throw new Error("freddy : " + (t || "outil en erreur"));
      }
      return { result: result, sessionId: out.sessionId };
    });
  }

  /* ---------- Normalisation des réponses freddy ---------- */
  function extractText(result) {
    if (!result) return "";
    if (Array.isArray(result.content)) {
      return result.content.map(function (c) { return c && c.text ? c.text : ""; }).join("\n");
    }
    return "";
  }

  /* Format texte freddy : blocs "2026-12-09:" puis lignes "  metrique: valeur (Garmin)".
     Plusieurs lignes d'une même métrique le même jour = plusieurs activités. */
  function parseMetricText(text) {
    var byDate = {}, current = null;
    String(text || "").split(/\r?\n/).forEach(function (line) {
      var dm = line.match(/^(\d{4}-\d{2}-\d{2}):\s*$/);
      if (dm) { current = dm[1]; byDate[current] = byDate[current] || {}; return; }
      if (!current) return;
      var mm = line.match(/^\s+([A-Za-z0-9_]+):\s+(.+?)\s*$/);
      if (!mm) return;
      var value = mm[2].replace(/\s*\((Garmin|[^)]*)\)\s*$/, "").trim();
      byDate[current][mm[1]] = byDate[current][mm[1]] || [];
      byDate[current][mm[1]].push(value);
    });
    return byDate;
  }

  function firstNum(arr) { return arr && arr.length ? num(arr[0]) : null; }

  function normalizeHealth(byDate) {
    return Object.keys(byDate).map(function (date) {
      var d = byDate[date];
      var sleepSec = firstNum(d.sleep_durationInSeconds);
      return {
        date: date,
        sleep_h: sleepSec != null ? Math.round(sleepSec / 360) / 10 : null,
        sleep_score: firstNum(d.sleep_overallSleepScore),
        hrv_ms: firstNum(d.hrv_lastNightAvg),
        resting_hr: firstNum(d.daily_restingHeartRateInBeatsPerMinute),
        body_battery: firstNum(d.dailyBodyBattery_chargedValue),
        body_battery_drained: firstNum(d.dailyBodyBattery_drainedValue),
        stress: firstNum(d.daily_averageStressLevel),
        steps: firstNum(d.daily_steps)
      };
    }).filter(function (h) {
      return h.sleep_h != null || h.hrv_ms != null || h.resting_hr != null || h.body_battery != null;
    }).sort(function (a, b) { return b.date < a.date ? -1 : 1; });
  }

  function normalizeActivities(byDate) {
    var acts = [];
    Object.keys(byDate).forEach(function (date) {
      var d = byDate[date];
      var names = d.activity_activityName || d.activity_activityType || [];
      var types = d.activity_activityType || [];
      var dists = d.activity_distance || [];
      var durs = d.activity_duration || d.activity_elapsedDuration || [];
      var hrs = d.activity_averageHR || [];
      var starts = d.activity_startTimeLocal || d.activity_startTimeGMT || [];
      var count = Math.max(names.length, types.length, dists.length, durs.length);
      for (var i = 0; i < count; i++) {
        var distRaw = num(dists[i]);
        var distKm = distRaw == null ? null : (distRaw > 500 ? distRaw / 1000 : distRaw);
        var when = starts[i] ? new Date(String(starts[i]).replace(" ", "T")) : new Date(date + "T12:00:00");
        if (isNaN(when)) when = new Date(date + "T12:00:00");
        acts.push({
          date: when.toISOString(),
          type: sportFr(types[i] || names[i] || "Activité"),
          name: names[i] || null,
          distance_km: distKm,
          duration_s: num(durs[i]),
          avg_hr: num(hrs[i]),
          source: "Garmin via freddy"
        });
      }
    });
    return acts.sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
  }

  function dedupeActivities(list) {
    var seen = {}, out = [];
    list.forEach(function (a) {
      var k = a.date + "|" + a.type + "|" + Math.round((a.distance_km || 0) * 100);
      if (!seen[k]) { seen[k] = 1; out.push(a); }
    });
    return out.sort(function (a, b) { return new Date(b.date) - new Date(a.date); });
  }

  /* ---------- Synchronisation ---------- */
  function syncNow(manual) {
    var cfg = loadCfg();
    var status = $("#freddy-sync-status");
    if (!cfg || !cfg.url || !cfg.key) {
      if (status) status.textContent = "Renseigne ton adresse directe freddy et ta clé MCP, puis synchronise.";
      return Promise.resolve(false);
    }
    if (status) status.textContent = "Synchronisation freddy en cours…";
    var sessionId = null;
    return mcpCall(cfg.url, cfg.key, null, {
      jsonrpc: "2.0", id: 1, method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "CORE", version: "3.0" }
      }
    }).then(function (init) {
      sessionId = init.sessionId;
      return mcpCall(cfg.url, cfg.key, sessionId, { jsonrpc: "2.0", method: "notifications/initialized" }).catch(function () { return null; });
    }).then(function () {
      return queryMetrics(cfg.url, cfg.key, sessionId, HEALTH_METRICS, 14);
    }).then(function (healthOut) {
      sessionId = healthOut.sessionId;
      var health = normalizeHealth(parseMetricText(extractText(healthOut.result)));
      return queryMetrics(cfg.url, cfg.key, sessionId, ACTIVITY_METRICS, 30).then(function (actOut) {
        var activities = normalizeActivities(parseMetricText(extractText(actOut.result)));
        var data = { health: health, activities: activities, syncedAt: new Date().toISOString() };
        saveJSON(DATA_KEY, data);
        cfg.lastSync = data.syncedAt; saveJSON(CFG_KEY, cfg);
        renderAll();
        if (status) {
          status.textContent = "Synchronisé le " + frDateTime(data.syncedAt) + " : " +
            health.length + " jour" + (health.length > 1 ? "s" : "") + " de récupération, " +
            activities.length + " activité" + (activities.length > 1 ? "s" : "") + ".";
        }
        return true;
      });
    }).catch(function (err) {
      var msg = err && err.message ? err.message : "échec inconnu";
      if (/Failed to fetch|NetworkError|Load failed/i.test(msg)) {
        msg = "Connexion bloquée par le navigateur (réseau ou CORS). Tes données déjà synchronisées restent affichées, et l'import manuel Garmin reste disponible ci-dessus.";
      }
      if (status) status.textContent = "Synchronisation impossible : " + msg;
      return false;
    });
  }

  /* ---------- Affichage (priorité : Supabase > freddy > import manuel) ---------- */
  function metricsArePlaceholder() {
    var m = $("#today-metrics");
    return !m || m.textContent.indexOf("—") > -1;
  }
  function metricsFromImport() {
    var note = $("#today-data-note");
    return !!(note && /export Garmin|import local/i.test(note.textContent));
  }

  function renderHealth(data) {
    if (!data.health.length) return;
    if (!metricsArePlaceholder() && !metricsFromImport()) return; /* Supabase connecté : il garde la main */
    var metrics = $("#today-metrics");
    if (!metrics) return;
    var h = data.health[0];
    var rows = [
      ["Sommeil", h.sleep_h, " h", 1],
      ["Variabilité cardiaque", h.hrv_ms, " ms", 0],
      ["FC au repos", h.resting_hr, " bpm", 0],
      ["Énergie Garmin", h.body_battery, "/100", 0]
    ];
    metrics.replaceChildren();
    rows.forEach(function (r) {
      var d = document.createElement("div"), b = document.createElement("strong"), s = document.createElement("span");
      d.className = "today-metric v3-metric";
      b.textContent = r[1] == null ? "—" : (typeof r[1] === "number" ? r[1].toLocaleString("fr-FR", { minimumFractionDigits: r[3], maximumFractionDigits: r[3] }) : r[1]) + r[2];
      s.textContent = r[0];
      d.append(b, s); metrics.append(d);
    });
    var dateEl = $("#today-data-date");
    if (dateEl) dateEl.textContent = "Données du " + frDate(h.date) + " · Garmin via freddy";
    var note = $("#today-data-note");
    if (note) {
      note.textContent = "Synchronisé le " + frDateTime(data.syncedAt) + " via freddy." +
        (h.sleep_score != null ? " Score de sommeil : " + h.sleep_score + "/100." : "") +
        (h.stress != null ? " Stress moyen : " + h.stress + "." : "") +
        " Les jours absents restent vides, sans estimation.";
    }
    var todayEmpty = $("#today-empty-state");
    if (todayEmpty) todayEmpty.hidden = true;
  }

  function combinedActivities() {
    var freddy = loadData();
    var imported = loadImport();
    return dedupeActivities((freddy.activities || []).concat(imported.activities || []));
  }

  function renderActivities() {
    var acts = combinedActivities();
    if (!acts.length) return;
    var actBox = $("#today-activity-content");
    if (actBox && /Connecte Garmin|Aucune activité|import/i.test(actBox.textContent)) {
      var a = acts[0];
      actBox.replaceChildren();
      var box = document.createElement("div"), b = document.createElement("strong"), s = document.createElement("span");
      box.className = "today-data-item";
      b.textContent = a.name || a.type;
      s.textContent = frDate(a.date) + " · " +
        (a.distance_km != null ? a.distance_km.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " km" : "distance non renseignée") +
        (a.duration_s ? " · " + fmtDur(a.duration_s) : "") +
        (a.avg_hr ? " · FC moy. " + a.avg_hr + " bpm" : "") + " · " + a.source;
      box.append(b, s); actBox.append(box);
    }
    var list = $("#garmin-import-activities");
    if (list) {
      list.replaceChildren();
      acts.slice(0, 10).forEach(function (a) {
        var row = document.createElement("div"); row.className = "garmin-act";
        var left = document.createElement("div");
        var t = document.createElement("strong"); t.textContent = a.name || a.type;
        var sub = document.createElement("span");
        sub.textContent = frDate(a.date) + (a.avg_hr ? " · FC moy. " + a.avg_hr + " bpm" : "") + " · " + a.source;
        left.append(t, sub);
        var right = document.createElement("div"); right.className = "garmin-act-nums";
        right.textContent = (a.distance_km != null ? a.distance_km.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " km" : "—") + (a.duration_s ? " · " + fmtDur(a.duration_s) : "");
        row.append(left, right); list.append(row);
      });
    }
    var vol = $("#progression-volume");
    if (vol) {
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
      p.textContent = "Volume de course calculé depuis tes activités Garmin (synchro freddy et imports locaux).";
      vol.append(p);
    }
    var empty = $("#progression-empty-state");
    if (empty) empty.hidden = true;
  }

  function renderSyncCard() {
    var cfg = loadCfg(), data = loadData();
    var urlInput = $("#freddy-sync-url"), keyInput = $("#freddy-sync-key");
    var summary = $("#freddy-sync-summary"), disconnect = $("#freddy-sync-disconnect");
    if (urlInput && cfg && cfg.url && !urlInput.value) urlInput.value = cfg.url;
    if (summary) {
      summary.textContent = cfg && cfg.url
        ? (data.syncedAt
          ? "Dernière synchronisation : " + frDateTime(data.syncedAt) + " · " + data.health.length + " jours de récupération, " + data.activities.length + " activités. Synchro automatique toutes les 6 heures à l'ouverture."
          : "Adresse enregistrée. Lance une première synchronisation.")
        : "Colle ton adresse directe freddy et ta clé MCP (freddy → Connections → Connect your AI → Direct URL). Ils restent sur cet appareil, jamais envoyés ailleurs.";
    }
    if (disconnect) disconnect.hidden = !(cfg && cfg.url);
  }

  function renderAll() {
    var data = loadData();
    renderHealth(data);
    renderActivities();
    renderSyncCard();
  }

  /* ---------- Contexte factuel pour le Coach IA ---------- */
  var WEEK = [
    "Séance A — Pecs, épaules, triceps (1 h 30)",
    "Course — séance qualité",
    "Séance B — Jambes + dos lourd (1 h 30)",
    "Repos",
    "Séance C — Dos volume + bras (1 h 30)",
    "Repos",
    "Sortie longue"
  ];

  function buildCoachContext() {
    var lines = [];
    var now = new Date();
    var idx = (now.getDay() + 6) % 7;
    lines.push("Séance prévue aujourd'hui : " + WEEK[idx] + ".");
    var target = new Date(2027, 2, 20);
    var start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var days = Math.round((target - start) / 86400000);
    if (days >= 0) lines.push("EcoTrail Paris 80 km dans " + days + " jours (20 mars 2027, avec Marine).");

    var freddy = loadData(), imported = loadImport();
    var health = freddy.health.length ? freddy.health : (imported.health || []);
    var source = freddy.health.length ? "Garmin via freddy, synchronisé le " + frDateTime(freddy.syncedAt) : "import local Garmin";
    if (health.length) {
      var h = health[0];
      var parts = [];
      if (h.sleep_h != null) parts.push("sommeil " + String(h.sleep_h).replace(".", ",") + " h" + (h.sleep_score != null ? " (score " + h.sleep_score + "/100)" : ""));
      if (h.hrv_ms != null) parts.push("variabilité cardiaque " + h.hrv_ms + " ms");
      if (h.resting_hr != null) parts.push("FC au repos " + h.resting_hr + " bpm");
      if (h.body_battery != null) parts.push("énergie Garmin " + h.body_battery + "/100");
      if (h.stress != null) parts.push("stress moyen " + h.stress);
      if (parts.length) lines.push("Récupération du " + frDate(h.date) + " (" + source + ") : " + parts.join(", ") + ".");
      if (health.length > 1) {
        var hrvs = health.map(function (x) { return x.hrv_ms; }).filter(function (v) { return v != null; });
        if (hrvs.length > 1) {
          var avg = Math.round(hrvs.reduce(function (a, c) { return a + c; }, 0) / hrvs.length);
          lines.push("Variabilité moyenne sur " + hrvs.length + " jours : " + avg + " ms.");
        }
      }
    }
    var acts = combinedActivities();
    if (acts.length) {
      var a = acts[0];
      lines.push("Dernière activité (" + a.source + ") : " + (a.name || a.type) + " le " + frDate(a.date) +
        (a.distance_km != null ? ", " + a.distance_km.toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " km" : "") +
        (a.duration_s ? ", " + fmtDur(a.duration_s) : "") +
        (a.avg_hr ? ", FC moy. " + a.avg_hr + " bpm" : "") + ".");
    }
    if (!health.length && !acts.length) {
      lines.push("Aucune donnée de récupération synchronisée pour l'instant : ne pas inventer de chiffres, demander le ressenti si besoin.");
    }
    return lines.join("\n");
  }

  /* ---------- Bandeau hors ligne ---------- */
  function renderOfflineBanner() {
    var banner = $("#v3-offline-banner");
    if (!banner) return;
    banner.hidden = navigator.onLine;
  }

  /* ---------- Câblage ---------- */
  function init() {
    var saveBtn = $("#freddy-sync-save");
    if (saveBtn) saveBtn.addEventListener("click", function () {
      var url = ($("#freddy-sync-url") || {}).value || "";
      var key = ($("#freddy-sync-key") || {}).value || "";
      url = url.trim(); key = key.trim();
      var status = $("#freddy-sync-status");
      if (!/^https:\/\/freddy\.coach\/mcp(\/\S+)?$/.test(url)) {
        if (status) status.textContent = "Adresse attendue : https://freddy.coach/mcp/ton-identifiant (copiée depuis freddy → Direct URL).";
        return;
      }
      if (!key) { if (status) status.textContent = "Colle ta clé MCP freddy pour enregistrer."; return; }
      var cfg = loadCfg() || {};
      cfg.url = url; cfg.key = key;
      saveJSON(CFG_KEY, cfg);
      var keyInput = $("#freddy-sync-key"); if (keyInput) keyInput.value = "";
      renderSyncCard();
      syncNow(true);
    });
    var syncBtn = $("#freddy-sync-now");
    if (syncBtn) syncBtn.addEventListener("click", function () { syncNow(true); });
    var disconnect = $("#freddy-sync-disconnect");
    if (disconnect) disconnect.addEventListener("click", function () {
      localStorage.removeItem(CFG_KEY);
      localStorage.removeItem(DATA_KEY);
      var status = $("#freddy-sync-status");
      if (status) status.textContent = "freddy déconnecté : clé et données synchronisées effacées de cet appareil. L'import manuel reste disponible.";
      renderSyncCard();
    });

    renderAll();
    renderOfflineBanner();
    window.addEventListener("online", renderOfflineBanner);
    window.addEventListener("offline", renderOfflineBanner);

    /* Plus de synchronisation freddy automatique : Supabase (accès
       Garmin direct) est le canal principal. Les données freddy déjà
       présentes sur l'appareil restent lisibles en repli silencieux. */
  }

  var api = {
    syncNow: syncNow,
    buildCoachContext: buildCoachContext,
    _test: { parseMetricText: parseMetricText, normalizeHealth: normalizeHealth, normalizeActivities: normalizeActivities, parseMcpPayload: parseMcpPayload }
  };
  if (typeof window !== "undefined") window.CoreFreddySync = api;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api._test;
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else init();
})();
