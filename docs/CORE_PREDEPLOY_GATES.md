# CORE — gates avant mise en production

État vérifié le 8 décembre 2026. Ce document est une liste de blocages à lever, pas une autorisation de déploiement.

## Contrôles confirmés

- Les quatre Edge Functions `coach-ai`, `coach-dashboard`, `coach-hub` et `diary` sont `ACTIVE` avec `verify_jwt=true`.
- `coach_private` n'accorde pas `USAGE` à `anon` ni à `authenticated`; seul `service_role` a cet accès. Les tables privées ont RLS activé et aucune policy, ce qui correspond à leur usage serveur privé.
- La fonction `public.coach_diary_sync` est `SECURITY INVOKER`, a un `search_path` vide et son exécution est accordée uniquement à `service_role`.
- Le contrôle GitHub Actions de la PR #20 était vert avant les derniers renforcements du script. Le nouveau commit doit repasser la CI.
- Aucun déploiement Vercel de production et aucune migration SQL n'ont été effectués pendant cette vérification.

## Blocages à lever

### 1. Historique des migrations non reproductible

La base distante enregistre les migrations suivantes :

- `20261201200019_initial_private_training_schema`
- `20261201200247_private_coach_import_queue`
- `20261201201125_coach_dashboard_read_gateway`
- `20261201201923_hybrid_hub_authenticated_access`
- `20261202205117_hub_unified_available_training_history`
- `20261202205309_hub_restore_private_activity_read`
- `20261204175521_core_v11_device_backups`
- `20261206195833_add_private_diary_sync_store`
- `20261206195928_fix_diary_sync_json_coalesce`
- `20261206202707_add_training_adjustments_workout_id_index`

Le dépôt contient actuellement un seul fichier dans `supabase/migrations` : `20261206195900_core_diary_sync.sql`. Ce fichier ne correspond pas exactement à un timestamp de l'historique distant.

**À faire avant toute future migration ou tout déploiement de schéma :** récupérer les migrations manquantes si leurs sources sont disponibles; sinon capturer l'état actuel via la procédure Supabase `db pull --remote`, examiner le diff, vérifier sur une base locale propre et comparer les historiques. Ne pas exécuter `migration repair` à l'aveugle et ne pas pousser de migration tant que la différence n'est pas comprise.

Référence officielle : https://supabase.com/docs/guides/deployment/database-migrations

### 2. Test fonctionnel authentifié

Les appels authentifiés au Coach IA, dashboard, check-in et diary sync restent à effectuer avec une session de test autorisée. Aucun JWT de test n'était disponible pendant cet audit. Vérifier également les réponses attendues pour utilisateur non connecté, compte non confirmé et origine non autorisée, sans utiliser de données Garmin fictives.

### 3. Preview Vercel

Les vérifications Vercel ont été bloquées par la limite de builds du plan Hobby. Refaire le test complet de la preview après rétablissement du quota; ce blocage n'est pas corrigé par un changement de code.

### 4. Auth — protection des mots de passe compromis

L'advisor Supabase signale que la protection contre les mots de passe divulgués est désactivée. Supabase indique que cette option est disponible sur Pro et supérieur. Si le projet reste sur un plan qui ne la propose pas, noter cette limitation et conserver une politique de mot de passe solide; ne pas prétendre que le réglage est activé.

Référence officielle : https://supabase.com/docs/guides/auth/password-security

## Décision de déploiement

Ne pas déployer tant que les tests fonctionnels authentifiés et la preview ne sont pas validés. La divergence de migrations doit être résolue avant tout changement de schéma; elle ne doit pas être « réparée » par une migration inventée.
