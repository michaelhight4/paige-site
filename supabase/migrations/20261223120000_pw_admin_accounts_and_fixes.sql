-- Water Works Wash and Cleaning Service: Team Admin Accounts, Per-User Job Assignment, and Admin Save Fixes.
-- [BOT-DECIDED] Stores internal team accounts in public.wash_admin_accounts with text slug IDs ('gary', 'kevin', or generated slugs)
-- and links pw_jobs via assigned_admin_id + denormalized assigned_admin_name so historical assignments survive account edits.

create table if not exists public.wash_admin_accounts (
  id text primary key,
  display_name text not null,
  role text not null default 'tech' check (role in ('owner', 'admin', 'tech')),
  email text not null default '',
  phone text not null default '',
  color text not null default '#38bdf8',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.wash_admin_accounts (id, display_name, role, email, phone, color, active)
values
  ('gary', 'Gary', 'owner', 'Waterworksgulfcoast@gmail.com', '228-383-7645', '#fde047', true),
  ('kevin', 'Kevin', 'tech', '', '', '#38bdf8', true)
on conflict (id) do nothing;

alter table public.wash_admin_accounts enable row level security;

drop policy if exists wash_admin_accounts_admin_all on public.wash_admin_accounts;
create policy wash_admin_accounts_admin_all
  on public.wash_admin_accounts
  for all
  to authenticated
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admins a where a.user_id = auth.uid()));

grant select, insert, update, delete on public.wash_admin_accounts to authenticated;

alter table public.pw_jobs
  add column if not exists assigned_admin_id text references public.wash_admin_accounts(id) on delete set null,
  add column if not exists assigned_admin_name text;

create index if not exists pw_jobs_assigned_admin_id on public.pw_jobs (assigned_admin_id);

-- Align default settings for fresh installs without overwriting customized rows.
alter table public.pw_settings alter column truck_mpg set default 8;
alter table public.pw_settings alter column minimum_charge set default 75;
alter table public.pw_settings alter column owner_email set default 'Waterworksgulfcoast@gmail.com';

create or replace function public.pw_admin_bootstrap()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.pw_need_admin();
  return jsonb_build_object(
    'settings', (select to_jsonb(s) from public.pw_settings s where id = 1),
    'rates', (select coalesce(jsonb_agg(to_jsonb(r)), '[]'::jsonb) from public.pw_rate_table r),
    'chemicals', (select coalesce(jsonb_agg(to_jsonb(c)), '[]'::jsonb) from public.pw_chemicals c),
    'usage', (select coalesce(jsonb_agg(to_jsonb(u)), '[]'::jsonb) from public.pw_chemical_usage u),
    'clients', (select coalesce(jsonb_agg(to_jsonb(c) || jsonb_build_object('surfaces', (
        select coalesce(jsonb_agg(to_jsonb(s)), '[]'::jsonb) from public.pw_client_surfaces s where s.client_id = c.id
      ))), '[]'::jsonb) from public.pw_clients c),
    'jobs', (select coalesce(jsonb_agg(
        to_jsonb(j) || jsonb_build_object(
          'actuals', (select to_jsonb(a) from public.pw_job_actuals a where a.job_id = j.id)
        )
        order by j.created_at desc
      ), '[]'::jsonb) from public.pw_jobs j),
    'status_log', (select coalesce(jsonb_agg(to_jsonb(l) order by l.changed_at desc), '[]'::jsonb) from public.pw_job_status_log l),
    'admin_accounts', (select coalesce(jsonb_agg(to_jsonb(a) order by a.active desc, case a.role when 'owner' then 0 when 'admin' then 1 else 2 end, a.display_name asc), '[]'::jsonb) from public.wash_admin_accounts a)
  );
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
begin
  perform public.pw_need_admin();
  aid := nullif(trim(coalesce(p->>'id', '')), '');
  if aid is null then
    aid := lower(regexp_replace(coalesce(p->>'display_name', 'tech'), '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(gen_random_uuid()::text, 1, 6);
  end if;
  insert into public.wash_admin_accounts (id, display_name, role, email, phone, color, active, updated_at)
  values (
    aid,
    coalesce(nullif(trim(p->>'display_name'), ''), 'Team Member'),
    case when p->>'role' in ('owner', 'admin', 'tech') then p->>'role' else 'tech' end,
    coalesce(p->>'email', ''),
    coalesce(p->>'phone', ''),
    coalesce(nullif(trim(p->>'color'), ''), '#38bdf8'),
    coalesce((p->>'active')::boolean, true),
    now()
  )
  on conflict (id) do update set
    display_name = excluded.display_name,
    role = excluded.role,
    email = excluded.email,
    phone = excluded.phone,
    color = excluded.color,
    active = excluded.active,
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
      completed_at, canceled_at, assigned_admin_id, assigned_admin_name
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
      nullif(p->>'assigned_admin_name', '')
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

revoke all on function public.pw_admin_bootstrap() from public, anon;
revoke all on function public.pw_admin_save_account(jsonb) from public, anon;
revoke all on function public.pw_admin_save_job(jsonb) from public, anon;
grant execute on function public.pw_admin_bootstrap() to authenticated;
grant execute on function public.pw_admin_save_account(jsonb) to authenticated;
grant execute on function public.pw_admin_save_job(jsonb) to authenticated;
