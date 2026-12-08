# CORE — chantier de fusion FORGE × SILLAGE

## État de départ audité

Référence du chantier : branche `feature/core-forge-sillage-route-unification-20261207`, issue de `main`. Aucun déploiement n'est autorisé dans ce chantier.

### Routes et modules

- CORE expose cinq vues dans `index.html` : Aujourd'hui, Séances, Progression, Coach et Profil, via `?view=`.
- FORGE et SILLAGE sont déjà ouverts dans un overlay `iframe` depuis la vue Séances et depuis Profil. Le shell synchronise le thème clair/sombre et ferme l'overlay avec retour au déclencheur.
- Entrées historiques repérées dans la copie publique : FORGE `/`, SILLAGE `/sillage/`, Récupération `/recovery/`, Coach Hub `/coach-hub/`, plus les pages `/sillage/fiches.html` et `/sillage/superhalfs.html`.
- Des liens internes pointent encore vers l'ancien domaine `forge-musculation-dylan.vercel.app`. Le Hub `forge-sillage-hub.vercel.app` est une application séparée : ses données/serveur ne sont pas inclus dans la copie de sauvegarde.
- La copie de ressources comporte 130 fichiers suivis sous le dossier FORGE/SILLAGE, dont de nombreux scripts et styles historiques. Le manifeste de sauvegarde répertorie 133 ressources publiques récupérées, mais précise qu'il ne contient ni API privée, ni données utilisateur locales, ni données serveur du Hub.

### Problème de chargement constaté

Les pages archivées chargent de nombreux fichiers par des URL absolues à la racine (`/strength.js`, `/sillage/plan.js`, `/recovery/`, etc.). Or elles sont servies sous `/imports/forge-sillage-public-backup/forge-sillage/`. Sans compatibilité de routes, les URL absolues peuvent atteindre la racine CORE et non les ressources archivées.

La première tranche ajoute donc une carte explicite de routes et un routage du service worker limité aux clients iframe imbriqués. La navigation racine du navigateur reste CORE. Le routage ne touche pas les réponses Supabase.

## Sources de données observées

### CORE

- Authentification Supabase JS avec compte e-mail vérifié.
- `coach-hub` Edge Function : snapshot privé et check-in. Le snapshot annonce `refresh_source: stored_garmin_import` et `live_garmin_refresh: false` : les métriques sont issues d'un import stocké, pas d'une lecture Garmin en direct.
- `coach-ai` Edge Function : conversation du Coach IA.
- `core-theme` et `core_progression_goals` : stockage local CORE.
- Les objectifs de progression CORE sont locaux à l'appareil/origine et ne sont pas encore reliés à un modèle commun FORGE/SILLAGE.

### FORGE / SILLAGE historiques

- Données d'entraînement et réglages stockés dans `localStorage`, notamment `forge-v2-2026`, `forge-ui-v2-2026`, `sillage-v1`, `sillage-pins-v1`, `duo-coach-hub-v1`, et les préfixes `duo-win-force-`, `duo-win-course-`, `duo-coach-line-v3-`.
- Des modules récents ajoutent aussi `training-page-hybrid-goals-v1`, `training-page-weekly20-v1` et le préfixe `training-page-hybrid-checkin-`. La liste d'export CORE actuelle ne les inclut pas encore : le recensement de clés doit être complété avant migration.
- Les clés `localStorage` sont isolées par origine et appareil. Les données présentes sur un autre domaine Vercel ne sont pas lisibles automatiquement depuis CORE ; elles nécessitent un export/import ou un parcours de migration sur la même origine.
- Les imports Garmin historiques ne constituent pas une synchronisation live. Il faut distinguer activité importée, séance planifiée, séance réalisée et résultat/record déclaré.

### Services serveur repérés

- `coach-hub` : appelé par CORE.
- `coach-ai` : appelé par CORE.
- `coach-dashboard` : présent dans le dépôt, mais aucun appel n'a été trouvé dans le `index.html` CORE audité.
- `diary` : Edge Function et RPC `coach_diary_sync` présents. Le RPC stocke des enregistrements versionnés `{t,v}` dans `coach_private.diary_sync_records`, avec merge par timestamp. Aucun appel à l'Edge Function `diary` n'a été trouvé dans l'index CORE actuel. Il s'agit d'une base possible pour la synchronisation, pas d'une migration déjà opérationnelle.
- Les définitions complètes des RPC de snapshot ne sont pas présentes dans ce dépôt ; les vérifier côté Supabase avant de modifier le contrat de données.

## Tranche 1 livrée dans cette branche

1. `legacy-module-route-map.json` : carte de routes, ressources statiques, alias historiques et inventaire initial des namespaces de stockage.
2. `sw.js` : route les chemins historiques uniquement pour un client iframe imbriqué, en laissant les chemins de premier niveau à CORE.
3. `index.html` : accepte un chemin interne sûr depuis le module, met à jour le module actif lors de la navigation et intercepte les liens vers l'ancien domaine FORGE pour les ramener dans CORE.

## Plan de fusion complet

### Phase A — compatibilité et navigation
- Valider les chemins archivés dans Preview, y compris les ressources CSS/JS et les pages récupération/coach hub.
- Tester les liens internes, paramètres de query, retour, fermeture overlay, thème, historique du navigateur et navigation directe.
- Conserver les anciens alias et les pages autonomes jusqu'à validation.

### Phase B — inventaire et sauvegarde des données
- Première tranche ajoutée : export local étendu aux clés CORE et aux namespaces de la fondation hybride identifiés dans le dépôt.
- Vue Entraînement : résumé en lecture seule des archives FORGE/SILLAGE détectées sur l'origine courante (séances terminées, logs course, séances marquées réalisées, objectifs locaux), clairement séparé des volumes CORE pour éviter le double comptage.
- Restauration locale préparée avec validation du format, aperçu du nombre de clés, filtre par whitelist et bouton explicite d'application.
- Restauration strictement non destructive : seules les clés absentes sont ajoutées ; clés identiques ignorées ; conflits existants conservés ; payloads bruts localStorage exportés/restaurés ; aucune clé source supprimée.
- Les tokens Supabase/Auth sont exclus par motif et les clés hors whitelist rejetées.
- État lors de l'audit initial : la sauvegarde/restauration était locale à l'origine et au fichier, sans synchronisation entre appareils. Voir « État courant — liaison cloud manuelle » en fin de document pour l'avancement ultérieur.
- À tester sur une copie de données : round-trip, dates, séances réalisées, logs, records, plans et notes.

### Phase C — modèle de données unifié
- Définir un contrat commun pour `planned_workouts`, `activities`, `daily_checkins`, `personal_records`, `goals` et `source_provenance`.
- Garder les données brutes historiques et les références d'origine ; normaliser dans des tables/lectures dérivées, sans écraser les statuts legacy (`completed`, `superseded`, `conditional_option`, etc.).
- Connecter le carnet local au RPC diary uniquement après validation du format `{t,v}`, de l'authentification, des limites et de la politique de conflits.
- Harmoniser les sources Garmin et les imports manuels avec des dates, unités et provenance explicites.

### Phase D — parcours et composants communs
- Unifier le jour, l'entraînement, le détail d'une séance, les records, objectifs, calendrier, check-in et coach.
- Réutiliser les composants CORE pour les contrôles et les états, tout en conservant les fonctionnalités spécifiques à FORGE et SILLAGE.
- Passer progressivement de l'overlay iframe aux vues intégrées seulement quand les routes, données et tests sont validés.

### Phase E — retrait éventuel des doublons
- Ne retirer aucun ancien module, route ou stockage avant sauvegarde vérifiée, couverture de liens, tests de régression et accord explicite.
- Déploiement séparé, uniquement après revue et autorisation.

## Critères d'acceptation avant déploiement

- Toutes les routes historiques importantes fonctionnent ou affichent une redirection explicite.
- Les ressources de chaque module sont servies depuis la copie CORE, pas depuis une racine incorrecte ni un ancien domaine.
- L'import/export conserve 100 % des clés sélectionnées et permet un rollback.
- Les données planifiées, réalisées, importées et déclarées restent distinctes.
- Tests mobile iOS, desktop, thème clair/sombre, session expirée, offline, retour navigateur et navigation directe réussis.
- Aucune migration destructive, aucun déploiement automatique.


## Étape suivante — traçabilité avant réconciliation

CORE affiche désormais dans l'onglet Entraînement un inventaire en lecture seule des données reçues par le snapshot : activités, séances/plannings, relevés Garmin, check-in et horodatage de réponse. Pour les activités, le contrôle compte les occurrences d'identifiants répétés et les lignes sans identifiant stable exploitable.

- Un identifiant répété est un **signal à vérifier**, pas une preuve de doublon.
- Aucun enregistrement n'est fusionné, supprimé ou réécrit par cet inventaire.
- Les sources sont décrites comme « reçues par CORE » tant que le payload ne fournit pas une provenance vérifiable.
- La réconciliation canonique reste une étape séparée : elle devra conserver l'identifiant source, le type de source, l'horodatage, le statut et le payload d'origine, avec une règle de déduplication testée avant toute écriture.

Validation effectuée sur cette étape : les scripts inline de la page ont passé un contrôle de syntaxe JavaScript via le constructeur de fonction ; la comparaison de branche indique 16 commits devant main, 0 derrière. Aucun test visuel sur iPhone, test de restauration sur appareil ni test de bout en bout Supabase n'a été exécuté ici.


## Étape suivante — aperçu local de normalisation (simulation)

Un bouton « Préparer l’aperçu de fusion » dans l’archive locale génère, en mémoire et à la demande, des candidats normalisés à partir des structures historiques connues :
- FORGE : séances de renforcement marquées terminées, avec date de réalisation, durée disponible et nombre d’exercices ;
- SILLAGE : activités de course enregistrées dans `logs` ;
- SILLAGE : séances de planning explicitement marquées « Réalisée » avec date de réalisation.

La simulation distingue les types `strength_session`, `running_activity` et `planned_session_completed`. Elle affiche un résumé par namespace et quelques exemples récents. Les lignes sans date exploitable sont exclues de l’aperçu, mais restent dans les archives brutes. Les mesures manquantes restent nulles, jamais estimées.

**Aucune écriture** : cet aperçu ne modifie pas `localStorage`, n’appelle pas Supabase, ne fusionne pas les courses Garmin avec les courses manuelles et ne supprime rien. Il s’agit d’une première préparation côté client, pas encore d’un modèle canonique serveur ni d’une migration multi-appareil.

## Étape suivante — export normalisé de l’aperçu (sans transfert)

L’aperçu local peut maintenant exporter, après clic explicite, un fichier JSON `CORE-legacy-unification-preview-v1` contenant uniquement les candidats dont la date est exploitable et les champs normalisés (pas le payload brut complet). Chaque candidat reçoit un identifiant déterministe fondé sur son namespace et sa clé source, ainsi que la version `CORE-legacy-normalized-v1`.

- Les champs numériques absents restent `null` et sont listés dans `missingFields`.
- Les dates calendaires SILLAGE sont vérifiées avant normalisation ; les candidats sans date valide sont exclus du fichier, sans suppression de l’archive.
- Des groupes ayant le même type, jour, distance et durée sont signalés comme **rapprochements possibles**. Ce n’est pas une déduplication et cela peut produire des faux rapprochements si des champs manquent.
- Le JSON inclut la date de génération, le nombre de candidats et les exclusions liées aux dates. Il ne contient pas les données brutes complètes.
- L’export crée un fichier côté navigateur à la demande. Il ne modifie pas `localStorage`, n’appelle aucune API et n’écrit pas dans Supabase.

Vérifications réalisées : les scripts inline de la page passent un contrôle de syntaxe JavaScript ; un test isolé avec données synthétiques a produit les trois types de candidats, vérifié les identifiants stables et confirmé que le payload brut est absent du JSON exporté. Reste à tester sur iPhone avec un fichier de sauvegarde copié et à faire une revue visuelle. Aucun test utilisateur réel ni déploiement n’est présumé.

## Étape suivante — modèle canonique de lecture CORE

CORE charge désormais `core-training-model.js` avant son script principal. Ce module fournit une normalisation pure commune aux données reçues par CORE :

- `running_activity` / `activity` pour les activités importées ;
- `planned_workout` pour les séances/plannings ;
- champs homogènes : `id`, `source`, `sourceKey`, `date`, `title`, `sport`, `distanceKm`, `durationMinutes`, `status`, `missingFields` ;
- dates invalides restent marquées comme absentes ; les vues qui exigent une date les écartent de l’affichage daté ;
- les statuts annulé/supprimé/remplacé sont exclus de la liste de planning, sans toucher à la source.

La vue Entraînement utilise maintenant ce modèle pour afficher les activités et l’agenda. Le modèle ne lit ni n’écrit `localStorage`, ne fait aucun appel réseau et n’accède pas à Supabase. Il ne fusionne pas encore les archives locales avec les activités serveur ; l’aperçu/export des archives reste distinct afin d’éviter le double comptage. Le fichier est ajouté au cache applicatif PWA.

Vérification isolée avec données synthétiques : activité de course normalisée à 10 km / 50 min, date impossible détectée, séance annulée filtrée, scripts inline et module JavaScript syntaxiquement valides. Ce contrôle n’est pas un test navigateur ou iPhone.

### Alignement des archives sur le schéma commun

L’aperçu FORGE/SILLAGE passe maintenant ses candidats par `CORETrainingModel.normalizeLegacyCandidate`. Le JSON exporté utilise le même `schemaVersion: core-training-record-v1` et les mêmes champs canoniques que les activités/plannings CORE : `id`, `source`, `sourceKey`, `recordType`, `date`, `title`, `sport`, `distanceKm`, `durationMinutes`, `status`, `missingFields`. Les données brutes restent uniquement en mémoire pendant l’aperçu et sont exclues de l’export.

Test synthétique de l’aperçu/export : 3 candidats FORGE/SILLAGE, 3 types conservés, schéma partagé confirmé, IDs stables, champs manquants présents, aucune donnée brute dans le JSON. Les scripts de la page et le service worker passent le contrôle syntaxique. Ce test n’utilise pas les données réelles de l’utilisateur.


## Revue de régression du modèle canonique

- Correction : les dates ISO avec heure sont désormais validées aussi sur leur partie calendrier. Par exemple, `2025-02-31T09:00:00Z` est rejetée au lieu d'être normalisée par le moteur de dates, tandis que le 29 février 2024 reste accepté.
- Ajout de `core-training-model.test.js`, un script de régression Node autonome couvrant le schéma, les activités, la durée convertie depuis les secondes, les dates calendaires, les statuts de planning et les champs manquants.
- Exécution directe de contrôles synthétiques dans l'environnement de travail : date impossible rejetée, jour bissextile valide accepté, activité de 10 km / 50 min et filtrage du planning annulé.
- Aucun test sur données personnelles, navigateur ou appareil réel n'a été exécuté.


## Tranche — chronologie d'entraînement commune (aperçu en lecture seule)

La vue Entraînement dispose maintenant d'un bouton pour prévisualiser une chronologie regroupant :
- les activités normalisées reçues dans le snapshot CORE ;
- les séances/plannings CORE normalisés ;
- les candidats FORGE/SILLAGE locaux normalisés par le même modèle.

La chronologie affiche date, type d'enregistrement, provenance, statut, distance et durée quand ces champs existent. Elle limite l'affichage aux 40 entrées les plus récentes pour rester lisible sur mobile. Les données serveur et archives locales sont volontairement affichées avec leur provenance distincte ; elles peuvent se recouper. Aucun dédoublonnage, calcul de progression à partir des archives, transfert, stockage ou écriture Supabase n'est effectué. La prévisualisation des archives doit être lancée à la demande ; elle ne se lance pas automatiquement.

Vérifications : 3 scripts inline de la page ont passé le contrôle de syntaxe JavaScript ; les points d'intégration et la feuille CSS sont présents. Ce contrôle statique ne remplace pas un test navigateur, iPhone ou avec des archives réelles.


## Tranche — accès clavier de l'overlay historique

L'ouverture des modules FORGE/SILLAGE dans CORE conserve maintenant le focus sur le bouton de retour, ferme aussi l'overlay en cliquant sur son arrière-plan, met à jour le titre accessible de l'iframe selon le module, et rend le header et le contenu principal CORE inertes tant que le dialogue est ouvert. La navigation Tab est cyclée dans les contrôles du dialogue et Échap ferme l'overlay ; le focus revient au déclencheur à la fermeture.

Vérification : scripts inline contrôlés syntaxiquement après modification. La navigation réelle au clavier, VoiceOver/iOS et le comportement de l'iframe doivent encore être vérifiés dans un navigateur.


## Première migration des parcours natifs CORE — 7 décembre 2026

La vue Séances dispose désormais de trois sous-parcours natifs : vue d'ensemble, FORGE et SILLAGE. Ils ne s'ouvrent plus dans l'iframe pour ces fonctions de journal de base.

- FORGE natif : journal local d'une séance de renforcement (date, titre, durée, liste libre des exercices/séries).
- SILLAGE natif : journal local d'une course (date, titre, distance, durée, RPE facultatif, notes).
- Copie locale à la demande depuis les archives détectées sur la même origine : séances FORGE terminées, courses SILLAGE, séances SILLAGE marquées « Réalisée ».
- Stockage core-native-journeys-v1 ; identifiants source déterministes pour éviter les copies répétées. La clé est ajoutée à la whitelist d'export local et à l'inventaire de stockage CORE.
- La chronologie unifiée affiche également les entrées natives et migrées.
- Les archives d'origine ne sont ni modifiées ni supprimées. Les nouveaux journaux sont stockés localement, sans synchronisation Supabase dans cette tranche.
- Les modules historiques restent accessibles pour les fonctionnalités avancées pas encore migrées : cette tranche ne constitue pas la migration complète des applications.
- JS natif, service worker et trois scripts inline contrôlés syntaxiquement ; assets ajoutés au précache. Aucun test visuel réel, test iPhone/VoiceOver, round-trip de sauvegarde ou déploiement n'a été exécuté.


## Deuxième tranche — migration des parcours d'entraînement natifs

### FORGE
- Le cycle source FORGE de 16 semaines et ses exercices/consignes ont été extraits de la sauvegarde publique versionnée dans `core-native-forge-program.json`.
- Vue native de programme : choix semaine/séance, phase, dates, RIR, échauffement, exercices, séries et consignes.
- Journal de séance natif : saisie des séries réellement effectuées (charge, répétitions, RIR), durée et fatigue ; les séries sont conservées sous forme structurée dans `core-native-journeys-v1`.
- Les séances FORGE terminées déjà présentes dans `forge-v2-2026` sont copiées avec leurs séries, mesures et notes lorsqu'elles sont disponibles. Les sources restent intactes.

### SILLAGE
- `core-native-sillage-plan.json` contient 207 créneaux issus du plan public `sillage/plan.js` : 67 séances du cycle de base et 140 créneaux des programmes objectifs 2027 (Copenhague, Trace des Bulots, Valence).
- Les distances exactes et les plages sont distinguées ; les plages comme « 3–4 km » ne sont pas converties en une valeur unique.
- Planning natif : import manuel non destructif, ajout de séance, recherche, marquage Réalisée/Prévue et annulation. Le statut de planification ne crée pas une activité GPS ni une distance réalisée.
- Les modifications legacy SILLAGE connues sont appliquées aux entrées correspondantes ; l'objectif du cycle est importé quand son format est reconnu.

### Objectifs, records et récupération
- Objectifs et records natifs : création d'objectifs, ajout de résultats datés et provenance déclarée.
- Migration des cibles numériques FORGE, résultats hybrides et objectif SILLAGE quand les champs sont reconnaissables. Les sources legacy non normalisables restent dans les archives exportables et un résumé de provenance est conservé.
- Check-in récupération local : sommeil déclaré, énergie, fatigue, courbatures, douleur et notes ; repères simples, sans diagnostic ni lecture Garmin live.
- Les clés `core-native-sillage-plan-v1`, `core-native-goals-v1` et `core-native-recovery-v1` sont ajoutées à l'export local et à l'inventaire de stockage.
- La chronologie unifiée affiche aussi le planning natif et ses objectifs.

### Vérifications de cette tranche
- Syntaxe du module natif, du module de parcours, du service worker et des scripts inline contrôlée.
- JSON FORGE valide (16 semaines) ; JSON SILLAGE valide (207 créneaux).
- Assets et données ajoutés au précache PWA ; version de cache incrémentée.
- Aucun test de navigateur/iPhone, aucune restauration réelle, aucune synchronisation Supabase, aucune migration SQL et aucun déploiement réalisés.

### Limites restant à traiter
- Les modules historiques restent accessibles pour les fonctions avancées non réécrites : import/revue Garmin, détails de parcours/GPX et ravitaillement, fonctions de coach spécifiques, PDF et certains outils de programmation/records avancés.
- À cette étape, les données natives restent locales ; la synchronisation manuelle présentée dans « État courant — liaison cloud » ci-dessous n'est pas encore présente dans cette tranche historique.
- Les plans de course sont importés comme données de planification. Leur adaptation à une nouvelle date/objectif doit être revue séparément ; aucune séance passée ou donnée réelle n'est modifiée.


## Troisième tranche — liaison prévu/réalisé et récupération legacy

- Ajout d'une association manuelle entre un créneau SILLAGE planifié et une activité native ou une activité CORE normalisée. L'association conserve la référence de l'activité source ; elle ne copie pas ses métriques et ne fusionne aucune ligne.
- Un même activity ID peut être associé à plusieurs créneaux uniquement après confirmation explicite ; les liens sont révocables. Marquer un créneau Réalisé ne crée pas une activité.
- Le snapshot d'activités CORE est exposé au module natif uniquement pour remplir le sélecteur d'association. Les activités sans identifiant stable ne sont pas proposées à l'association.
- Migration des check-ins hybrides locaux `training-page-hybrid-checkin-YYYY-MM-DD` : copie des champs reconnus, douleur et symptômes, avec clé source déterministe. Les scores sommeil legacy sur 10 sont conservés comme scores et ne sont jamais convertis en heures.
- Migration des objectifs de poids du corps FORGE (`program.bodyGoals`) et tests datés (`bodyweightTests`) vers les objectifs/résultats natifs quand les valeurs et dates sont valides.
- Vue des meilleures séries de force : charge maximale et répétitions maximales réellement saisies par exercice, sans estimation de 1RM.
- Les dates d'activités réelles, résultats et check-ins natifs futurs sont refusées ; les dates futures restent autorisées pour les objectifs et le planning.

Vérification statique supplémentaire : syntaxe du module natif, service worker et scripts inline validée ; trois formats de séries testés (charge/répétitions/RIR, poids du corps, répétitions seules) ; 207 IDs de planning uniques et dates valides ; 62 distances en plages conservées sans valeur exacte. Toujours aucun test navigateur/iPhone ou test sur les données locales réelles.


## État courant — liaison cloud manuelle (8 décembre 2026)

La synchronisation manuelle des données natives CORE/FORGE/SILLAGE est maintenant préparée dans l'interface Profil et s'appuie sur l'Edge Function `diary` existante. Cette section remplace la limitation de la tranche précédente.

- Aucun envoi automatique : l'utilisateur doit cocher un accord à chaque chargement de page, vérifier le compte affiché, puis lancer « Synchroniser maintenant ».
- Données concernées : séances natives, planning SILLAGE, objectifs/résultats et journaux de récupération. Les journaux de récupération sont présentés explicitement comme des données de santé.
- Exclusions : export local, payloads bruts Garmin et archives/modules historiques ne sont pas envoyés par cette liaison.
- Chaque entrée est envoyée séparément sous un identifiant stable. Le navigateur conserve seulement un horodatage et une empreinte par entrée dans les métadonnées locales ; aucun contenu de séance n'est ajouté aux métadonnées.
- Les conflits observés avant écriture arrêtent l'opération. Après l'envoi, la réponse du RPC est contrôlée pour détecter les mises à jour concurrentes que le merge par timestamp du serveur n'a pas retenues. Les données locales ne sont écrites qu'après cette vérification ; les mises à jour locales sont restaurées si le stockage local manque d'espace.
- Le navigateur passe par l'Edge Function `diary`, qui vérifie la session et l'accès privé avant l'appel RPC. Aucun changement de schéma ou déploiement Supabase n'est inclus.

### Contrôles encore requis avant production

- Exécuter le round-trip avec un compte de test autorisé : premier envoi, réception sur un autre appareil, suppression/tombstone, modification concurrente, changement de compte, perte de réseau et quota local.
- Le RPC actuel ne fournit pas de compare-and-swap atomique entre la lecture et l'écriture. La vérification de réponse réduit le risque de perte lors d'écritures simultanées, mais une concurrence plus complexe doit être validée avant d'activer cette fonction à grande échelle.
- La réponse de `diary` contient le carnet du compte entier ; le client filtre les clés reconnues et bloque les réponses trop volumineuses. Le volume réel des comptes existants doit être contrôlé.
- Les tests navigateur réel, iPhone/VoiceOver et validation de la restauration restent à faire.
- Les fonctions historiques avancées (imports/revue Garmin, GPX/ravitaillement, certains coachs, PDF et outils de records) restent accessibles en modules intégrés, mais ne sont pas encore réécrites en composants natifs. Le Hub externe et son serveur restent un projet séparé.
- Aucun déploiement Vercel, aucune migration, aucune modification de données réelles ou de fonction Supabase n'a été exécuté dans cette préparation.
