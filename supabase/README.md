# CORE — Supabase

Projet sportif CORE : `fbdtqpmlnoqddnuxvppf`

## Edge Functions

- `coach-dashboard` — snapshot journalier des métriques Garmin importées et séances prévues.
- `coach-hub` — snapshot du hub, activités/historique et enregistrement du check-in quotidien.

Les sources sont versionnées dans `supabase/functions/`. Les deux fonctions doivent rester avec `verify_jwt = true`.

## Configuration à préserver

Les fonctions utilisent les variables d’environnement Supabase du projet :
- `SUPABASE_URL`
- `SUPABASE_ANON_KEY` ou `SUPABASE_PUBLISHABLE_KEYS`
- `SUPABASE_SERVICE_ROLE_KEY` ou `SUPABASE_SECRET_KEYS`

Ne jamais placer la clé service-role dans le frontend ou dans Git. La clé publishable/anon utilisée côté navigateur est publique et ne remplace pas l’authentification.

## Authentification CORE

Le frontend utilise Supabase Auth par lien e-mail (OTP). L’adresse doit être vérifiée et présente dans `coach_private.owner_access` pour accéder aux données.

Dans Supabase Auth → URL Configuration, ajouter les URL de redirection Vercel CORE utilisées pour les tests. Les Edge Functions appliquent également une liste CORS d’origines autorisées dans leur source.

## Limites actuelles

- Les données Garmin sont lues depuis les imports enregistrés ; aucun rafraîchissement Garmin en direct n’est déclenché.
- Les modules FORGE/SILLAGE importés conservent encore leurs stockages historiques. La migration vers un modèle de données unique doit être faite séparément, avec sauvegarde et vérification des doublons.

## Navigation CORE

FORGE et SILLAGE sont servis en pages plein écran sous le même domaine CORE, avec une navigation commune. L'intégration utilise des liens de pages, sans iframe imbriquée. La migration des données locales historiques des modules reste à effectuer séparément.
