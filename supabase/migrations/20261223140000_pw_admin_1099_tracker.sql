-- Water Works: Year-to-Date 1099 contractor payout tracker (Team flags, payout split %, W-9 status, per-job payout override).
-- Idempotent: safe to run more than once.
-- [BOT-DECIDED] Question: default payout split for Kevin? Options: 100% (same as owner), 70%, 60%, 50%.
-- Choice: Kevin starts at 70.00%, clearly labeled [BOT-DECIDED] in the Team tab so Gary can change it in one tap.
--         Gary (owner) stays at 100.00% and is not a 1099 contractor. New team members default to 100.00% and not 1099.
-- [BOT-DECIDED] contractor_payout_cents NULL = compute payout as collected amount x payout_split_pct; a non-null value overrides that one job.

do $$
declare
  had_1099 boolean := exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'wash_admin_accounts' and column_name = 'is_1099_contractor');
  had_split boolean := exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'wash_admin_accounts' and column_name = 'payout_split_pct');
begin
  alter table public.wash_admin_accounts
    add column if not exists is_1099_contractor boolean not null default false,
    add column if not exists payout_split_pct numeric(5,2) not null default 100.00,
    add column if not exists w9_on_file boolean not null default false;
  -- Seed Kevin / Gary only the first time the columns are created, so later edits in the Team tab are never overwritten.
  if not had_1099 then
    update public.wash_admin_accounts set is_1099_contractor = true where id = 'kevin';
    update public.wash_admin_accounts set is_1099_contractor = false where id = 'gary';
  end if;
  if not had_split then
    update public.wash_admin_accounts set payout_split_pct = 70.00 where id = 'kevin';
    update public.wash_admin_accounts set payout_split_pct = 100.00 where id = 'gary';
  end if;
end $$;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'wash_admin_accounts_payout_split_pct_range') then
    alter table public.wash_admin_accounts
      add constraint wash_admin_accounts_payout_split_pct_range check (payout_split_pct >= 0 and payout_split_pct <= 100);
  end if;
end $$;

alter table public.pw_jobs add column if not exists contractor_payout_cents integer;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'pw_jobs_contractor_payout_cents_nonneg') then
    alter table public.pw_jobs
      add constraint pw_jobs_contractor_payout_cents_nonneg check (contractor_payout_cents is null or contractor_payout_cents >= 0);
  end if;
end $$;

comment on column public.pw_jobs.contractor_payout_cents is 'Optional per-job override of the 1099 contractor payout in cents. NULL = collected amount x assigned tech payout_split_pct.';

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
                                          home_address, home_lat, home_lng, pre_service_stops, truck_mpg,
                                          is_1099_contractor, payout_split_pct, w9_on_file, updated_at)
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
    coalesce((p->>'is_1099_contractor') in ('true', 't', '1'), false),
    case when (p->>'payout_split_pct') ~ '^[0-9]+(\.[0-9]+)?$' and (p->>'payout_split_pct')::numeric between 0 and 100
         then round((p->>'payout_split_pct')::numeric, 2) else 100.00 end,
    coalesce((p->>'w9_on_file') in ('true', 't', '1'), false),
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
    -- 1099 fields change only when the caller sends them, so route or activate/deactivate saves never reset them.
    is_1099_contractor = case when p ? 'is_1099_contractor' then excluded.is_1099_contractor else wash_admin_accounts.is_1099_contractor end,
    payout_split_pct = case when p ? 'payout_split_pct' and (p->>'payout_split_pct') ~ '^[0-9]+(\.[0-9]+)?$'
                                 and (p->>'payout_split_pct')::numeric between 0 and 100
                            then excluded.payout_split_pct else wash_admin_accounts.payout_split_pct end,
    w9_on_file = case when p ? 'w9_on_file' then excluded.w9_on_file else wash_admin_accounts.w9_on_file end,
    updated_at = now()
  returning * into rec;
  return to_jsonb(rec);
end $$;

create or replace function public.pw_admin_save_job(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  jid uuid;
  rec public.pw_jobs;
begin
  perform public.pw_need_admin();
  jid := nullif(p->>'id', '')::uuid;
  if jid is null or not exists (select 1 from public.pw_jobs where id = jid) then
    insert into public.pw_jobs (
      id, client_id, service_id, request_type, req_name, req_phone, req_email, req_address,
      req_services, req_notes, preferred_date, scheduled_date, scheduled_time, status,
      baseline_quote, baseline_frozen_at, quoted_total, adjusted_total, amount_paid_cents,
      balance_due_cents, payment_method, pay_in_cash, deposit_amount_cents, deposit_status,
      apply_deposit_to_balance, inspection_notes, preexisting_damage_flags, property_intel,
      completed_at, canceled_at, assigned_admin_id, assigned_admin_name, contractor_payout_cents
    ) values (
      coalesce(jid, gen_random_uuid()),
      nullif(p->>'client_id', '')::uuid,
      p->>'service_id',
      coalesce(p->>'request_type', 'on_site_quote'),
      p->>'req_name', p->>'req_phone', p->>'req_email', p->>'req_address',
      coalesce(p->'req_services', '[]'::jsonb),
      p->>'req_notes',
      nullif(p->>'preferred_date', '')::date,
      nullif(p->>'scheduled_date', '')::date,
      nullif(p->>'scheduled_time', '')::time,
      coalesce(p->>'status', 'scheduled'),
      p->'baseline_quote',
      nullif(p->>'baseline_frozen_at', '')::timestamptz,
      nullif(p->>'quoted_total', '')::numeric,
      nullif(p->>'adjusted_total', '')::numeric,
      coalesce((p->>'amount_paid_cents')::int, 0),
      coalesce((p->>'balance_due_cents')::int, 0),
      p->>'payment_method',
      coalesce((p->>'pay_in_cash')::boolean, false),
      coalesce((p->>'deposit_amount_cents')::int, 0),
      coalesce(p->>'deposit_status', 'not_required'),
      coalesce((p->>'apply_deposit_to_balance')::boolean, true),
      p->>'inspection_notes',
      coalesce(p->'preexisting_damage_flags', '[]'::jsonb),
      p->'property_intel',
      nullif(p->>'completed_at', '')::timestamptz,
      nullif(p->>'canceled_at', '')::timestamptz,
      nullif(p->>'assigned_admin_id', ''),
      nullif(p->>'assigned_admin_name', ''),
      case when (p->>'contractor_payout_cents') ~ '^[0-9]+$' then (p->>'contractor_payout_cents')::int end
    ) returning * into rec;
  else
    update public.pw_jobs set
      client_id = coalesce(nullif(p->>'client_id', '')::uuid, client_id),
      service_id = coalesce(p->>'service_id', service_id),
      req_name = coalesce(p->>'req_name', req_name),
      req_phone = coalesce(p->>'req_phone', req_phone),
      req_email = coalesce(p->>'req_email', req_email),
      req_address = coalesce(p->>'req_address', req_address),
      req_services = coalesce(p->'req_services', req_services),
      req_notes = coalesce(p->>'req_notes', req_notes),
      preferred_date = coalesce(nullif(p->>'preferred_date', '')::date, preferred_date),
      scheduled_date = coalesce(nullif(p->>'scheduled_date', '')::date, scheduled_date),
      scheduled_time = coalesce(nullif(p->>'scheduled_time', '')::time, scheduled_time),
      status = coalesce(p->>'status', status),
      baseline_quote = coalesce(p->'baseline_quote', baseline_quote),
      baseline_frozen_at = coalesce(nullif(p->>'baseline_frozen_at', '')::timestamptz, baseline_frozen_at),
      quoted_total = coalesce(nullif(p->>'quoted_total', '')::numeric, quoted_total),
      adjusted_total = coalesce(nullif(p->>'adjusted_total', '')::numeric, adjusted_total),
      amount_paid_cents = coalesce((p->>'amount_paid_cents')::int, amount_paid_cents),
      balance_due_cents = coalesce((p->>'balance_due_cents')::int, balance_due_cents),
      payment_method = coalesce(p->>'payment_method', payment_method),
      pay_in_cash = coalesce((p->>'pay_in_cash')::boolean, pay_in_cash),
      deposit_status = coalesce(p->>'deposit_status', deposit_status),
      apply_deposit_to_balance = coalesce((p->>'apply_deposit_to_balance')::boolean, apply_deposit_to_balance),
      inspection_notes = coalesce(p->>'inspection_notes', inspection_notes),
      preexisting_damage_flags = coalesce(p->'preexisting_damage_flags', preexisting_damage_flags),
      property_intel = case when p ? 'property_intel' then p->'property_intel' else property_intel end,
      completed_at = case when p ? 'completed_at' then nullif(p->>'completed_at', '')::timestamptz else completed_at end,
      canceled_at = case when p ? 'canceled_at' then nullif(p->>'canceled_at', '')::timestamptz else canceled_at end,
      assigned_admin_id = case when p ? 'assigned_admin_id' then nullif(p->>'assigned_admin_id', '') else assigned_admin_id end,
      assigned_admin_name = case when p ? 'assigned_admin_name' then nullif(p->>'assigned_admin_name', '') else assigned_admin_name end,
      -- Per-job 1099 payout override: only changes when sent; null/blank clears it back to split % math.
      contractor_payout_cents = case when p ? 'contractor_payout_cents'
                                    then case when (p->>'contractor_payout_cents') ~ '^[0-9]+$' then (p->>'contractor_payout_cents')::int end
                                    else contractor_payout_cents end,
      updated_at = now()
    where id = jid
    returning * into rec;
  end if;

  if p ? 'actuals' and jsonb_typeof(p->'actuals') = 'object' then
    insert into public.pw_job_actuals (
      job_id, actual_miles, actual_fuel_cost, actual_chem_cost, other_cost, actual_labor_minutes,
      actual_total_cost, actual_revenue, actual_profit, actual_margin_pct, variance_cost, logged_at
    ) values (
      rec.id,
      nullif(p->'actuals'->>'actual_miles', '')::numeric,
      nullif(p->'actuals'->>'actual_fuel_cost', '')::numeric,
      nullif(p->'actuals'->>'actual_chem_cost', '')::numeric,
      nullif(p->'actuals'->>'other_cost', '')::numeric,
      nullif(p->'actuals'->>'actual_labor_minutes', '')::numeric,
      nullif(p->'actuals'->>'actual_total_cost', '')::numeric,
      nullif(p->'actuals'->>'actual_revenue', '')::numeric,
      nullif(p->'actuals'->>'actual_profit', '')::numeric,
      nullif(p->'actuals'->>'actual_margin_pct', '')::numeric,
      nullif(p->'actuals'->>'variance_cost', '')::numeric,
      now()
    )
    on conflict (job_id) do update set
      actual_miles = excluded.actual_miles,
      actual_fuel_cost = excluded.actual_fuel_cost,
      actual_chem_cost = excluded.actual_chem_cost,
      other_cost = excluded.other_cost,
      actual_labor_minutes = excluded.actual_labor_minutes,
      actual_total_cost = excluded.actual_total_cost,
      actual_revenue = excluded.actual_revenue,
      actual_profit = excluded.actual_profit,
      actual_margin_pct = excluded.actual_margin_pct,
      variance_cost = excluded.variance_cost,
      logged_at = now();
  end if;

  return to_jsonb(rec);
end $$;

revoke all on function public.pw_admin_save_account(jsonb) from public, anon;
revoke all on function public.pw_admin_save_job(jsonb) from public, anon;
grant execute on function public.pw_admin_save_account(jsonb) to authenticated;
grant execute on function public.pw_admin_save_job(jsonb) to authenticated;
