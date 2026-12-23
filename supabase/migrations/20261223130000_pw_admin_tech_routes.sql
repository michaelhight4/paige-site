-- Water Works: per-tech home address, ordered pre-service stops (with optional return stop), and per-tech vehicle MPG.
-- [BOT-DECIDED] Question: where to store each tech's route settings? Options: new table vs columns on wash_admin_accounts.
-- Choice: columns on public.wash_admin_accounts (one row per tech, already returned by pw_admin_bootstrap as admin_accounts).
-- [BOT-DECIDED] truck_mpg NULL means "use the global pw_settings.truck_mpg" (currently 8). Empty string on save clears the override.

alter table public.wash_admin_accounts
  add column if not exists home_address text,
  add column if not exists home_lat double precision,
  add column if not exists home_lng double precision,
  add column if not exists pre_service_stops jsonb not null default '[]'::jsonb,
  add column if not exists truck_mpg numeric(5,2);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'wash_admin_accounts_pre_service_stops_array') then
    alter table public.wash_admin_accounts
      add constraint wash_admin_accounts_pre_service_stops_array check (jsonb_typeof(pre_service_stops) = 'array');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'wash_admin_accounts_truck_mpg_range') then
    alter table public.wash_admin_accounts
      add constraint wash_admin_accounts_truck_mpg_range check (truck_mpg is null or (truck_mpg > 0 and truck_mpg <= 200));
  end if;
end $$;

create or replace function public.pw_admin_save_account(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  aid text;
  rec public.wash_admin_accounts;
  stops jsonb;
begin
  perform public.pw_need_admin();
  aid := nullif(trim(coalesce(p->>'id', '')), '');
  if aid is null then
    aid := lower(regexp_replace(coalesce(p->>'display_name', 'tech'), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 6);
  end if;
  -- Keep only well-formed stops; anything that is not an array becomes an empty list.
  if p ? 'pre_service_stops' and jsonb_typeof(p->'pre_service_stops') = 'array' then
    select coalesce(jsonb_agg(jsonb_build_object(
             'label', coalesce(s->>'label', ''),
             'address', coalesce(s->>'address', ''),
             'lat', case when (s->>'lat') ~ '^-?[0-9]+(\.[0-9]+)?$' then (s->>'lat')::double precision end,
             'lng', case when (s->>'lng') ~ '^-?[0-9]+(\.[0-9]+)?$' then (s->>'lng')::double precision end,
             'return_stop', coalesce((s->>'return_stop') in ('true', 't', '1'), false)
           ) order by ord), '[]'::jsonb)
      into stops
      from jsonb_array_elements(p->'pre_service_stops') with ordinality as t(s, ord)
     where jsonb_typeof(s) = 'object';
    stops := coalesce(stops, '[]'::jsonb);
  elsif p ? 'pre_service_stops' then
    stops := '[]'::jsonb;
  end if;

  insert into public.wash_admin_accounts (id, display_name, role, email, phone, color, active,
                                          home_address, home_lat, home_lng, pre_service_stops, truck_mpg, updated_at)
  values (
    aid,
    coalesce(nullif(trim(p->>'display_name'), ''), 'Team Member'),
    case when p->>'role' in ('owner', 'admin', 'tech') then p->>'role' else 'tech' end,
    coalesce(p->>'email', ''),
    coalesce(p->>'phone', ''),
    coalesce(nullif(trim(p->>'color'), ''), '#38bdf8'),
    coalesce((p->>'active')::boolean, true),
    nullif(trim(coalesce(p->>'home_address', '')), ''),
    case when (p->>'home_lat') ~ '^-?[0-9]+(\.[0-9]+)?$' then (p->>'home_lat')::double precision end,
    case when (p->>'home_lng') ~ '^-?[0-9]+(\.[0-9]+)?$' then (p->>'home_lng')::double precision end,
    coalesce(stops, '[]'::jsonb),
    case when (p->>'truck_mpg') ~ '^[0-9]+(\.[0-9]+)?$' and (p->>'truck_mpg')::numeric > 0 then round((p->>'truck_mpg')::numeric, 2) end,
    now()
  )
  on conflict (id) do update set
    display_name = excluded.display_name,
    role = excluded.role,
    email = excluded.email,
    phone = excluded.phone,
    color = excluded.color,
    active = excluded.active,
    -- Route fields change only when the caller sends them, so activate/deactivate never wipes a tech's route.
    home_address = case when p ? 'home_address' then excluded.home_address else wash_admin_accounts.home_address end,
    home_lat = case when p ? 'home_lat' then excluded.home_lat else wash_admin_accounts.home_lat end,
    home_lng = case when p ? 'home_lng' then excluded.home_lng else wash_admin_accounts.home_lng end,
    pre_service_stops = case when p ? 'pre_service_stops' then excluded.pre_service_stops else wash_admin_accounts.pre_service_stops end,
    truck_mpg = case when p ? 'truck_mpg' then excluded.truck_mpg else wash_admin_accounts.truck_mpg end,
    updated_at = now()
  returning * into rec;
  return to_jsonb(rec);
end $$;

revoke all on function public.pw_admin_save_account(jsonb) from public, anon;
grant execute on function public.pw_admin_save_account(jsonb) to authenticated;
