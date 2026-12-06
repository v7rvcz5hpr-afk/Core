# CORE — migration vers une seule application

## État vérifié de la branche

La branche `feat/core-unified-navigation` contient le shell CORE, la navigation principale et des liens plein écran vers FORGE et SILLAGE. Aucun `iframe` n'est présent dans les trois pages d'entrée vérifiées.

**Important :** les modules sont encore deux pages HTML autonomes sous le même déploiement Vercel. Elles partagent le domaine et une navigation, mais elles ne sont pas encore une seule application SPA. Le présent document décrit la migration à faire ; il ne prétend pas qu'elle est terminée.

## Inventaire statique réalisé

### Pages et scripts
- Page FORGE : `imports/forge-sillage-public-backup/forge-sillage/index.html`, environ 432 KB, 54 balises script, 24 feuilles de style référencées.
- Page SILLAGE : `imports/forge-sillage-public-backup/forge-sillage/sillage/index.html`, environ 86 KB, 50 balises script, 25 feuilles de style référencées.
- Le dépôt contient 55 fichiers JavaScript sous le dossier des modules, dont plusieurs gros fichiers historiques : `strength.js` (~256 KB), `local-coach.js` (~168 KB), `sillage/plan.js` (~61 KB) et `sillage/app.js` (~27 KB).
- Les deux pages réutilisent des scripts et styles (bilan, mobile-sheet, training-tools, carnet-review, field, insights, duo-clean, premium styles). Les scripts globaux et feuilles de style en cascade ne peuvent pas être collés ensemble sans isolation et tests.
- Aucune ID HTML dupliquée n'a été détectée dans chacune des deux pages séparément. Cela ne garantit pas l'absence de collisions une fois réunies.

### Stockage local — inventaire partiel

Les clés suivantes ont été trouvées par recherche statique dans les pages et les principaux scripts :

- FORGE : `forge-v2-2026`, `forge-ui-v2-2026`, `forge23-model`, `hybrid-chat-v1`, `hybrid-coach-context-v3`, `hybrid-coach-context-v2`.
- FORGE / force et outils duo : `duo-coach-hub-v1`, `duo-win-force-*`, `duo-coach-line-v3-*`.
- SILLAGE : `sillage-v1`, `duo-win-course-*`, `sillage-pins-v1`.
- Certains scripts construisent des clés dynamiquement à partir de variables. L'inventaire ci-dessus est donc **partiel**, pas un schéma exhaustif des données.

Les données historiques ne doivent pas être supprimées, renommées ou réécrites avant d'avoir identifié leur structure, réalisé une sauvegarde et vérifié la restauration.

## Architecture cible

1. **Un seul shell CORE** : header, navigation Aujourd’hui / Entraînement / Coach / Progression / Profil et gestion des routes.
2. **Routes internes** : vues FORGE et SILLAGE montées dans la zone principale de CORE, sans iframe et sans second shell.
3. **Modules isolés** : extraire progressivement les fonctions en composants/modules, avec CSS et événements scoped ; éviter de charger simultanément les scripts historiques globaux.
4. **Adaptateur de compatibilité** : lecture des clés legacy, mapping documenté, copie vers le nouveau modèle seulement après sauvegarde et contrôle de parité. Garder les anciennes clés en lecture seule pendant la période de validation.
5. **Données communes** : connecter les modules à une couche d'accès unique Supabase et définir les sources de vérité (activité, séance planifiée, check-in, métriques Garmin, objectifs). Ne pas créer de doublons d'activités.
6. **Validation** : comparer les comptes et contenus des historiques avant/après, tester les actions d'entraînement et les imports, puis vérifier sur iPhone et desktop avant toute suppression legacy.

## Ordre de réalisation recommandé

### Étape A — terminée dans la branche
- Shell et navigation CORE.
- Accès plein écran sans iframe.
- Authentification et tableau de bord coach-hub dans CORE.
- Première correction de l'onglet Coach et affichage honnête des états.

### Étape B — en cours
- Cartographier les fonctions et dépendances des modules.
- Documenter les clés de stockage et leur structure.
- Définir les routes internes et les composants partagés.

### Étape C — prochaine implémentation
- Extraire une première fonctionnalité FORGE limitée (séances/force) en module monté par CORE.
- Faire lire les données legacy sans les modifier.
- Comparer les résultats à la page historique, puis migrer SILLAGE sur le même modèle.

### Étape D — finalisation
- Agréger Progression, connecter le moteur de coaching, tester le flux OTP/check-in, configurer le domaine final, puis publier après preview validée.

## Critères de livraison

- Une seule page applicative et un seul shell visible ; aucun iframe et aucune navigation imbriquée.
- Les onglets et URL restent cohérents lors des changements de module.
- Aucun historique perdu ou dupliqué ; migration réversible et documentée.
- Aucun chiffre de démonstration dans les données personnelles.
- Build, tests de routes et vérification mobile réalisés ; les tests non effectués restent explicitement signalés.

## Détail du schéma legacy confirmé (lecture statique)

Les structures ci-dessous sont celles observées dans les principaux scripts consultés ; elles ne constituent pas encore un schéma exhaustif de toutes les clés dynamiques.

### FORGE
- `forge-v2-2026` : objet principal `DB`. Le code initialise notamment `sessions`, `drafts`, `weight`, `notes`, `program` et `flex`. `program` contient des paramètres de durée, objectifs et préférences de circuit ; `flex` contient au moins `modes`, `records` et `goals`. Les séances réalisées sont stockées dans `DB.sessions`, avec des items et métadonnées de réalisation.
- `forge-ui-v2-2026` : préférences d’interface, dont `week`, `session`, `duration` et `venue`. Cette clé ne doit pas être confondue avec les données d’entraînement.
- `duo-win-force-<id>` : texte de victoire et horodatage associé à une séance.
- `duo-coach-hub-v1` : données journalières de check-in, notamment douleur (champ `pain` dans les données date-indexées).
- `forge23-model` : choix du modèle local (valeurs `lite`, `pro`, `ultra`).
- `hybrid-chat-v1` : historique de conversation local.
- `hybrid-coach-context-v2/v3` : contexte/préférences du coach local.

### SILLAGE
- `sillage-v1` : objet principal du carnet. Les scripts consultés utilisent notamment `edits`, `logs`, `links` et `program`; le plan contient aussi `calendar` et `readiness`. Les activités importées et les séances modifiées sont dans `logs` et `edits`.
- `sillage-pins-v1` : fiches épinglées/offline, avec données descriptives de séance.
- `duo-win-course-<id>` : texte de victoire et horodatage d’une séance course.

Le code de SILLAGE et plusieurs fonctions de FORGE lisent/écrivent la clé `sillage-v1` commune. Toute migration doit donc préserver les échanges entre modules, pas seulement les données d’une page isolée.

### Conséquence technique
Le premier adaptateur doit lire les objets existants sans les réinitialiser, normaliser uniquement à la lecture, puis exposer une interface versionnée. La copie vers une nouvelle structure doit être idempotente, accompagnée d’un export/backup, et validée par comparaison des nombres de séances, activités, dates, logs et liens avant d’autoriser toute écriture dans le nouveau format.
