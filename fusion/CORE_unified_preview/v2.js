/* CORE v2 — tableau de bord du matin, check-in local, méthode, thème auto.
   Script isolé : ne touche ni à Supabase ni aux scripts existants. */
(function () {
  "use strict";

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------- Séance du jour + semaine (programme réel) ---------- */
  var WEEK = [
    { day: "Lun", label: "A", title: "Séance A — Pecs, épaules, triceps", meta: ["1 h 30", "Développé couché en série principale", "Finisher gainage 10 min"] },
    { day: "Mar", label: "Qualité", title: "Course — séance qualité", meta: ["Qualité le mardi", "Jambes lourdes protégées le mercredi"] },
    { day: "Mer", label: "B", title: "Séance B — Jambes + dos lourd", meta: ["1 h 30", "Squat en série principale", "Finisher gainage 10 min"] },
    { day: "Jeu", label: "Repos", title: "Repos", meta: ["Récupération prioritaire"] },
    { day: "Ven", label: "C", title: "Séance C — Dos volume + bras", meta: ["1 h 30", "Rappel pecs + bras", "Finisher gainage 10 min"] },
    { day: "Sam", label: "Repos", title: "Repos", meta: ["Récupération prioritaire"] },
    { day: "Dim", label: "Longue", title: "Sortie longue", meta: ["Endurance fondamentale", "Allure habituelle 5'10–5'20/km"] }
  ];

  function todayIndex() {
    var d = new Date().getDay(); /* 0 = dimanche */
    return (d + 6) % 7; /* 0 = lundi */
  }

  function renderToday() {
    var idx = todayIndex();
    var s = WEEK[idx];
    var title = $("#v2-session-title");
    if (title) title.textContent = s.title;
    var meta = $("#v2-session-meta");
    if (meta) {
      meta.innerHTML = "";
      s.meta.forEach(function (m) {
        var chip = document.createElement("span");
        chip.className = "v2-chip";
        chip.textContent = m;
        meta.appendChild(chip);
      });
    }
    /* Carte historique « Séance du jour » plus bas : même séance, pas de
       contradiction « connecte-toi » quand la séance est déjà affichée.
       On ne remplit que le texte par défaut ; le rendu connecté du script
       principal reste maître dès qu'il écrit autre chose. */
    var legacy = $("#today-workout-content");
    var legacyText = legacy ? (legacy.textContent || "") : "";
    var legacyNamesOtherSession = /Séance [ABC]|Course — séance qualité|Sortie longue/.test(legacyText) && legacyText.indexOf(s.title) === -1;
    if (legacy && (/Connecte-toi pour voir ta séance du jour/.test(legacyText) || legacyNamesOtherSession)) {
      legacy.innerHTML = "";
      var lp = document.createElement("p");
      lp.className = "note";
      lp.textContent = s.title + " · " + s.meta.join(" · ") + ". Connecte ton compte pour le détail et les charges.";
      legacy.appendChild(lp);
    }
    var week = $("#v2-week");
    if (week) {
      week.innerHTML = "";
      WEEK.forEach(function (w, i) {
        var cell = document.createElement("div");
        cell.className = "v2-day" + (i === idx ? " is-today" : "") + (w.label === "Repos" ? " is-rest" : "");
        if (i === idx) cell.setAttribute("aria-current", "date");
        var b = document.createElement("b"); b.textContent = w.day;
        var span = document.createElement("span"); span.textContent = w.label;
        cell.appendChild(b); cell.appendChild(span);
        week.appendChild(cell);
      });
    }
  }

  /* ---------- Compte à rebours EcoTrail ---------- */
  function renderCountdown() {
    var el = $("#v2-countdown-days");
    if (!el) return;
    var target = new Date(2027, 2, 20); /* 20 mars 2027, heure locale */
    var now = new Date();
    var start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    var days = Math.round((target - start) / 86400000);
    el.textContent = days > 0 ? "J−" + days : (days === 0 ? "Jour J" : "Terminé");
  }

  /* ---------- Check-in du matin (local, aucun envoi) ---------- */
  var CHECKIN_KEY_PREFIX = "core-v2-checkin-";

  function todayKey() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    var day = String(d.getDate()).padStart(2, "0");
    return d.getFullYear() + "-" + m + "-" + day;
  }

  function coachFeedback(a) {
    if (a.douleur === "Douleur") {
      return { title: "On lève le pied aujourd'hui.", text: "Douleur signalée : pas d'effort intense. Confirme d'abord l'absence de douleur avant toute charge lourde — mobilité douce et récupération priment. Si la douleur persiste, avis médical avant de reprendre." };
    }
    if (a.douleur === "Gêne" || a.sommeil === "Mauvais") {
      return { title: "Séance allégée conseillée.", text: "Gêne ou mauvaise nuit : garde la séance mais réduis les charges d'environ 10 % et privilégie la technique. Le sommeil de ce soir compte double." };
    }
    if (a.energie === "Basse") {
      return { title: "Énergie basse : on s'adapte.", text: "Échauffement plus long, séries principales conservées si les sensations suivent, accessoires allégés. L'endurance facile saute avant le sommeil, jamais l'inverse." };
    }
    return { title: "Feu vert.", text: "Bonne récupération déclarée : séance prévue au programme, charges du carnet. Reste à l'écoute des sensations sur les premières séries." };
  }

  function initCheckin() {
    var form = $("#v2-checkin-form");
    if (!form) return;
    var answers = {};
    var submit = $("#v2-checkin-submit");
    var feedback = $("#v2-checkin-feedback");
    var state = $("#v2-checkin-state");

    function refresh() {
      var done = ["sommeil", "douleur", "energie"].every(function (k) { return answers[k]; });
      if (submit) submit.disabled = !done;
    }

    $$(".v2-choice", form).forEach(function (btn) {
      btn.addEventListener("click", function () {
        var group = btn.getAttribute("data-group");
        $$(".v2-choice[data-group=\"" + group + "\"]", form).forEach(function (b) { b.setAttribute("aria-pressed", "false"); });
        btn.setAttribute("aria-pressed", "true");
        answers[group] = btn.getAttribute("data-value");
        refresh();
      });
    });

    function showFeedback(a) {
      var f = coachFeedback(a);
      if (feedback) feedback.innerHTML = "<strong>" + f.title + "</strong>" + f.text;
      if (state) state.textContent = "Check-in fait";
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var record = { date: todayKey(), sommeil: answers.sommeil, douleur: answers.douleur, energie: answers.energie };
      try { localStorage.setItem(CHECKIN_KEY_PREFIX + todayKey(), JSON.stringify(record)); } catch (err) { /* stockage indisponible : le retour reste affiché */ }
      showFeedback(record);
    });

    try {
      var saved = localStorage.getItem(CHECKIN_KEY_PREFIX + todayKey());
      if (saved) {
        var rec = JSON.parse(saved);
        ["sommeil", "douleur", "energie"].forEach(function (k) {
          answers[k] = rec[k];
          var btn = $(".v2-choice[data-group=\"" + k + "\"][data-value=\"" + rec[k] + "\"]", form);
          if (btn) btn.setAttribute("aria-pressed", "true");
        });
        refresh();
        showFeedback(rec);
      }
    } catch (err) { /* ignore */ }
    refresh();
  }

  /* ---------- Vue Méthode (sans onglet dans la barre basse) ---------- */
  function showMethode() {
    $$(".view").forEach(function (v) {
      var active = v.id === "methode";
      v.classList.toggle("active", active);
      v.hidden = !active;
    });
    $$('[role="tab"][data-view]').forEach(function (b) { b.setAttribute("aria-selected", "false"); b.tabIndex = -1; });
    var tabToday = $("#tab-today");
    if (tabToday) tabToday.tabIndex = 0;
    try { history.replaceState(null, "", "/?view=methode"); } catch (err) { /* ignore */ }
    var m = $("#methode");
    if (m) { m.focus({ preventScroll: true }); window.scrollTo(0, 0); }
  }

  function initMethode() {
    $$("[data-v2-view]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.getAttribute("data-v2-view") === "methode") showMethode();
      });
    });
    var back = $("#v2-methode-back");
    if (back) back.addEventListener("click", function () {
      var tab = $("#tab-today");
      if (tab) tab.click();
    });
    var requested = new URLSearchParams(location.search).get("view");
    if (requested === "methode") showMethode();
  }

  /* ---------- Thème Jour / Nuit / Auto ---------- */
  function applyThemeMode(mode) {
    var root = document.documentElement;
    if (mode === "light") root.dataset.coreTheme = "light";
    else if (mode === "dark") delete root.dataset.coreTheme;
    else { /* auto : suit le système */
      if (window.matchMedia("(prefers-color-scheme: light)").matches) root.dataset.coreTheme = "light";
      else delete root.dataset.coreTheme;
    }
    try { localStorage.setItem("core-theme", mode); } catch (err) { /* ignore */ }
    window.dispatchEvent(new CustomEvent("core-theme-change", { detail: { theme: root.dataset.coreTheme === "light" ? "light" : "dark" } }));
    var light = root.dataset.coreTheme === "light";
    $$("#theme-toggle,#core-module-theme-toggle").forEach(function (button) {
      button.setAttribute("aria-pressed", String(light));
      var label = button.querySelector(".theme-toggle-label");
      if (label) label.textContent = light ? "Nuit" : "Jour";
    });
    var profileLabel = $("#profile-theme-label");
    if (profileLabel) profileLabel.textContent = mode === "auto" ? "Auto (" + (light ? "clair" : "sombre") + ")" : (light ? "Clair" : "Sombre");
    var profileToggle = $("#profile-theme-toggle");
    if (profileToggle) {
      profileToggle.textContent = light ? "Passer au sombre" : "Passer au clair";
      profileToggle.setAttribute("aria-pressed", String(light));
    }
    $$(".v2-segmented button").forEach(function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-theme-mode") === mode));
    });
  }

  function initTheme() {
    var saved = null;
    try { saved = localStorage.getItem("core-theme"); } catch (err) { /* ignore */ }
    var mode = (saved === "light" || saved === "dark" || saved === "auto") ? saved : "auto";
    applyThemeMode(mode);
    $$(".v2-segmented button").forEach(function (b) {
      b.addEventListener("click", function () { applyThemeMode(b.getAttribute("data-theme-mode")); });
    });
    var mq = window.matchMedia("(prefers-color-scheme: light)");
    if (mq.addEventListener) mq.addEventListener("change", function () {
      var current = null;
      try { current = localStorage.getItem("core-theme"); } catch (err) { /* ignore */ }
      if (current === "auto" || !current) applyThemeMode("auto");
    });
  }

  /* ---------- Bouton Garmin : aller au parcours dans Profil ---------- */
  function initGarminLinks() {
    $$("[data-v2-garmin]").forEach(function (b) {
      b.addEventListener("click", function () {
        var tab = $("#tab-profile");
        if (tab) tab.click();
        var card = $("#v2-garmin-card");
        if (card) setTimeout(function () { card.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
      });
    });
  }

  /* ---------- Renommage des onglets internes des modules ----------
     Les modules vivent dans une iframe même origine. On ne change que les
     libellés visibles des boutons de navigation (data-nav / data-hybrid),
     jamais les attributs ni les id : la navigation interne est préservée. */
  var MODULE_LABELS = {
    forge: { dashboard: "Carnet", programme: "Charges", journal: "Records", agenda: "Planning", coach: "Conseils" },
    sillage: { dashboard: "Sorties", programme: "Saison", agenda: "Saison", journal: "Objectifs", coach: "Conseils", conseils: "Conseils" }
  };

  function renameModuleLabels() {
    var frame = $("#core-module-frame");
    if (!frame) return;
    try {
      var doc = frame.contentDocument;
      if (!doc || !doc.body) return;
      var title = $("#core-module-title");
      var isSillage = title && /SILLAGE/.test(title.textContent || "");
      var map = isSillage ? MODULE_LABELS.sillage : MODULE_LABELS.forge;
      $$("[data-nav],[data-hybrid]", doc).forEach(function (btn) {
        var key = btn.getAttribute("data-nav") || btn.getAttribute("data-hybrid");
        var label = map[key];
        if (!label) return;
        var textEl = btn.querySelector("span:not(.nav-icon):not(.tab-icon), .nav-label, .mobile-label") || btn;
        if (textEl && textEl.childNodes.length && textEl.childNodes[0].nodeType === 3) {
          textEl.childNodes[0].nodeValue = label;
        } else if (btn.childNodes.length && btn.childNodes[btn.childNodes.length - 1].nodeType === 3) {
          btn.childNodes[btn.childNodes.length - 1].nodeValue = label;
        }
        if (btn.getAttribute("aria-label")) btn.setAttribute("aria-label", label);
      });
    } catch (err) { /* iframe non prête : réessai au prochain load */ }
  }

  function initModuleRename() {
    var frame = $("#core-module-frame");
    if (!frame) return;
    frame.addEventListener("load", function () {
      renameModuleLabels();
      setTimeout(renameModuleLabels, 400);
      setTimeout(renameModuleLabels, 1200);
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    renderToday();
    renderCountdown();
    initCheckin();
    initMethode();
    initTheme();
    initGarminLinks();
    initModuleRename();
  });
})();
