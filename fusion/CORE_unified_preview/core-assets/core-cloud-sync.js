(function () {
  "use strict";
  const consent = document.getElementById("core-cloud-sync-consent");
  const button = document.getElementById("core-cloud-sync-now");
  const status = document.getElementById("core-cloud-sync-status");
  const account = document.getElementById("core-cloud-sync-account");
  if (!consent || !button || !status || !account) return;

  const META_PREFIX = "core-native-cloud-sync-meta-v1:";
  const KEY_PREFIX = "core-native-sync/v1/";
  const DELETED = "__deleted__";
  const MAX_RECORD_BYTES = 131072;
  const MAX_REQUEST_BYTES = 1800000;
  const MAX_REMOTE_BYTES = 8000000;
  const MAX_REMOTE_RECORDS = 2000;
  const MAX_LOCAL_PER_SCOPE = 1000;
  const typeNames = ["journey", "plan", "goal", "result", "checkin"];
  const scopes = {
    journeys: {
      key: "core-native-journeys-v1",
      collect: value => (Array.isArray(value) ? value : []).map(record => ({ type: "journey", record }))
    },
    plans: {
      key: "core-native-sillage-plan-v1",
      collect: value => (Array.isArray(value) ? value : []).map(record => ({ type: "plan", record }))
    },
    goals: {
      key: "core-native-goals-v1",
      collect: value => {
        if (!value || typeof value !== "object" || Array.isArray(value)) return [];
        return [
          ...(Array.isArray(value.goals) ? value.goals.map(record => ({ type: "goal", record })) : []),
          ...(Array.isArray(value.records) ? value.records.map(record => ({ type: "result", record })) : [])
        ];
      }
    },
    recovery: {
      key: "core-native-recovery-v1",
      collect: value => (Array.isArray(value) ? value : []).map(record => ({ type: "checkin", record }))
    }
  };
  const typeToScope = {
    journey: "journeys",
    plan: "plans",
    goal: "goals",
    result: "goals",
    checkin: "recovery"
  };
  let busy = false;
  let activeUserId = null;
  let idleButtonLabel = button.textContent || "Synchroniser maintenant";

  function setStatus(message) { status.textContent = message; }
  function updateButton() {
    consent.disabled = busy || !activeUserId;
    button.disabled = busy || !consent.checked || !activeUserId;
  }
  function applySession(session) {
    const user = session && session.user && session.user.id ? session.user : null;
    const nextUserId = user ? user.id : null;
    if (activeUserId !== null && activeUserId !== nextUserId) {
      consent.checked = false;
      setStatus("Le compte a changé. Vérifie le compte puis confirme à nouveau avant toute synchronisation.");
    }
    activeUserId = nextUserId;
    account.textContent = user
      ? "Compte de synchronisation : " + (user.email || "compte authentifié")
      : "Connecte-toi à CORE pour choisir un compte de synchronisation.";
    updateButton();
  }
  function parseJson(raw, fallback) {
    if (raw === null) return fallback;
    try { return JSON.parse(raw); } catch { throw new Error("local_data_invalid"); }
  }
  function isPlainObject(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
  }
  function canonical(value) {
    if (Array.isArray(value)) return value.map(canonical);
    if (!isPlainObject(value)) return value;
    const out = {};
    Object.keys(value).sort().forEach(key => { out[key] = canonical(value[key]); });
    return out;
  }
  async function fingerprint(value) {
    const bytes = new TextEncoder().encode(JSON.stringify(canonical(value)));
    if (!globalThis.crypto || !crypto.subtle) throw new Error("secure_hash_unavailable");
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  }
  function utf8Size(value) { return new TextEncoder().encode(value).byteLength; }
  function nextTimestamp(...values) {
    const valid = values.map(Number).filter(value => Number.isSafeInteger(value) && value >= 0);
    return Math.max(Date.now(), ...valid.map(value => value + 1));
  }
  function keyFor(type, identity) {
    return KEY_PREFIX + type + "/" + encodeURIComponent(identity);
  }
  function parseKey(key) {
    if (typeof key !== "string" || !key.startsWith(KEY_PREFIX)) return null;
    const rest = key.slice(KEY_PREFIX.length);
    const slash = rest.indexOf("/");
    if (slash < 1) return null;
    const type = rest.slice(0, slash);
    if (!typeNames.includes(type)) return null;
    let identity;
    try { identity = decodeURIComponent(rest.slice(slash + 1)); } catch { return null; }
    if (!identity || keyFor(type, identity) !== key) return null;
    return { type, identity };
  }
  function localValue(scopeName) {
    const scope = scopes[scopeName];
    const raw = parseJson(localStorage.getItem(scope.key), scopeName === "goals" ? { goals: [], records: [] } : []);
    if (scopeName === "goals" && (!isPlainObject(raw) || (raw.goals != null && !Array.isArray(raw.goals)) || (raw.records != null && !Array.isArray(raw.records)))) {
      throw new Error("local_data_invalid");
    }
    if (scopeName !== "goals" && !Array.isArray(raw)) throw new Error("local_data_invalid");
    return raw;
  }
  function localEntries() {
    const entries = new Map();
    const values = {};
    const preserved = {};
    let skipped = 0;
    for (const [scopeName, scope] of Object.entries(scopes)) {
      const raw = localValue(scopeName);
      values[scope.key] = raw;
      preserved[scopeName] = [];
      for (const item of scope.collect(raw)) {
        const record = item.record;
        const identity = record && String(record.id || record.sourceId || "").trim();
        if (!identity || identity.length > 300 || !isPlainObject(record)) {
          preserved[scopeName].push(item);
          skipped++;
          continue;
        }
        const key = keyFor(item.type, identity);
        if (key.length > 512) {
          preserved[scopeName].push(item);
          skipped++;
          continue;
        }
        const value = { type: item.type, identity, record };
        const prior = entries.get(key);
        if (prior && JSON.stringify(canonical(prior.value)) !== JSON.stringify(canonical(value))) throw new Error("local_duplicate_id");
        entries.set(key, { scopeName, value });
      }
    }
    return { entries, skipped, values, preserved };
  }
  function remoteEntries(records) {
    if (!isPlainObject(records)) throw new Error("cloud_data_invalid");
    const bytes = utf8Size(JSON.stringify(records));
    if (bytes > MAX_REMOTE_BYTES) throw new Error("cloud_data_too_large");
    const entries = new Map();
    for (const [key, wrapper] of Object.entries(records)) {
      const parsed = parseKey(key);
      if (!parsed) continue;
      const t = Number(wrapper && wrapper.t);
      if (!Number.isSafeInteger(t) || t < 0 || !isPlainObject(wrapper.v)) throw new Error("cloud_data_invalid");
      if (wrapper.v.deleted === true) {
        entries.set(key, { type: parsed.type, identity: parsed.identity, deleted: true, t });
        continue;
      }
      const value = wrapper.v;
      if (value.type !== parsed.type || value.identity !== parsed.identity || !isPlainObject(value.record)) {
        throw new Error("cloud_data_invalid");
      }
      if (utf8Size(JSON.stringify(value)) > MAX_RECORD_BYTES) throw new Error("cloud_record_too_large");
      entries.set(key, { type: parsed.type, identity: parsed.identity, deleted: false, t, value });
    }
    if (entries.size > MAX_REMOTE_RECORDS) throw new Error("cloud_data_too_large");
    return entries;
  }
  async function callDiary(records, accessToken) {
    const result = await supabaseClient.functions.invoke("diary", {
      body: { records },
      headers: accessToken ? { Authorization: "Bearer " + accessToken } : {}
    });
    if (result.error) {
      const httpStatus = Number(result.error.context && result.error.context.status || result.error.status || 0);
      const error = new Error("sync_request_failed");
      error.httpStatus = httpStatus;
      throw error;
    }
    const data = result.data;
    if (!isPlainObject(data) || !isPlainObject(data.records)) throw new Error("sync_response_invalid");
    return data.records;
  }
  function userFacingError(error) {
    if (error && error.message === "local_data_invalid") return "Une donnée locale est illisible. Exporte d’abord une sauvegarde avant de réessayer.";
    if (error && error.message === "local_duplicate_id") return "Deux entrées locales partagent le même identifiant. Aucune donnée n’a été modifiée.";
    if (error && error.message === "secure_hash_unavailable") return "La vérification sécurisée n’est pas disponible dans ce navigateur. Utilise CORE sur une connexion HTTPS à jour.";
    if (error && error.message === "sync_account_changed") return "Le compte a changé pendant l’opération. Aucune donnée cloud reçue n’a été écrite sur cet appareil.";
    if (error && error.message === "sync_local_changed") return "Le carnet local a été modifié pendant la synchronisation. Rien n’a été écrasé sur cet appareil ; relance après avoir vérifié tes données.";
    if (error && error.message === "cloud_data_invalid") return "Le format reçu du cloud est invalide. Les données locales sont restées intactes.";
    if (error && error.message === "cloud_data_too_large") return "Le carnet cloud dépasse la limite sûre de cette synchronisation. Aucune donnée locale n’a été modifiée.";
    if (error && error.message === "cloud_record_too_large") return "Une entrée dépasse la taille maximale autorisée. Réduis ses notes puis réessaie.";
    if (error && error.message === "sync_response_invalid") return "La réponse de synchronisation est incomplète. Les données locales sont restées intactes.";
    const code = error && Number(error.httpStatus);
    if (code === 401) return "Session expirée. Reconnecte-toi puis relance la synchronisation.";
    if (code === 403) return "Ce compte n’est pas autorisé pour le carnet privé CORE. Aucune donnée n’a été fusionnée.";
    if (code === 413) return "Le volume à envoyer dépasse la limite sûre. Réduis les entrées volumineuses puis réessaie.";
    if (code === 503) return "Le service de synchronisation est temporairement indisponible. Réessaie plus tard.";
    return "Échec de synchronisation. Vérifie ta connexion et réessaie.";
  }
  function readMeta(userId) {
    const key = META_PREFIX + userId;
    const raw = localStorage.getItem(key);
    if (raw && utf8Size(raw) > 500000) throw new Error("local_data_invalid");
    const value = parseJson(raw, {});
    if (!isPlainObject(value) || Object.keys(value).length > MAX_REMOTE_RECORDS) throw new Error("local_data_invalid");
    for (const [entryKey, metadata] of Object.entries(value)) {
      if (!parseKey(entryKey) || !isPlainObject(metadata) || !Number.isSafeInteger(Number(metadata.t)) || Number(metadata.t) < 0 ||
          !(metadata.hash === DELETED || (typeof metadata.hash === "string" && /^[a-f0-9]{64}$/.test(metadata.hash)))) {
        throw new Error("local_data_invalid");
      }
    }
    return { key, value };
  }
  function makeOutput(entriesByKey, preserved = {}) {
    const output = {};
    for (const [scopeName, scope] of Object.entries(scopes)) {
      const rows = [];
      for (const [, entry] of entriesByKey) {
        if (entry.scopeName === scopeName && !entry.deleted) rows.push(entry.value);
      }
      for (const item of preserved[scopeName] || []) rows.push({ type: item.type, record: item.record });
      if (scopeName === "goals") output[scope.key] = {
        goals: rows.filter(entry => entry.type === "goal").map(entry => entry.record),
        records: rows.filter(entry => entry.type === "result").map(entry => entry.record)
      };
      else output[scope.key] = rows.map(entry => entry.record);
    }
    return output;
  }
  function mapScope(type) { return typeToScope[type] || null; }
  async function runSync() {
    if (busy) return;
    if (!consent.checked) { setStatus("Coche la demande de synchronisation avant tout envoi."); return; }
    busy = true;
    consent.disabled = true;
    button.disabled = true;
    button.textContent = "Synchronisation…";
    button.setAttribute("aria-busy", "true");
    try {
      const sessionResult = await supabaseClient.auth.getSession();
      const session = sessionResult && sessionResult.data && sessionResult.data.session;
      if (!session || !session.user || !session.user.id || !session.access_token) { setStatus("Connecte-toi à ton compte CORE avant de synchroniser."); return; }
      applySession(session);
      const syncUserId = session.user.id;
      const accessToken = session.access_token;
      setStatus("Lecture du carnet privé…");
      const local = localEntries();
      const localSnapshotHash = await fingerprint(local.values);
      const metaState = readMeta(session.user.id);
      const metadata = metaState.value;
      const pulled = await callDiary({}, accessToken);
      const remote = remoteEntries(pulled);
      const allKeys = new Set([...local.entries.keys(), ...remote.keys(), ...Object.keys(metadata).filter(key => !!parseKey(key))]);
      const planned = new Map();
      const outgoing = {};
      let conflicts = 0;
      let changes = 0;

      for (const key of allKeys) {
        const localEntry = local.entries.get(key);
        const remoteEntry = remote.get(key);
        const saved = metadata[key];
        const localHash = localEntry ? await fingerprint(localEntry.value) : null;
        const remoteHash = remoteEntry && !remoteEntry.deleted ? await fingerprint(remoteEntry.value) : null;
        const savedHash = saved && saved.hash;
        const savedTime = saved && Number(saved.t) || 0;
        const remoteTime = remoteEntry && remoteEntry.t || 0;
        const localChanged = !!localEntry && (!!saved && savedHash === DELETED || !saved || localHash !== savedHash);
        const remoteChanged = !!remoteEntry && !!saved &&
          (remoteTime > savedTime || (remoteEntry.deleted ? savedHash !== DELETED : remoteHash !== savedHash));

        const selectRemote = () => {
          if (!remoteEntry || remoteEntry.deleted) {
            planned.set(key, { deleted: true, scopeName: mapScope((parseKey(key) || {}).type) });
            return;
          }
          planned.set(key, { deleted: false, scopeName: mapScope(remoteEntry.type), value: remoteEntry.value });
        };
        const selectLocal = () => {
          planned.set(key, { deleted: false, scopeName: localEntry.scopeName, value: localEntry.value });
        };
        const sendLocal = () => {
          const t = nextTimestamp(savedTime, remoteTime);
          outgoing[key] = { t, v: localEntry.value };
          planned.set(key, { deleted: false, scopeName: localEntry.scopeName, value: localEntry.value, t });
          changes++;
        };
        const sendDelete = () => {
          const t = nextTimestamp(savedTime, remoteTime);
          outgoing[key] = { t, v: { deleted: true } };
          planned.set(key, { deleted: true, scopeName: mapScope((parseKey(key) || {}).type), t });
          changes++;
        };

        if (localEntry && remoteEntry && !remoteEntry.deleted) {
          if (!saved) {
            if (localHash !== remoteHash) conflicts++;
            else selectRemote();
          } else if (localChanged && remoteChanged) {
            if (localHash === remoteHash) selectLocal();
            else conflicts++;
          } else if (localChanged) {
            sendLocal();
          } else if (remoteChanged) {
            selectRemote();
          } else if (localHash !== remoteHash) {
            conflicts++;
          } else {
            selectLocal();
          }
        } else if (localEntry && remoteEntry && remoteEntry.deleted) {
          if (!saved) conflicts++;
          else if (savedHash === DELETED) {
            if (localChanged) conflicts++;
            else selectRemote();
          } else if (localChanged && remoteChanged) {
            conflicts++;
          } else if (localChanged) {
            sendLocal();
          } else {
            selectRemote();
          }
        } else if (localEntry && !remoteEntry) {
          if (!saved || savedHash === DELETED || localChanged) sendLocal();
          else {
            const t = Math.max(savedTime, 1);
            outgoing[key] = { t, v: localEntry.value };
            planned.set(key, { deleted: false, scopeName: localEntry.scopeName, value: localEntry.value, t });
            changes++;
          }
        } else if (!localEntry && remoteEntry && !remoteEntry.deleted) {
          if (!saved) selectRemote();
          else if (savedHash === DELETED) {
            if (remoteChanged) selectRemote();
            else sendDelete();
          } else if (remoteChanged) {
            conflicts++;
          } else {
            sendDelete();
          }
        } else if (!localEntry && remoteEntry && remoteEntry.deleted) {
          planned.set(key, { deleted: true, scopeName: mapScope(remoteEntry.type), t: remoteTime });
        }
      }

      if (conflicts) {
        setStatus(conflicts + " conflit(s) détecté(s). Rien n’a été écrasé ni envoyé ; exporte une sauvegarde avant de résoudre ces entrées.");
        return;
      }

      const outgoingKeys = Object.keys(outgoing);
      if (outgoingKeys.length > MAX_REMOTE_RECORDS) throw new Error("cloud_data_too_large");
      const outgoingText = JSON.stringify(outgoing);
      if (utf8Size(outgoingText) > MAX_REQUEST_BYTES) throw new Error("cloud_data_too_large");
      for (const [key, value] of Object.entries(outgoing)) {
        if (key.length > 512 || utf8Size(JSON.stringify(value.v)) > MAX_RECORD_BYTES) throw new Error("cloud_record_too_large");
      }

      if (!consent.checked || activeUserId !== syncUserId) throw new Error("sync_account_changed");
      let returned = pulled;
      if (outgoingKeys.length) {
        setStatus("Synchronisation des entrées choisies…");
        returned = await callDiary(outgoing, accessToken);
        for (const key of outgoingKeys) {
          const expected = outgoing[key];
          const acknowledged = returned && returned[key];
          if (!isPlainObject(acknowledged) || Number(acknowledged.t) !== expected.t ||
              JSON.stringify(canonical(acknowledged.v)) !== JSON.stringify(canonical(expected.v))) {
            setStatus("Une autre synchronisation a modifié une entrée au même moment. Les données de cet appareil restent intactes ; réessaie après avoir exporté une sauvegarde.");
            return;
          }
        }
      }
      const finalRemote = remoteEntries(returned);
      const finalEntries = new Map();
      for (const [key, entry] of planned) finalEntries.set(key, entry);
      for (const [key, row] of finalRemote) {
        const scopeName = mapScope(row.type || ((planned.get(key) && parseKey(key) || {}).type));
        if (row.deleted) finalEntries.set(key, { deleted: true, scopeName, t: row.t });
        else finalEntries.set(key, { deleted: false, scopeName, value: row.value, t: row.t });
      }
      const localOutput = makeOutput(finalEntries, local.preserved);
      for (const [scopeName, scope] of Object.entries(scopes)) {
        const collection = localOutput[scope.key];
        const count = scopeName === "goals" ? collection.goals.length + collection.records.length : collection.length;
        if (count > MAX_LOCAL_PER_SCOPE) throw new Error("cloud_data_too_large");
      }

      const nextMeta = {};
      for (const [key, row] of finalRemote) {
        if (row.deleted) nextMeta[key] = { t: row.t, hash: DELETED };
        else nextMeta[key] = { t: row.t, hash: await fingerprint(row.value) };
      }
      for (const [key, entry] of planned) {
        if (!nextMeta[key] && entry.deleted) nextMeta[key] = { t: entry.t || 0, hash: DELETED };
        else if (!nextMeta[key] && entry.value) nextMeta[key] = { t: entry.t || 1, hash: await fingerprint(entry.value) };
      }

      const currentSessionResult = await supabaseClient.auth.getSession();
      const currentUserId = currentSessionResult && currentSessionResult.data && currentSessionResult.data.session &&
        currentSessionResult.data.session.user && currentSessionResult.data.session.user.id;
      if (currentUserId !== syncUserId || !consent.checked) throw new Error("sync_account_changed");
      const latestLocal = localEntries();
      if (await fingerprint(latestLocal.values) !== localSnapshotHash) throw new Error("sync_local_changed");

      const previous = {};
      for (const scope of Object.values(scopes)) previous[scope.key] = localStorage.getItem(scope.key);
      previous[metaState.key] = localStorage.getItem(metaState.key);
      try {
        for (const [key, value] of Object.entries(localOutput)) localStorage.setItem(key, JSON.stringify(value));
        localStorage.setItem(metaState.key, JSON.stringify(nextMeta));
      } catch {
        for (const [key, value] of Object.entries(previous)) {
          try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch {}
        }
        setStatus("Le carnet cloud est à jour, mais le stockage local manque d’espace. Les données de l’appareil ont été restaurées.");
        return;
      }

      window.dispatchEvent(new Event("core-native-cloud-sync-complete"));
      const skipped = local.skipped ? " " + local.skipped + " entrée(s) sans identifiant stable restent sur cet appareil." : "";
      setStatus(changes ? "Synchronisation terminée. " + changes + " changement(s) transmis ; les entrées reçues sont réunies sur cet appareil." + skipped : "À jour. Les entrées reçues sont réunies sur cet appareil." + skipped);
    } catch (error) {
      setStatus(userFacingError(error));
    } finally {
      busy = false;
      button.textContent = idleButtonLabel;
      button.setAttribute("aria-busy", "false");
      updateButton();
    }
  }

  consent.checked = false;
  consent.disabled = true;
  consent.addEventListener("change", updateButton);
  button.disabled = true;
  button.setAttribute("aria-busy", "false");
  button.addEventListener("click", runSync);
  supabaseClient.auth.onAuthStateChange((_event, session) => applySession(session));
  function refreshSession() {
    supabaseClient.auth.getSession().then(result => {
      if (result && result.error) throw result.error;
      applySession(result && result.data && result.data.session);
    }).catch(() => {
      activeUserId = null;
      consent.checked = false;
      account.textContent = "État du compte indisponible. Recharge la page avant de synchroniser.";
      updateButton();
    });
  }
  window.addEventListener("pageshow", () => {
    consent.checked = false;
    setStatus("Aucune synchronisation lancée.");
    updateButton();
    refreshSession();
  });
  refreshSession();
})();