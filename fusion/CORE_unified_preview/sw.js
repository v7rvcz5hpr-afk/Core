/* CORE — service worker v10 (minimal, déterministe).

   Pourquoi la v10 est minimale : les versions v6 à v9 ont chacune cassé
   la navigation d'une façon différente (v6 : ERR_FAILED à chaque
   navigation répétée ; v7 : page hors ligne servie en permanence ;
   v8 : installation bloquée en transition depuis la v7 ; v9 : page
   hors ligne servie à chaque navigation malgré un gestionnaire fetch
   relu et vérifié). Toute interception de navigation par le service
   worker s'est révélée être le risque. La v10 supprime donc cette
   interception : aucun gestionnaire fetch, aucun précache. Les
   navigations et les assets partent directement au réseau, et le
   chargement en ligne est garanti.

   Rôle de la v10 :
   - s'installer immédiatement (skipWaiting synchrone) ;
   - prendre le contrôle des pages ouvertes (clients.claim) ;
   - supprimer tous les anciens caches « core-pwa-* » ;
   - si un ancien cache a été supprimé (mise à niveau depuis une
     version cassée), recharger chaque page ouverte pour la débloquer.
     En installation fraîche, aucun cache n'existe : aucun rechargement,
     aucune boucle possible.

   Le mode hors ligne est sacrifié temporairement : un site qui charge
   vaut mieux qu'un hors-ligne cassé. Sa réintroduction fera l'objet
   d'une demande séparée, après diagnostic de la console du service
   worker. */

const CACHE_PREFIX = "core-pwa-";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.allSettled([
      self.clients.claim(),
      (async () => {
        let deletedAny = false;
        try {
          const names = await caches.keys();
          const stale = names.filter((name) => name.startsWith(CACHE_PREFIX));
          const results = await Promise.allSettled(stale.map((name) => caches.delete(name)));
          deletedAny = results.some((r) => r.status === "fulfilled" && r.value === true);
        } catch (err) {
          console.warn("[CORE SW v10] nettoyage des caches impossible :", err);
        }
        if (!deletedAny) return;
        let clients = [];
        try {
          clients = await self.clients.matchAll({ type: "window" });
        } catch (err) {
          console.warn("[CORE SW v10] liste des clients impossible :", err);
          return;
        }
        for (const client of clients) {
          try {
            await client.navigate(client.url);
          } catch (err) {
            console.warn("[CORE SW v10] rechargement d'un client impossible :", err);
          }
        }
      })(),
    ])
  );
});

/* Aucun gestionnaire fetch : le réseau sert tout, sans interception. */
