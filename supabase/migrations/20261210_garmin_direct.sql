-- CORE — Actualisation Garmin en accès direct (10 décembre 2026)
--
-- À exécuter une fois dans le tableau de bord Supabase (SQL Editor) du
-- projet fbdtqpmlnoqddnuxvppf. Idempotent : réexécutable sans danger.
--
-- Ce que fait ce fichier :
-- 1. Crée la fonction d'écriture `garmin_direct_upsert`, réservée au rôle
--    service_role (clé service détenue par Muse, jamais dans le navigateur
--    ni dans le dépôt). Elle alimente les tables existantes
--    coach_private.daily_metrics et coach_private.activities.
-- 2. Met à jour `coach_dashboard_snapshot` pour exposer la source de
--    chaque jour de métriques (« Garmin — accès direct », import manuel…)
--    et la date de dernière actualisation, affichées par le site.

create or replace function public.garmin_direct_upsert(p_metrics jsonb, p_activities jsonb)
returns jsonb
language plpgsql
set search_path = ''
as $function$
declare
  n_metrics integer := 0;
  n_activities integer := 0;
begin
  insert into coach_private.daily_metrics (metric_date, source, payload, imported_at)
  select (m->>'metric_date')::date,
         coalesce(nullif(m->>'source', ''), 'Garmin — accès direct'),
         coalesce(m->'payload', '{}'::jsonb),
         now()
  from jsonb_array_elements(coalesce(p_metrics, '[]'::jsonb)) as m
  where m->>'metric_date' is not null
  on conflict (metric_date) do update
    set source = excluded.source,
        payload = excluded.payload,
        imported_at = now();
  get diagnostics n_metrics = row_count;

  insert into coach_private.activities (source_id, activity_date, payload, imported_at)
  select a->>'source_id',
         (a->>'activity_date')::date,
         coalesce(a->'payload', '{}'::jsonb),
         now()
  from jsonb_array_elements(coalesce(p_activities, '[]'::jsonb)) as a
  where a->>'source_id' is not null and a->>'activity_date' is not null
  on conflict (source_id) do update
    set activity_date = excluded.activity_date,
        payload = excluded.payload,
        imported_at = now();
  get diagnostics n_activities = row_count;

  return jsonb_build_object(
    'metrics_upserted', n_metrics,
    'activities_upserted', n_activities,
    'updated_at', now()
  );
end
$function$;

revoke all on function public.garmin_direct_upsert(jsonb, jsonb) from public, anon, authenticated;
grant execute on function public.garmin_direct_upsert(jsonb, jsonb) to service_role;

-- Snapshot : même contenu qu'avant, plus la source par jour et la date
-- de dernière actualisation Garmin.
create or replace function public.coach_dashboard_snapshot(p_day date, p_verified_email text)
returns jsonb language sql stable set search_path = '' as $function$
 select case when exists(select 1 from coach_private.owner_access o where o.verified_email=lower(p_verified_email))
 then jsonb_build_object(
 'day',p_day,
 'garmin',coalesce((select jsonb_agg(jsonb_build_object('date',d.metric_date,'source',d.source,'payload',d.payload,'imported_at',d.imported_at) order by d.metric_date desc) from (select * from coach_private.daily_metrics where metric_date<=p_day order by metric_date desc limit 7) d),'[]'::jsonb),
 'garmin_updated_at',(select max(imported_at) from coach_private.daily_metrics),
 'workouts',coalesce((select jsonb_agg(jsonb_build_object('key',w.workout_key,'date',w.training_date,'sport',w.sport,'payload',w.payload,'imported_at',w.imported_at) order by w.training_date,w.sport,w.workout_key) from coach_private.pending_workouts w where w.training_date between p_day and p_day+1),'[]'::jsonb),
 'preparation',(select j.payload from coach_private.imported_journal j where j.entry_key='preparation-2027-v1'),
 'goals',(select j.payload from coach_private.imported_journal j where j.entry_key='goals-2026-12-01')
 ) else null end
$function$;

revoke all on function public.coach_dashboard_snapshot(date,text) from public, anon, authenticated;
grant execute on function public.coach_dashboard_snapshot(date,text) to service_role;
