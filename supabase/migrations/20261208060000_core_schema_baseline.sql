-- CORE remote schema baseline captured from project fbdtqpmlnoqddnuxvppf.
-- This migration reconstructs the known CORE schema for fresh local databases.
-- It is intentionally not an incremental production migration: all objects use
-- IF NOT EXISTS / CREATE OR REPLACE where safe. Review before db reset/push.
--
-- Note: remote migration history is recorded separately and was not repaired
-- by this file. The 10 remote versions must be reconciled with source history.

create schema if not exists coach_private;
revoke all on schema coach_private from public, anon, authenticated;
grant usage on schema coach_private to service_role;

create table if not exists coach_private.activities (
  source_id text primary key,
  activity_date date not null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  imported_at timestamptz not null default now()
);
create table if not exists coach_private.daily_metrics (
  metric_date date primary key,
  source text not null default 'Garmin',
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  imported_at timestamptz not null default now()
);
create table if not exists coach_private.hub_checkins (
  checkin_date date primary key,
  energy integer not null check (energy between 0 and 10),
  fatigue integer not null check (fatigue between 0 and 10),
  soreness integer not null check (soreness between 0 and 10),
  pain integer not null check (pain between 0 and 10),
  available_minutes integer not null check (available_minutes between 0 and 180),
  notes text not null default '' check (length(notes) <= 600),
  updated_at timestamptz not null default now()
);
create table if not exists coach_private.imported_journal (
  entry_key text primary key,
  source text not null,
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  imported_at timestamptz not null default now()
);
create table if not exists coach_private.owner_access (
  singleton boolean primary key default true check (singleton),
  verified_email text not null check (verified_email = lower(verified_email))
);
create table if not exists coach_private.pending_workouts (
  workout_key text primary key,
  training_date date not null,
  sport text not null check (sport = any (array['forge'::text,'sillage'::text])),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  imported_at timestamptz not null default now()
);
create table if not exists coach_private.diary_sync_records (
  user_id uuid not null references auth.users(id) on delete cascade,
  record_key text not null check (length(record_key) between 1 and 512),
  record_t bigint not null check (record_t between 0 and 9007199254740991),
  record_v jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, record_key)
);

alter table coach_private.activities enable row level security;
alter table coach_private.daily_metrics enable row level security;
alter table coach_private.hub_checkins enable row level security;
alter table coach_private.imported_journal enable row level security;
alter table coach_private.owner_access enable row level security;
alter table coach_private.pending_workouts enable row level security;
alter table coach_private.diary_sync_records enable row level security;

revoke all on all tables in schema coach_private from public, anon, authenticated;
grant select, insert, update, delete on all tables in schema coach_private to service_role;

create table if not exists public.planned_workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  training_date date not null,
  sport text not null check (sport = any (array['forge'::text,'sillage'::text])),
  title text not null check (length(title) between 1 and 200),
  status text not null default 'proposed' check (status = any (array['proposed'::text,'validated'::text,'completed'::text,'cancelled'::text,'postponed'::text])),
  duration_minutes integer check (duration_minutes between 0 and 1440),
  details jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists planned_workouts_user_date_idx on public.planned_workouts(user_id, training_date);
alter table public.planned_workouts enable row level security;

drop policy if exists workouts_insert_own on public.planned_workouts;
create policy workouts_insert_own on public.planned_workouts for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists workouts_select_own on public.planned_workouts;
create policy workouts_select_own on public.planned_workouts for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists workouts_update_own on public.planned_workouts;
create policy workouts_update_own on public.planned_workouts for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create table if not exists public.training_adjustments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  workout_id uuid references public.planned_workouts(id),
  details jsonb not null check (jsonb_typeof(details) = 'object'),
  created_at timestamptz not null default now()
);
create index if not exists training_adjustments_user_idx on public.training_adjustments(user_id, created_at);
create index if not exists training_adjustments_workout_id_idx on public.training_adjustments(workout_id);
alter table public.training_adjustments enable row level security;

drop policy if exists adjustments_select_own on public.training_adjustments;
create policy adjustments_select_own on public.training_adjustments for select to authenticated using ((select auth.uid()) = user_id);

create table if not exists public.core_device_backups (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  device_id uuid not null,
  snapshot jsonb not null check (
    jsonb_typeof(snapshot) = 'object'
    and snapshot ->> 'version' = '1'
    and jsonb_typeof(snapshot -> 'sessions') = 'array'
    and jsonb_typeof(snapshot -> 'checkins') = 'object'
    and octet_length(snapshot::text) <= 2000000
  ),
  updated_at timestamptz not null default now(),
  primary key (user_id, device_id)
);
alter table public.core_device_backups enable row level security;

drop policy if exists core_backup_insert on public.core_device_backups;
create policy core_backup_insert on public.core_device_backups for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists core_backup_read on public.core_device_backups;
create policy core_backup_read on public.core_device_backups for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists core_backup_update on public.core_device_backups;
create policy core_backup_update on public.core_device_backups for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create or replace function public.coach_dashboard_snapshot(p_day date, p_verified_email text)
returns jsonb language sql stable set search_path = '' as $function$
 select case when exists(select 1 from coach_private.owner_access o where o.verified_email=lower(p_verified_email))
 then jsonb_build_object(
 'day',p_day,
 'garmin',coalesce((select jsonb_agg(jsonb_build_object('date',d.metric_date,'payload',d.payload,'imported_at',d.imported_at) order by d.metric_date desc) from (select * from coach_private.daily_metrics where metric_date<=p_day order by metric_date desc limit 7) d),'[]'::jsonb),
 'workouts',coalesce((select jsonb_agg(jsonb_build_object('key',w.workout_key,'date',w.training_date,'sport',w.sport,'payload',w.payload,'imported_at',w.imported_at) order by w.training_date,w.sport,w.workout_key) from coach_private.pending_workouts w where w.training_date between p_day and p_day+1),'[]'::jsonb),
 'preparation',(select j.payload from coach_private.imported_journal j where j.entry_key='preparation-2027-v1'),
 'goals',(select j.payload from coach_private.imported_journal j where j.entry_key='goals-2026-12-01')
 ) else null end
$function$;

create or replace function public.coach_hub_snapshot(p_day date, p_verified_email text)
returns jsonb language sql stable set search_path = '' as $function$
select case when exists(select 1 from coach_private.owner_access where verified_email=lower(p_verified_email)) then
public.coach_dashboard_snapshot(p_day,p_verified_email) || jsonb_build_object(
'all_workouts',coalesce((select jsonb_agg(to_jsonb(w) order by w.training_date,w.sport) from (select workout_key,training_date,sport,payload,imported_at from coach_private.pending_workouts order by training_date desc limit 500) w),'[]'::jsonb),
'checkin',(select to_jsonb(c) from coach_private.hub_checkins c where c.checkin_date=p_day),
'activities',coalesce((select jsonb_agg(to_jsonb(a) order by a.activity_date desc,a.source_id) from (select source_id,activity_date,payload,imported_at from coach_private.activities order by activity_date desc limit 500) a),'[]'::jsonb),
'history',coalesce((select jsonb_agg(jsonb_build_object('key',j.entry_key,'payload',j.payload,'imported_at',j.imported_at) order by j.sort_date desc,j.entry_key) from (
select entry_key,payload,imported_at,imported_at as sort_date from coach_private.imported_journal where source='journal ChatGPT'
union all
select entry_key,jsonb_build_object('markdown',concat('FORGE · Carnet de force — sauvegarde importée',chr(10),'Export : ',coalesce(payload->'export'->>'exportedAt','non renseigné'),chr(10),'Séances complètes : ',case when jsonb_typeof(payload#>'{export,data,sessions}')='object' then (select count(*)::text from jsonb_object_keys(payload#>'{export,data,sessions}')) else 'non renseigné' end,chr(10),'Brouillons : ',case when jsonb_typeof(payload#>'{export,data,drafts}')='object' then (select count(*)::text from jsonb_object_keys(payload#>'{export,data,drafts}')) else 'non renseigné' end,chr(10),'Programme : ',coalesce(payload#>>'{export,data,program,weeks}','non renseigné'),' semaines',chr(10),'Archive originale conservée dans la base privée. Les brouillons ne sont pas comptés comme séances réalisées.')),imported_at,imported_at from coach_private.imported_journal where source='FORGE JSON v2'
union all
select 'activity:'||a.source_id,jsonb_build_object('markdown',concat('SILLAGE · ',to_char(a.activity_date,'DD/MM/YYYY'),' · ',coalesce(a.payload->>'name',a.payload->>'activity_type','Activité'),chr(10),'Distance : ',coalesce(a.payload->>'distance_km','non renseignée'),' km',chr(10),'Durée : ',coalesce(a.payload->>'duration_min','non renseignée'),' min',chr(10),'FC moyenne : ',coalesce(a.payload->>'average_hr_bpm','non renseignée'),' bpm',chr(10),'Source : ',coalesce(a.payload->>'source','non renseignée'),chr(10),'Identifiant activité : ',a.source_id)),a.imported_at,a.activity_date::timestamptz from (select * from coach_private.activities order by activity_date desc limit 500) a
) j),'[]'::jsonb)
) else null end
$function$;

create or replace function public.coach_hub_save_checkin(p_day date, p_verified_email text, p_energy integer, p_fatigue integer, p_soreness integer, p_pain integer, p_available_minutes integer, p_notes text)
returns jsonb language plpgsql set search_path = '' as $function$
declare result jsonb;
begin
 if not exists(select 1 from coach_private.owner_access where verified_email=lower(p_verified_email)) then return null; end if;
 insert into coach_private.hub_checkins(checkin_date,energy,fatigue,soreness,pain,available_minutes,notes)
 values(p_day,p_energy,p_fatigue,p_soreness,p_pain,p_available_minutes,p_notes)
 on conflict(checkin_date) do update set energy=excluded.energy,fatigue=excluded.fatigue,soreness=excluded.soreness,pain=excluded.pain,available_minutes=excluded.available_minutes,notes=excluded.notes,updated_at=now()
 returning to_jsonb(hub_checkins.*) into result;
 return result;
end
$function$;

create or replace function public.coach_diary_sync(
  p_verified_email text,
  p_user_id uuid,
  p_records jsonb
)
returns jsonb language plpgsql set search_path = '' as $function$
declare
  item record;
  incoming_t bigint;
  current_records jsonb;
begin
  if p_user_id is null or p_verified_email is null or pg_catalog.btrim(p_verified_email) = '' then
    raise exception 'invalid_identity' using errcode = '22023';
  end if;
  if p_records is null or pg_catalog.jsonb_typeof(p_records) <> 'object' then
    raise exception 'invalid_records' using errcode = '22023';
  end if;
  if pg_catalog.octet_length(p_records::text) > 1800000
     or (select count(*) from pg_catalog.jsonb_each(p_records)) > 2000 then
    raise exception 'records_limit_exceeded' using errcode = '22023';
  end if;
  if not exists (
    select 1 from coach_private.owner_access o
    where o.verified_email = pg_catalog.lower(pg_catalog.btrim(p_verified_email))
  ) then
    return null;
  end if;
  for item in select key, value from pg_catalog.jsonb_each(p_records)
  loop
    if pg_catalog.length(item.key) > 512
       or item.key in ('__proto__', 'constructor', 'prototype')
       or pg_catalog.jsonb_typeof(item.value) <> 'object'
       or not (item.value ? 't')
       or not (item.value ? 'v')
       or pg_catalog.jsonb_typeof(item.value->'t') <> 'number'
       or (item.value->>'t') !~ '^[0-9]{1,16}$' then
      raise exception 'invalid_record' using errcode = '22023';
    end if;
    incoming_t := (item.value->>'t')::bigint;
    if incoming_t < 0 or incoming_t > 9007199254740991
       or pg_catalog.octet_length((item.value->'v')::text) > 131072 then
      raise exception 'invalid_record_size' using errcode = '22023';
    end if;
    insert into coach_private.diary_sync_records as current_row
      (user_id, record_key, record_t, record_v, updated_at)
    values (p_user_id, item.key, incoming_t, item.value->'v', now())
    on conflict (user_id, record_key) do update
      set record_t = excluded.record_t,
          record_v = excluded.record_v,
          updated_at = now()
      where excluded.record_t >= current_row.record_t;
  end loop;
  select pg_catalog.jsonb_object_agg(
    r.record_key, pg_catalog.jsonb_build_object('t', r.record_t, 'v', r.record_v)
  ) into current_records
  from coach_private.diary_sync_records r
  where r.user_id = p_user_id;
  return pg_catalog.jsonb_build_object(
    'records', coalesce(current_records, '{}'::jsonb),
    'at', pg_catalog.to_jsonb(pg_catalog.clock_timestamp())
  );
end;
$function$;

revoke all on function public.coach_dashboard_snapshot(date,text) from public, anon, authenticated;
revoke all on function public.coach_hub_snapshot(date,text) from public, anon, authenticated;
revoke all on function public.coach_hub_save_checkin(date,text,integer,integer,integer,integer,integer,text) from public, anon, authenticated;
revoke all on function public.coach_diary_sync(text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.coach_dashboard_snapshot(date,text) to service_role;
grant execute on function public.coach_hub_snapshot(date,text) to service_role;
grant execute on function public.coach_hub_save_checkin(date,text,integer,integer,integer,integer,integer,text) to service_role;
grant execute on function public.coach_diary_sync(text,uuid,jsonb) to service_role;
