/* CORE — service worker v7.
   App shell en cache pour un démarrage instantané et un mode hors ligne
   lisible ; les données synchronisées/importées vivent en localStorage
   et restent affichées sans réseau.

   Correctif v7 (ERR_FAILED dès que le SW contrôle la page) : en v6, la
   branche navigation renvoyait telle quelle la réponse de
   fetch(request). Une requête de navigation a redirect: "manual" : si
   le serveur répond par une redirection (ou une réponse opaqueredirect),
   Chrome rejette la navigation entière (ERR_FAILED, « Ce site est
   inaccessible ») alors que le serveur est sain. La v7 ne rejoue plus
   la requête de navigation : elle demande l'URL en redirect: "follow",
   transforme toute réponse redirigée en Response.redirect explicite,
   et ne sert le shell précaché qu'en cas d'échec réseau (hors ligne).
   respondWith reçoit toujours une vraie Response : jamais undefined,
   jamais de promesse rejetée, jamais de réponse opaqueredirect.

   Correctif v5 conservé : chaque branche du gestionnaire fetch aboutit
   à une vraie Response (réseau, sinon cache, sinon repli explicite :
   shell ou page hors ligne pour les navigations, 504 pour les assets).

   v6 : ajout de coach-context.js (contexte Coach Supabase direct) au
   précache et versions d'assets alignées sur index.html. */
const CACHE_NAME = "core-pwa-v7";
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
  if (!response || response.status !== 200 || response.type !== "basic" || response.redirected) return;
  const copy = response.clone();
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.put(key, copy))
      .catch(() => {})
  );
}

/* Navigation : réseau d'abord, sans rejouer la requête de navigation.
   fetch(request) hériterait de redirect: "manual" et pourrait produire
   une réponse opaqueredirect que Chrome refuse pour une navigation.
   On demande donc l'URL en redirect: "follow" ; si la réponse finale
   est redirigée, on la convertit en redirection explicite vers l'URL
   finale, ce que le navigateur accepte. Hors ligne : shell précaché,
   sinon page hors ligne. Toute issue est une vraie Response. */
async function handleNavigation(event) {
  const request = event.request;
  try {
    const response = await fetch(request.url, {
      redirect: "follow",
      credentials: "same-origin"
    });
    if (response.type === "opaqueredirect" || response.redirected || response.status === 0) {
      return Response.redirect(response.url || request.url, 302);
    }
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
}

/* Assets : stale-while-revalidate. Sans cache et sans réseau,
   répondre 504 plutôt que laisser respondWith sans réponse
   (ERR_FAILED). */
async function handleAsset(event) {
  const request = event.request;
  try {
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
  } catch (error) {
    return new Response("", { status: 504, statusText: "Hors ligne" });
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  /* Jamais de cache pour les API : Supabase et tout le hors-origine passent en direct. */
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/functions/") || url.pathname.startsWith("/rest/") || url.pathname.startsWith("/auth/")) return;

  if (request.mode === "navigate") {
    /* Dernier filet : même une erreur inattendue aboutit à la page
       hors ligne, jamais à un respondWith rejeté. */
    event.respondWith(handleNavigation(event).catch(() => offlinePage()));
    return;
  }

  event.respondWith(handleAsset(event));
});
