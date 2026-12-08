# CORE — audit et gates pré-déploiement

Dernier audit : 8 décembre 2026. **Aucune mise en production autorisée par ce document.**

## État Supabase vérifié

- Projet `forge-sillage` (`fbdtqpmlnoqddnuxvppf`) : `ACTIVE_HEALTHY`, région `eu-west-3`, PostgreSQL 17.12.
- Edge Functions déployées (dernier contrôle du 8 décembre 2026) : `coach-ai` v7, `coach-dashboard` v6, `coach-hub` v6, `diary` v4. Toutes sont `ACTIVE` avec `verify_jwt=true`.
- Les données privées restent dans `coach_private`; `anon` et `authenticated` n'ont pas accès au schéma. Les tables privées ont RLS activé et aucune policy, conformément au modèle d'accès serveur via service role. Cette configuration est à conserver.
- `coach_diary_sync` est `SECURITY INVOKER`, `search_path` vide et EXECUTE réservé à `service_role`.
- Les tables publiques `planned_workouts`, `training_adjustments` et `core_device_backups` ont RLS et des politiques d'accès par `auth.uid()`.
- L'audit Supabase a signalé : la protection contre les mots de passe divulgués désactivée (warning), sept tables privées RLS sans policy (information, attendu), deux index de `training_adjustments` jamais utilisés (information, à réévaluer après usage réel). Aucun advisor de santé n'a été retourné.

## Correction migration — verrou de sécurité

La base distante conserve 10 versions dans `supabase_migrations.schema_migrations`. Les sources SQL originales complètes ne sont pas présentes dans le dépôt et les timestamps des SQL précédemment ajoutés ne correspondent pas aux versions distantes.

Correctif appliqué dans la branche de pré-déploiement :
- Les SQL reconstruits ont été déplacés vers `supabase/schema-snapshots/`.
- Le dossier `supabase/migrations/` ne contient volontairement aucun fichier SQL déployable.
- `supabase/migrations/README.md` décrit la procédure de récupération et de vérification.
- Le contrôle CI échoue si un SQL réapparaît dans le dossier des migrations avant réconciliation.

**Ne pas lancer `supabase db push`, `migration repair`, ni `apply_migration` en production avant d'avoir récupéré les 10 scripts sources exacts, vérifié l'historique local/remote, reconstruit une base locale propre et validé les invariants.** Les snapshots sont des reconstructions d'observation, pas des migrations de production.

## Correctifs code ajoutés dans la branche

- CORS explicite, restrictions d'origine, JWT obligatoire et en-têtes SDK de retry/trace sur les quatre Edge Functions.
- Corrections de validation Bearer, typage et vérifications statiques.
- Scan des assets frontend contre des références de clés serveur.
- Tests anti-usurpation de domaine Preview.
- `coach-hub` prend désormais en charge les variables Supabase modernes `SUPABASE_PUBLISHABLE_KEYS` et `SUPABASE_SECRET_KEYS`, en plus des variables legacy.
- CI syntaxe JavaScript, scripts inline, `deno check`, sécurité de migration et existence des assets.

## Vérifications non réalisées / bloqueurs

1. **Tests fonctionnels authentifiés** : besoin d'une session de test autorisée pour Coach IA, dashboard, check-in et diary sync. Pas de JWT de test disponible dans cet audit.
2. **Tests navigateur réels** : les réponses HTTP 200 précédemment vérifiées ne remplacent pas un test interaction, iPhone/VoiceOver, sauvegarde/restauration et parcours FORGE/SILLAGE.
3. **Vercel / Preview** : le déploiement production de `core-fusion` est `READY` sur `main` (`df902abc`) et aucune règle live n'a été modifiée. Le projet a le Root Directory `fusion/CORE_unified_preview`, mais sa règle Vercel de ressources historiques réécrivait les assets CORE à la racine vers l'archive FORGE/SILLAGE. La branche sert désormais les ressources CORE sous `core-assets/`, chemin imbriqué qui évite cette règle ; le CI vérifie leur présence et les liens statiques du shell. Le dernier artefact Preview (`dpl_5TkuEYLrMrKhYF1dA3GULBjGffhR`) précède ce correctif. La création manuelle d'un aperçu depuis la tête a échoué le 8 décembre avec HTTP 402 `api-deployments-free-per-day` (`retryAfter=86400`) ; l'artefact courant reste donc obsolète. Attendre la réinitialisation du quota ou décider d'une augmentation de plan, puis reconstruire et vérifier les ressources ainsi que les parcours authentifiés. Les pages historiques `/sillage/` et `/coach-hub/` ont répondu HTTP 200 avec la règle staged ; cette configuration n'a pas été promue. Ne pas réactiver les cibles legacy `forge-sillage-hub` et `forge-sillage-programmes-2027`.
4. **Auth leaked password protection** : le contrôle Supabase est désactivé. La documentation Supabase indique que cette protection exige le plan Pro ou supérieur. La décision de plan/facturation reste à prendre avant de présenter cette protection comme active.
5. **Round-trip de la synchronisation** : une synchronisation manuelle avec consentement explicite est préparée dans la PR #19 et appelle l'Edge Function `diary`. Aucun essai authentifié multi-appareils n'a encore été réalisé. Vérifier en test les insertions, mises à jour, tombstones, conflits simultanés, réponse après écriture et changement de compte. Le RPC fusionne par timestamp sans compare-and-swap atomique ; garder la fonction derrière le preview tant que ce risque n'a pas été validé ou corrigé côté serveur.
6. **PR #19 en brouillon** : la CI « CORE predeploy checks » run #55 du 8 décembre a réussi sur le commit code `a86e4470753805cc7f16b36f5d8a8510665f70b7`, après ajout de `core-assets/`. La PR est mergeable. La PR #18 a été fermée comme remplacée par #19. Garder #19 en brouillon jusqu'à un nouvel aperçu vérifié, aux parcours authentifiés et aux essais mobiles.

## Logs observés (fenêtre récente)

- Les logs Edge Functions agrégés montrent deux requêtes avec réponse HTTP 405 (méthode non autorisée), cohérentes avec des appels de vérification GET/HEAD sur des endpoints POST-only. Aucun test authentifié réussi ne peut être déduit de ces logs.
- Les sources `function_logs` et `function_edge_logs` ne montrent pas d'événement ERROR dans la fenêtre consultée.
- Les erreurs SQL de diagnostic relevées pendant l'audit provenaient de requêtes exploratoires de vérification, pas d'un test fonctionnel CORE; elles ne sont pas interprétées comme une panne utilisateur.

## Règle de déploiement

La branche est une préparation, pas un déploiement. Ne pas fusionner ni déployer en production tant que les tests authentifiés, les tests navigateur, les migrations et les previews nécessaires ne sont pas validés.

## Audit complémentaire — 8 décembre 2026 (branche de correctifs)

### Corrections de code apportées

- Synchronisation multi-appareils : les entrées locales sans identifiant stable ou non normalisables étaient exclues du modèle de fusion, puis le carnet reconstruit pouvait les effacer malgré le message indiquant qu'elles restaient sur l'appareil. Elles sont maintenant conservées dans leurs collections locales pendant la fusion.
- Synchronisation multi-appareils : une modification locale pendant l'aller-retour réseau pouvait être écrasée par l'état calculé au début de la synchronisation. Le client calcule désormais une empreinte de l'ensemble des collections locales et abandonne avant l'écriture si elles ont changé. Le compte actif et le consentement sont toujours revérifiés.
- Les deux copies du script cloud sync (racine et `core-assets/`) sont mises à jour ensemble et le contrôle pré-déploiement vérifie qu'elles restent identiques.
- Le contrôle statique vérifie maintenant que chaque ressource du précache du service worker existe dans l'arbre de déploiement.

### CI renforcée

- Le workflow exécute explicitement les tests Node du modèle d'entraînement et de la validation des messages du Coach IA, au lieu de seulement vérifier la syntaxe des fichiers.
- Les changements de migrations et de snapshots Supabase déclenchent également le workflow sur les pushes.
- Ajout d'un déclenchement manuel du workflow.

### Vérifications encore nécessaires

- GitHub Actions run `48126606076` (commit `f52520e`) : succès. `deno check`, les deux suites de tests Node et le contrôle statique pré-déploiement sont passés.
- Le test d'intégration cloud réel, authentifié et multi-appareils reste à réaliser : la protection locale réduit le risque de perte mais ne remplace pas un test de concurrence du RPC serveur.
- Aucun test iPhone/VoiceOver, aucun test de restauration avec une sauvegarde réelle, et aucun test de compte authentifié ne sont revendiqués.
- Les 10 migrations distantes restent à réconcilier avec les SQL originaux. Les snapshots ne doivent pas être appliqués.
- La Preview doit être créée et contrôlée quand le quota Vercel le permettra ; vérifier les assets CORE sous `core-assets/`, les routes legacy et les parcours authentifiés avant de sortir la PR #19 du brouillon.

Cette branche est un correctif de pré-déploiement. Aucun merge vers `main`, déploiement de production, déploiement d'Edge Function ni changement de données Supabase n'a été effectué par cette passe.


### Coach Hub request hardening — 8 décembre 2026

- coach-hub lisait auparavant le corps complet avec req.text() avant de vérifier la limite de 4 Ko. Il utilise maintenant un lecteur streaming avec limite d'octets, rejette les corps trop grands avant traitement et refuse les JSON mal encodés ou mal formés.
- Les POST doivent déclarer application/json ; les erreurs de taille renvoient 413 et les erreurs de format 400/415, sans être transformées en erreur serveur générique.
- La validation des check-ins est extraite dans un module testable ; tests ajoutés pour les limites, l'UTF-8, les types et les bornes.
- L'interface de plan natif vérifie désormais les échecs de stockage pour dissocier, changer le statut ou annuler un créneau, et ne rafraîchit pas l'UI comme si l'opération avait réussi. Le parseur de base d'objectifs récupère proprement les valeurs localStorage mal formées/non-object.
- Le premier CI sur cette correction a échoué sur un problème de narrowing TypeScript (validation.value potentiellement undefined). Le correctif non-null est appliqué ; un nouveau run doit confirmer la correction avant validation finale.


### Diary sync request hardening — 8 décembre 2026

- La fonction diary lisait auparavant le corps complet avec req.text() avant de vérifier la limite de 1,8 Mo. Elle utilise maintenant le même lecteur streaming borné que Coach Hub, avec rejet précoce des corps trop grands.
- Les requêtes POST diary exigent application/json ; les corps trop grands renvoient 413 et les corps mal formés/UTF-8 invalides 400, le type non supporté 415.
- Le contrôle profond du schéma records et les garanties transactionnelles du RPC SQL coach_diary_sync restent à vérifier à partir du SQL source et d'un test authentifié ; aucun RPC réel n'a été exécuté pendant cet audit.
