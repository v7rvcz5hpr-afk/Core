/* CORE — service worker v6.
   App shell en cache pour un démarrage instantané et un mode hors ligne
   lisible ; les données synchronisées/importées vivent en localStorage
   et restent affichées sans réseau.

   Correctif v5 (ERR_FAILED en navigation répétée) : le gestionnaire fetch
   ne doit jamais résoudre respondWith avec undefined ni une promesse
   rejetée. Chaque branche aboutit à une vraie Response : réseau, sinon
   cache, sinon repli explicite (shell ou page hors ligne pour les
   navigations, 504 pour les assets).

   Correctif v6 (page hors ligne servie à tort dans Safari iOS alors
   que l'appareil était en ligne) : en v5, le précache avalait les
   échecs (Promise.allSettled) — un échec de cache.add("/") laissait le
   service worker actif sans shell — et la branche navigation n'avait
   qu'un seul essai réseau : un rejet transitoire de fetch(request)
   suffisait alors à servir la page hors ligne. En v6 :
   - le shell "/" est précaché avec retries et re-vérifié à
     l'activation (auto-réparation s'il manque) ;
   - la navigation réessaie le réseau avec une requête fraîche avant
     tout repli, et tente un fetch("/") explicite avant la page hors
     ligne, qui redevient un dernier recours réel. */
const CACHE_NAME = "core-pwa-v6";
const APP_SHELL = [
  "/",
  "/manifest.webmanifest",
  "/icon.svg",
  /* URLs versionnées telles que référencées par index.html : sans la
     query string, caches.match ne retrouverait jamais ces entrées. */
  "/premium.css?v=core-theme-20261207",
  "/core-refinement.css?v=20261207",
  "/profile.css?v=core-profile-readable-20261207",
  "/profile.js?v=core-profile-20261207",
  "/coaching.css?v=20261209-mobile",
  "/v2.css?v=20261209",
  "/v2.js?v=20261209",
  "/garmin.css?v=20261209",
  "/garmin-import.js?v=20261209",
  "/v3.css?v=20261209-v3",
  "/freddy-sync.js?v=20261209-v3"
];

/* Ajoute le shell "/" au cache avec retries : sans lui, tout échec
   réseau de navigation débouche sur la page hors ligne. Renvoie true
   si le shell est présent à la fin. */
async function ensureShell(cache) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await cache.add("/");
      return true;
    } catch (e) {
      /* échec transitoire possible (réseau, Safari) : on réessaie */
    }
  }
  return !!(await cache.match("/").catch(() => undefined));
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (cache) => {
        /* Le shell d'abord, avec retries ; les autres assets restent
           en allSettled (un asset manquant ne doit pas bloquer
           l'installation, la branche assets répond 504 proprement). */
        await ensureShell(cache);
        await Promise.allSettled(
          APP_SHELL.filter((url) => url !== "/").map((url) => cache.add(url))
        );
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith("core-pwa-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => caches.open(CACHE_NAME))
      .then((cache) => ensureShell(cache))
      .then(() => self.clients.claim())
  );
});

/* Page de repli si ni le réseau ni le cache ne peuvent servir la
   navigation (premier lancement hors ligne, cache purgé…). */
function offlinePage() {
  return new Response(
    "<!doctype html><html lang=\"fr\"><meta charset=\"utf-8\">" +
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">" +
    "<title>CORE — hors ligne</title>" +
    "<body style=\"font-family:system-ui,sans-serif;padding:2rem;text-align:center\">" +
    "<h1>CORE est hors ligne</h1>" +
    "<p>La connexion semble interrompue. Reconnecte-toi puis recharge la page : " +
    "tes données synchronisées restent sur cet appareil.</p>" +
    "<p><button onclick=\"location.reload()\">Recharger</button></p>",
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

/* Mise en cache protégée : réponses 200 même origine uniquement,
   clone avant put, erreurs absorbées (put rejette sur réponses
   redirigées, partielles ou opaques). */
function cachePut(event, key, response) {
  if (!response || response.status !== 200 || response.type !== "basic") return;
  const copy = response.clone();
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.put(key, copy))
      .catch(() => {})
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  /* Jamais de cache pour les API : Supabase, freddy et tout le hors-origine passent en direct. */
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/functions/") || url.pathname.startsWith("/rest/") || url.pathname.startsWith("/auth/")) return;

  if (request.mode === "navigate") {
    /* Network-first pour la page ; nouvel essai réseau, puis repli
       cache, puis page hors ligne en dernier recours.
       respondWith aboutit toujours à une Response. */
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        /* Seule la navigation du document principal met à jour le shell
           sous "/" (les iframes des modules ne doivent pas l'écraser). */
        if (request.destination === "document") cachePut(event, "/", response);
        return response;
      } catch (networkError) {
        /* Nouvel essai avec une requête fraîche : un rejet transitoire
           de fetch(request) (observé dans Safari iOS, notamment juste
           après une mise à jour du service worker) ne doit pas suffire
           à déclarer l'appareil hors ligne. cache:"reload" contourne
           aussi un éventuel état HTTP cache incohérent. */
        try {
          const retry = await fetch(request.url, { credentials: "same-origin", cache: "reload" });
          if (request.destination === "document") cachePut(event, "/", retry);
          return retry;
        } catch (retryError) {
          /* réseau réellement injoignable : replis ci-dessous */
        }
        const cachedPage = await caches.match(request, { ignoreSearch: true }).catch(() => undefined);
        if (cachedPage) return cachedPage;
        const shell = await caches.match("/").catch(() => undefined)
          || await caches.match("/index.html").catch(() => undefined);
        if (shell) return shell;
        /* Dernier essai réseau explicite sur la racine avant de
           conclure au hors ligne (le shell a pu être purgé par le
           navigateur alors que le réseau répond). */
        try {
          const root = await fetch("/", { credentials: "same-origin", cache: "reload" });
          if (root && root.ok) {
            cachePut(event, "/", root);
            return root;
          }
        } catch (rootError) {
          /* hors ligne confirmé */
        }
        return offlinePage();
      }
    })());
    return;
  }

  /* Assets : stale-while-revalidate. Sans cache et sans réseau,
     répondre 504 plutôt que laisser respondWith sans réponse
     (ERR_FAILED). */
  event.respondWith((async () => {
    /* ignoreSearch en filet de sécurité : les assets sont référencés
       avec des query strings de version (?v=…), le précache doit
       pouvoir répondre même si la version change. */
    const cached = await caches.match(request).catch(() => undefined)
      || await caches.match(request, { ignoreSearch: true }).catch(() => undefined);
    const network = fetch(request).then((response) => {
      cachePut(event, request, response);
      return response;
    }).catch(() => undefined);
    if (cached) {
      event.waitUntil(network.catch(() => {}));
      return cached;
    }
    const fresh = await network;
    if (fresh) return fresh;
    return new Response("", { status: 504, statusText: "Hors ligne" });
  })());
});
