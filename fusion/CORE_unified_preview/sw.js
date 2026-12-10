/* CORE — service worker v6.
   App shell en cache pour un démarrage instantané et un mode hors ligne
   lisible ; les données synchronisées/importées vivent en localStorage
   et restent affichées sans réseau.

   Correctif v5 (ERR_FAILED en navigation répétée) : le gestionnaire fetch
   ne doit jamais résoudre respondWith avec undefined ni une promesse
   rejetée. En v4, la branche assets (stale-while-revalidate) résolvait
   `cached` — donc undefined — quand le réseau échouait sans entrée en
   cache (assets des modules non précachés), ce que le navigateur traduit
   par ERR_FAILED. Chaque branche aboutit désormais à une vraie Response :
   réseau, sinon cache, sinon repli explicite (shell ou page hors ligne
   pour les navigations, 504 pour les assets).

   v6 : ajout de coach-context.js (contexte Coach Supabase direct) au
   précache et versions d'assets alignées sur index.html. */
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
  "/coach-context.js?v=20261210-coach1",
  "/freddy-sync.js?v=20261210-coach1"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(APP_SHELL.map((url) => cache.add(url))))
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
  /* Jamais de cache pour les API : Supabase et tout le hors-origine passent en direct. */
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/functions/") || url.pathname.startsWith("/rest/") || url.pathname.startsWith("/auth/")) return;

  if (request.mode === "navigate") {
    /* Network-first pour la page ; repli cache puis page hors ligne.
       respondWith aboutit toujours à une Response. */
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        /* Seule la navigation du document principal met à jour le shell
           sous "/" (les iframes des modules ne doivent pas l'écraser). */
        if (request.destination === "document") cachePut(event, "/", response);
        return response;
      } catch (networkError) {
        const cachedPage = await caches.match(request, { ignoreSearch: true }).catch(() => undefined);
        if (cachedPage) return cachedPage;
        const shell = await caches.match("/").catch(() => undefined);
        if (shell) return shell;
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
