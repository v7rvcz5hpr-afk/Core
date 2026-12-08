create table if not exists coach_private.diary_sync_records (
  user_id uuid not null references auth.users(id) on delete cascade,
  record_key text not null check (length(record_key) between 1 and 512),
  record_t bigint not null check (record_t between 0 and 9007199254740991),
  record_v jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, record_key)
);

alter table coach_private.diary_sync_records enable row level security;
revoke all on table coach_private.diary_sync_records from public, anon, authenticated;
grant usage on schema coach_private to service_role;
grant select, insert, update, delete on table coach_private.diary_sync_records to service_role;

create or replace function public.coach_diary_sync(
  p_verified_email text,
  p_user_id uuid,
  p_records jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $function$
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

revoke all on function public.coach_diary_sync(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.coach_diary_sync(text, uuid, jsonb) to service_role;
