/* CORE — service worker v9.
   App shell en cache pour un démarrage instantané et un mode hors ligne
   lisible ; les données synchronisées/importées vivent en localStorage
   et restent affichées sans réseau.

   Correctif v9 (transition v7 → v8 bloquée : la v8, parfaite en
   installation propre, ne s'activait jamais sur les origines déjà
   contrôlées par la v7, qui continuait de servir sa page « CORE —
   hors ligne » à chaque navigation) : l'installation v8 effectuait
   tout le précache séquentiel en await dans install, avec
   skipWaiting() seulement après la boucle. En transition, ces fetch
   d'installation traversent l'ancien SW défaillant : install ne se
   termine pas, la nouvelle version n'active jamais. En v9,
   l'installation ne contient RIEN qui puisse échouer ou traîner :
   skipWaiting() immédiat et synchrone, aucun fetch, aucun await.
   Le précache, le nettoyage des anciens caches et le déblocage des
   clients existants (navigate vers leur propre URL, pour que les
   pages figées sur l'écran hors ligne de la v7 se rechargent sous
   la v9) se font dans activate, en Promise.allSettled : aucun
   échec partiel ne peut empêcher l'activation.

   Correctif v8 conservé (la v7 servait « CORE — hors ligne » à
   chaque navigation, en ligne comme hors ligne, alors que le CDN
   répondait 200) : deux causes corrigées.
   1. waitUntil tardif : en v7, cachePut() appelait event.waitUntil()
      APRÈS un await (fetch en navigation, caches.match en asset).
      Le gestionnaire fetch avait déjà rendu la main : Chrome lève
      InvalidStateError, l'exception basculait la navigation dans le
      catch, qui servait le repli hors ligne. En v8, tout waitUntil
      est enregistré de façon SYNCHRONE dans le gestionnaire fetch,
      avant tout await, et aucune écriture cache ne peut lever dans
      le chemin de réponse (try/catch isolé, réponses reconstruites).
   2. Shell absent du cache : le précache v7 utilisait cache.add()
      en Promise.allSettled, échecs silencieux. En v8, le shell est
      récupéré par fetch puis stocké par cache.put() d'une réponse
      reconstruite (statut 200, en-têtes nettoyés), sous "/" et
      "/index.html", avec journalisation des échecs en console.

   Stratégie navigation : réseau d'abord. La réponse réseau est
   renvoyée telle quelle, sans traitement post-fetch risqué ; la mise
   à jour du shell se fait hors chemin critique, via un waitUntil
   synchrone. Le shell précaché n'est servi qu'en cas d'échec réseau
   réel, puis la page hors ligne en dernier recours. respondWith
   reçoit toujours une vraie Response : jamais undefined, jamais de
   promesse rejetée, jamais de réponse opaqueredirect (les réponses
   redirigées sont converties en Response.redirect explicite, acquis
   v7 conservé).

   Assets : stale-while-revalidate conservé, isolé de la même façon
   (waitUntil synchrone, écritures cache protégées). Sans cache et
   sans réseau : 504 explicite.

   v6 : ajout de coach-context.js (contexte Coach Supabase direct) au
   précache et versions d'assets alignées sur index.html. */
const CACHE_NAME = "core-pwa-v9";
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

/* En-têtes sûrs pour une réponse reconstruite : le corps lu via
   arrayBuffer() est décodé, donc content-encoding et content-length
   d'origine ne doivent pas être recopiés. */
function cleanHeaders(headers) {
  const out = new Headers();
  headers.forEach((value, name) => {
    const key = name.toLowerCase();
    if (key === "content-encoding" || key === "content-length") return;
    out.set(name, value);
  });
  return out;
}

/* Réponse neuve, statut 200, corps copié : sûre à stocker même si la
   réponse d'origine est redirigée ou partiellement consommée. */
async function rebuildResponse(response) {
  const body = await response.arrayBuffer();
  return new Response(body, { status: 200, headers: cleanHeaders(response.headers) });
}

/* Écriture cache totalement isolée : ne lève jamais, journalise. */
async function safeCachePut(key, response) {
  try {
    if (!response || response.status !== 200 || response.redirected) return;
    const cache = await caches.open(CACHE_NAME);
    await cache.put(key, await rebuildResponse(response));
  } catch (error) {
    console.warn("[CORE SW v9] écriture cache échouée pour", String(key), error);
  }
}

/* Précache en arrière-plan, appelé depuis activate (jamais depuis
   install) : chaque URL est isolée, les échecs sont journalisés et
   n'empêchent ni l'activation ni les autres URLs. */
async function precacheShell() {
  const cache = await caches.open(CACHE_NAME);
  for (const url of APP_SHELL) {
    try {
      const response = await fetch(url, { credentials: "same-origin" });
      if (!response.ok) {
        console.warn("[CORE SW v9] précache refusé (statut " + response.status + ") pour", url);
        continue;
      }
      const body = await response.arrayBuffer();
      const headers = cleanHeaders(response.headers);
      const make = () => new Response(body.slice(0), { status: 200, headers });
      await cache.put(url, make());
      if (url === "/") await cache.put("/index.html", make());
    } catch (error) {
      console.warn("[CORE SW v9] précache échoué pour", url, error);
    }
  }
}

/* Déblocage des clients existants : une page figée sur l'écran hors
   ligne d'une ancienne version ne contient aucun script capable de
   se recharger utilement. Après claim(), on recharge chaque client
   fenêtre contrôlé vers sa propre URL : la navigation repart sous
   la v9, réseau d'abord. navigate() peut échouer (client non
   contrôlé, URL non navigable) : chaque échec est ignoré. */
async function unblockClients() {
  const clients = await self.clients.matchAll({ type: "window" });
  await Promise.allSettled(clients.map(async (client) => {
    try {
      await client.navigate(client.url);
    } catch (error) {
      console.warn("[CORE SW v9] navigate de déblocage ignoré pour", client.url, error);
    }
  }));
}

self.addEventListener("install", (event) => {
  /* Première ligne, synchrone, inconditionnel : l'installation ne
     fait aucun fetch, aucun await, rien qui puisse échouer ou
     traîner derrière l'ancien SW. L'activation suit immédiatement ;
     tout le travail réel est dans activate. */
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(Promise.allSettled([
    self.clients.claim(),
    caches.keys().then((keys) => Promise.allSettled(
      keys.filter((key) => key.startsWith("core-pwa-") && key !== CACHE_NAME)
        .map((key) => caches.delete(key))
    )),
    precacheShell(),
    unblockClients()
  ]));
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

/* Navigation : réseau d'abord, sans rejouer la requête de navigation
   (redirect: "manual" hérité produirait une opaqueredirect refusée).
   La réponse réseau part telle quelle ; la copie destinée au shell
   est clonée ici, de façon synchrone avant le retour, et stockée par
   le waitUntil synchrone du gestionnaire fetch. Le shell précaché
   n'est servi qu'en cas d'échec réseau réel. */
async function handleNavigation(event) {
  const request = event.request;
  let response;
  try {
    response = await fetch(request.url, {
      redirect: "follow",
      credentials: "same-origin"
    });
  } catch (networkError) {
    const cachedPage = await caches.match(request, { ignoreSearch: true }).catch(() => undefined);
    if (cachedPage) return cachedPage;
    const shell = await caches.match("/").catch(() => undefined)
      || await caches.match("/index.html").catch(() => undefined);
    if (shell) return shell;
    return offlinePage();
  }
  if (response.type === "opaqueredirect" || response.redirected || response.status === 0) {
    return Response.redirect(response.url || request.url, 302);
  }
  /* Seule la navigation du document principal met à jour le shell
     sous "/" (les iframes des modules ne doivent pas l'écraser).
     Le clone est synchrone ; l'écriture aura lieu hors chemin
     critique, via le waitUntil enregistré par le gestionnaire. */
  if (request.destination === "document") {
    try { event.__shellCopy = response.clone(); } catch (error) { /* clone impossible : on renonce au rafraîchissement, pas à la réponse */ }
  }
  return response;
}

/* Assets : stale-while-revalidate. La promesse réseau est exposée via
   event.__background pour que le waitUntil synchrone du gestionnaire
   la maintienne en vie sans jamais appeler waitUntil après un await.
   Sans cache et sans réseau : 504 explicite. */
async function handleAsset(event) {
  const request = event.request;
  const network = (async () => {
    try {
      const response = await fetch(request);
      if (response && response.status === 200 && !response.redirected) {
        try {
          const copy = response.clone();
          await safeCachePut(request, copy);
        } catch (error) { /* écriture impossible : la réponse réseau reste servie */ }
      }
      return response;
    } catch (error) {
      return undefined;
    }
  })();
  event.__background = network;
  const cached = await caches.match(request).catch(() => undefined)
    || await caches.match(request, { ignoreSearch: true }).catch(() => undefined);
  if (cached) return cached;
  const fresh = await network;
  if (fresh) return fresh;
  return new Response("", { status: 504, statusText: "Hors ligne" });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  /* Jamais de cache pour les API : Supabase et tout le hors-origine passent en direct. */
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/functions/") || url.pathname.startsWith("/rest/") || url.pathname.startsWith("/auth/")) return;

  if (request.mode === "navigate") {
    /* waitUntil enregistré SYNCHRONEMENT, avant tout await : il
       maintient le SW en vie le temps de stocker la copie du shell,
       sans jamais pouvoir lever dans le chemin de réponse. */
    const responsePromise = handleNavigation(event).catch(() => offlinePage());
    event.respondWith(responsePromise);
    event.waitUntil(responsePromise.then(async () => {
      if (event.__shellCopy) {
        await safeCachePut("/", event.__shellCopy);
        try {
          const cache = await caches.open(CACHE_NAME);
          const shell = await cache.match("/");
          if (shell) await cache.put("/index.html", await rebuildResponse(shell));
        } catch (error) { /* miroir /index.html best-effort */ }
      }
    }).catch(() => {}));
    return;
  }

  const assetPromise = handleAsset(event).catch(
    () => new Response("", { status: 504, statusText: "Hors ligne" })
  );
  event.respondWith(assetPromise);
  /* waitUntil synchrone : attend aussi la revalidation réseau
     (event.__background, assignée pendant handleAsset). */
  event.waitUntil(assetPromise.then(() => event.__background).catch(() => {}));
});
