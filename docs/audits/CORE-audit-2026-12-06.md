# CORE — audit technique et correctifs

Date : 6 décembre 2026  
Dépôt : `v7rvcz5hpr-afk/Core`  
Branche : `feat/core-unified-navigation`  
Projet Supabase : `forge-sillage` (`fbdtqpmlnoqddnuxvppf`)

## Périmètre

Audit statique du code CORE et des modules legacy FORGE/SILLAGE, inspection des paramètres et déploiements Vercel, et contrôle de sécurité/performance du projet Supabase. Aucun merge ni déploiement production n'a été effectué. Les données privées de l'utilisateur et les valeurs secrètes Vercel/Supabase n'ont pas été exportées.

## Correctifs apportés

1. **Navigation et accessibilité CORE**
   - Navigation convertie en tablist/tab/tabpanel avec états ARIA cohérents.
   - Navigation clavier par flèches gauche/droite, Home et End.
   - La mise à jour du paramètre `view` préserve le chemin et les autres paramètres de l'URL.
   - Texte de l'onglet Entraînement corrigé pour ne plus présenter les modules autonomes comme une SPA achevée.

2. **Historique SILLAGE dans CORE**
   - Nouvel adaptateur en lecture seule sur `sillage-v1`.
   - Affiche les activités du journal et les séances marquées réalisées, sans doublonner les activités associées.
   - Aucune écriture localStorage, migration ni transmission réseau.

3. **Compatibilité des chemins legacy**
   - Ajout de 110 règles Vercel (règles exactes pour les ressources statiques et routes dédiées) pour les ressources héritées rangées sous `imports/forge-sillage-public-backup/forge-sillage`.
   - Ajout de routes dédiées pour `/sillage/`, `/coach-hub/` et `/recovery/`.
   - Aucun rewrite catch-all ; les routes CORE et ses adaptateurs restent exclus.

4. **Service worker FORGE**
   - Enregistrement passé de `/sw.js` à `./sw.js` pour limiter sa portée au dossier FORGE et éviter qu'il ne prenne le contrôle du shell CORE.

5. **Supabase — index de clé étrangère**
   - Index `training_adjustments_workout_id_idx` créé sur `public.training_adjustments(workout_id)`.
   - Index vérifié dans `pg_indexes`.
   - Migration correspondante ajoutée au dépôt : `supabase/migrations/20261206202707_add_training_adjustments_workout_id_index.sql`.

## Vérifications réalisées

- Syntaxe JavaScript CORE et adaptateur SILLAGE validée.
- Aucun identifiant HTML dupliqué après modification.
- Les 89 références absolues `href/src/action` relevées dans les quatre pages d'entrée legacy ont toutes une règle de rewrite ou une route dédiée.
- `vercel.json` parse comme JSON.
- Supabase : projet `ACTIVE_HEALTHY`; Edge Functions `coach-hub` et `coach-dashboard` actives avec JWT requis.
- Les RPC de coach sont en `SECURITY INVOKER` et accordées à `service_role` uniquement.
- Le schéma `coach_private` n'a pas de privilège USAGE pour `anon` ou `authenticated`; les tables ont RLS activée.
- Aucun runtime error signalé sur le projet Vercel `core-fusion` pendant les 7 derniers jours.

## Points restant à traiter

- **Déploiement du dernier commit bloqué** : Vercel retourne HTTP 402 `api-deployments-free-per-day` (plus de 100 déploiements/jour, nouvelle tentative dans 24 h). Le preview READY du commit `2229c7a` ne contient pas encore les rewrites et l'isolation du service worker. Le commit suivant `aa7a27e` a des statuts Vercel en échec de quota pour six projets reliés au même dépôt. Le dernier commit du PR n'est donc pas déployé.
- **Six projets Vercel reliés au même dépôt** : `core-fusion`, `sillage-ecotrail-dylan`, `forge-sillage-hub`, `forge-musculation-dylan`, `core-premium-prototype`, `forge-sillage-programmes-2027`. Cette duplication déclenche plusieurs déploiements par commit. Les connexions Git des anciens projets doivent être déconnectées ou désactivées depuis Vercel ; l'intégration disponible ici ne propose pas l'action de déconnexion. Aucun projet n'a été supprimé ou déconnecté.
- **Protection SSO Vercel** : `core-fusion` protège les URL Vercel par SSO (sauf domaine personnalisé). L'ouverture externe du preview n'a pas été possible ; aucune capture visuelle iPhone n'est donc revendiquée. Il faut configurer le domaine final ou ajuster la protection après décision.
- **Supabase Auth** : le contrôle de protection contre les mots de passe compromis est désactivé. L'organisation Supabase est sur le plan Free ; la documentation Supabase indique que cette option nécessite Pro ou supérieur. Je ne l'ai pas activée et aucun abonnement n'a été changé.
- **Conseils Supabase** : l'index `training_adjustments_user_idx` est signalé inutilisé ; il a été conservé car il peut soutenir les requêtes par propriétaire. Le nouvel index FK est aussi signalé inutilisé tant que la table ne reçoit pas de charge réelle (elle contient actuellement 0 ligne).
- **Consolidation non terminée** : FORGE et SILLAGE restent des pages HTML autonomes accessibles depuis CORE. Progression agrégée et moteur de recommandation du Coach ne sont pas encore raccordés.

## Statut

PR #3 reste en brouillon, non fusionnée. Production inchangée. Le code est corrigé sur la branche ; la validation visuelle et le déploiement final attendent la résolution du quota et de la protection d'accès Vercel.
