(function () {
  "use strict";

  const doc = document;
  const style = doc.createElement("style");
  style.id = "core-first-run-guidance-styles";
  style.textContent = [
    ".first-run-card{border-color:rgba(216,189,139,.32)!important;background:linear-gradient(145deg,rgba(30,39,52,.98),rgba(15,20,29,.98))!important}",
    ".first-run-kicker{font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:var(--gold);font-weight:800}",
    ".first-run-card h3{font-size:clamp(22px,4vw,28px)!important;margin:8px 0!important}",
    ".first-run-card>p{max-width:62ch;line-height:1.6!important}",
    ".first-run-modules{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:16px 0}",
    ".first-run-modules>div{display:grid;gap:4px;padding:12px;border:1px solid var(--line);border-radius:14px;background:rgba(255,255,255,.025)}",
    ".first-run-modules strong{font-size:13px;letter-spacing:.08em;color:var(--gold)}",
    ".first-run-modules span{font-size:12px;color:var(--muted);line-height:1.45}",
    ".first-run-card .actions{display:grid;grid-template-columns:1.2fr 1fr;gap:8px}",
    ".first-run-card .actions .action{width:100%;min-height:46px}",
    ".term-help{margin-top:14px;padding:11px 12px;border:1px solid var(--line);border-radius:13px;background:rgba(255,255,255,.025)}",
    ".term-help summary{cursor:pointer;color:var(--muted);font-size:12px;font-weight:700}",
    ".term-help dl{display:grid;grid-template-columns:minmax(76px,.35fr) 1fr;gap:7px 12px;margin:10px 0 0;font-size:12px;line-height:1.5}",
    ".term-help dt{font-weight:750;color:var(--ink)}.term-help dd{margin:0;color:var(--muted)}",
    ".coach-privacy-preview{margin:12px 0!important;padding:12px 14px;border:1px solid var(--line);border-radius:14px;background:rgba(216,189,139,.055);font-size:13px!important;line-height:1.6!important}",
    ".coach-privacy-preview strong{display:block;color:var(--gold);margin-bottom:4px}",
    ".ai-consent{font-size:13px!important;line-height:1.55!important;color:var(--ink)!important}",
    ".ai-privacy{font-size:13px!important;line-height:1.6!important}",
    ".core-empty-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}",
    ".core-empty-actions .action{min-height:44px}",
    ".term-label{font-size:.72em;color:var(--muted);font-weight:600;letter-spacing:0}",
    "@media(max-width:480px){.first-run-modules{grid-template-columns:1fr}.first-run-card .actions{grid-template-columns:1fr}.term-help dl{grid-template-columns:1fr;gap:2px}.term-help dd{margin-bottom:6px}}"
  ].join("\n");
  doc.head.append(style);

  const today = doc.getElementById("today");
  const firstRun = doc.getElementById("today-first-run");
  const overview = doc.getElementById("today-data-overview");
  if (!today || !firstRun || !overview) return;

  const dashboardData = doc.getElementById("dashboard-data");
  function syncHomeMode() {
    const signedIn = Boolean(dashboardData && !dashboardData.hidden);
    firstRun.hidden = signedIn;
    overview.hidden = !signedIn;
  }
  syncHomeMode();
  if (dashboardData) {
    new MutationObserver(syncHomeMode).observe(dashboardData, {
      attributes: true,
      attributeFilter: ["hidden"]
    });
  }

  function connectView(button) {
    button.addEventListener("click", function () {
      const tab = doc.getElementById("tab-" + button.dataset.viewLink);
      if (tab) tab.click();
    });
  }

  const authCard = doc.getElementById("auth-card");
  const loginForm = doc.getElementById("magic-link-form");
  if (authCard && loginForm && !authCard.querySelector(".coach-privacy-preview")) {
    const preview = doc.createElement("p");
    preview.className = "coach-privacy-preview";
    const title = doc.createElement("strong");
    title.textContent = "Avant de te connecter";
    preview.append(
      title,
      doc.createTextNode(
        "Ton e-mail sert au lien de connexion. Après connexion, le Coach IA reste facultatif : si tu donnes un accord séparé, tes métriques sportives utiles, activités, séances et points forme sont transmis à Groq pour générer sa réponse. Ton e-mail, ton GPS et ton identifiant Garmin ne sont pas inclus dans cet envoi."
      )
    );
    loginForm.before(preview);
  }

  const privacy = doc.querySelector("#ai-panel .ai-privacy");
  if (privacy) {
    const policyLink = privacy.querySelector("a");
    privacy.textContent =
      "Pour chaque réponse, CORE transmet à Groq les métriques sportives utiles, les activités, les séances et ton point forme. Ton e-mail, ton GPS et ton identifiant Garmin ne sont pas inclus. ";
    if (policyLink) privacy.append(policyLink);
  }

  const consent = doc.querySelector("#ai-consent");
  if (consent && consent.parentElement) {
    consent.parentElement.replaceChildren(
      consent,
      doc.createTextNode(
        " J’autorise l’envoi à Groq de mes métriques sportives utiles, activités, séances et points forme pour générer les réponses de cette conversation. Cet accord est facultatif."
      )
    );
  }
  const aiStatus = doc.getElementById("ai-status");
  if (aiStatus && consent) {
    function syncConsentStatus() {
      aiStatus.textContent = consent.checked
        ? "Accord actif pour cette conversation. Tu peux le retirer pour les prochains messages."
        : "Le Coach IA reste désactivé tant que tu ne donnes pas ton accord explicite.";
    }
    syncConsentStatus();
    consent.addEventListener("change", syncConsentStatus);
  }
  const aiFootnote = doc.querySelector("#ai-panel .ai-footnote");
  if (aiFootnote) {
    aiFootnote.textContent =
      "La conversation n’est pas enregistrée sur un serveur par CORE pour le moment et disparaît à la déconnexion ou à l’effacement. Tu peux retirer ton accord pour les prochains messages; cela n’annule pas les envois déjà effectués. Le coach conseille, mais ne modifie jamais tes séances ni tes données.";
  }

  const recoveryCard = today.querySelector(".today-main-card");
  if (recoveryCard && !recoveryCard.querySelector(".term-help")) {
    const termHelp = doc.createElement("details");
    termHelp.className = "term-help";
    termHelp.innerHTML =
      "<summary>Comprendre les indicateurs sportifs</summary>" +
      "<dl><dt>HRV</dt><dd>Variabilité de la fréquence cardiaque.</dd>" +
      "<dt>FC au repos</dt><dd>Fréquence cardiaque mesurée au repos.</dd>" +
      "<dt>Body Battery</dt><dd>Estimation Garmin de ta réserve d’énergie.</dd>" +
      "<dt>Check-in</dt><dd>Ton point forme du jour : énergie, fatigue, courbatures et douleurs.</dd></dl>";
    recoveryCard.append(termHelp);
  }

  const checkinTitle = Array.from(today.querySelectorAll("h3")).find(function (node) {
    return node.textContent.trim() === "Check-in";
  });
  if (checkinTitle) {
    checkinTitle.textContent = "Point forme";
    const label = doc.createElement("span");
    label.className = "term-label";
    label.textContent = " (check-in)";
    checkinTitle.append(label);
  }

  function addAction(host, label, view) {
    if (!host || host.querySelector(".core-empty-actions")) return;
    const actions = doc.createElement("div");
    actions.className = "core-empty-actions";
    const button = doc.createElement("button");
    button.type = "button";
    button.className = "action secondary";
    button.textContent = label;
    button.addEventListener("click", function () {
      const tab = doc.getElementById("tab-" + view);
      if (tab) tab.click();
    });
    actions.append(button);
    host.append(actions);
  }

  const emptyStates = [
    {
      id: "today-workout-content",
      match: ["Aucune séance affichée", "Aucune séance planifiée", "Aucune séance prévue"],
      copy: "Aucune séance prévue aujourd’hui. Explore FORGE pour la force ou SILLAGE pour la course.",
      action: null
    },
    {
      id: "today-checkin-content",
      match: ["Ton dernier check-in", "Aucun check-in reçu", "Aucun point forme"],
      copy: "Ton point forme du jour n’est pas encore enregistré.",
      action: null
    },
    {
      id: "today-activity-content",
      match: ["Aucune activité connectée", "Aucune activité importée"],
      copy: "Connecte ton espace privé depuis Coach pour afficher les activités importées.",
      action: null
    },
    {
      id: "training-schedule",
      match: ["Les séances apparaîtront", "Aucune séance planifiée reçue"],
      copy: "Aucune séance planifiée pour l’instant. Choisis une séance dans FORGE ou une sortie dans SILLAGE.",
      action: null
    },
    {
      id: "training-activities",
      match: ["Aucune activité chargée", "Aucune activité importée disponible."],
      copy: "Connecte ton espace privé depuis Coach pour afficher tes activités importées.",
      action: ["Ouvrir Coach", "coach"]
    },
    {
      id: "progression-volume",
      match: ["Données d’activités en attente", "Le volume des quatre dernières semaines"],
      copy: "Le volume des quatre dernières semaines s’affichera quand des activités auront été importées.",
      action: ["Voir mes données", "coach"]
    },
    {
      id: "progression-records",
      match: ["Aucun record structuré reçu", "Les records seront calculés"],
      copy: "Aucun record n’est disponible dans CORE pour l’instant. Consulte FORGE ou SILLAGE pour tes historiques.",
      action: ["Voir mes séances", "training"]
    },
    {
      id: "progression-goals",
      match: ["Aucun objectif défini"],
      copy: "Aucun objectif défini. Ajoute une cible ci-dessous; elle sera conservée sur cet appareil.",
      action: null
    }
  ];

  function applyEmptyState(config) {
    const host = doc.getElementById(config.id);
    if (!host) return;
    const paragraph = host.querySelector("p");
    if (!paragraph) {
      host.querySelector(".core-empty-actions")?.remove();
      return;
    }
    if (paragraph.dataset.coreGuidanceApplied === "true") return;
    const original = paragraph.textContent.trim();
    const isEmpty = config.match.some(function (phrase) {
      return original.includes(phrase);
    });
    if (!isEmpty) {
      host.querySelector(".core-empty-actions")?.remove();
      return;
    }
    paragraph.textContent = config.copy;
    paragraph.dataset.coreGuidanceApplied = "true";
    if (config.action) addAction(host, config.action[0], config.action[1]);
  }

  emptyStates.forEach(function (config) {
    applyEmptyState(config);
    const host = doc.getElementById(config.id);
    if (host) {
      new MutationObserver(function () {
        applyEmptyState(config);
      }).observe(host, { childList: true, subtree: true, characterData: true });
    }
  });

  function syncRecoveryAction() {
    const card = today.querySelector(".today-main-card");
    const metrics = doc.getElementById("today-metrics");
    if (!card || !metrics) return;
    const values = Array.from(metrics.querySelectorAll(".today-metric strong"));
    const empty = values.length > 0 && values.every(function (value) {
      return value.textContent.trim() === "—";
    });
    if (empty) {
      addAction(card, "Voir mes données et connexions", "coach");
    } else {
      card.querySelector(".core-empty-actions")?.remove();
    }
  }
  const metrics = doc.getElementById("today-metrics");
  if (metrics) {
    syncRecoveryAction();
    new MutationObserver(syncRecoveryAction).observe(metrics, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }

  function syncProgressionGarmin() {
    const metricGrid = doc.getElementById("progression-garmin");
    const trends = doc.getElementById("progression-garmin-trends");
    const note = doc.getElementById("progression-garmin-note");
    if (!metricGrid || !trends || !note) return;
    const card = metricGrid.closest(".card");
    const metricValues = Array.from(metricGrid.querySelectorAll(".metric strong"));
    const hasImportedValue = metricValues.some(function (value) {
      return value.textContent.trim() !== "—";
    });
    const empty = !hasImportedValue;
    note.textContent = empty
      ? "Aucun import Garmin reçu. Consulte Coach pour voir les connexions disponibles; l’actualisation en direct n’est pas activée."
      : "Données issues des imports Garmin reçus. L’actualisation en direct n’est pas activée.";
    if (empty) {
      const trendNote = trends.querySelector("p.note");
      if (trendNote) {
        trendNote.textContent = "Les tendances s’afficheront après réception de mesures Garmin datées.";
      }
      addAction(card, "Ouvrir Coach", "coach");
    } else {
      card.querySelector(".core-empty-actions")?.remove();
    }
  }
  const garminGrid = doc.getElementById("progression-garmin");
  const garminTrends = doc.getElementById("progression-garmin-trends");
  if (garminGrid && garminTrends) {
    syncProgressionGarmin();
    const observer = new MutationObserver(syncProgressionGarmin);
    observer.observe(garminGrid, { childList: true, subtree: true });
    observer.observe(garminTrends, { childList: true, subtree: true });
  }
})();