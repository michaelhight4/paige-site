-- Water Works Wash and Cleaning Service schema. Apply in the existing paigegames.net Supabase project.
-- Browser clients use the publishable key only. Tables are locked; admin work goes through pw_admin_* RPCs.
-- Card PAN/CVV are never stored. Only Stripe ids + brand/last4/exp live on pw_clients / pw_jobs.

create extension if not exists pgcrypto;

create table if not exists public.pw_settings (
  id int primary key default 1 check (id = 1),
  business_name text not null default 'Water Works Wash and Cleaning Service',
  home_base_address text not null default 'Gulfport, MS',
  home_lat double precision default 30.3674,
  home_lng double precision default -89.0928,
  fuel_price_per_gal numeric not null default 3.15,
  truck_mpg numeric not null default 16,
  default_labor_rate_per_hr numeric not null default 0,
  labor_enabled boolean not null default false,
  minimum_charge numeric not null default 75,
  service_id_prefix text not null default 'PW',
  sms_template_confirmation text,
  sms_enabled boolean not null default false,
  due_repeat_months int not null default 12,
  owner_phone text,
  owner_email text default 'Waterworksgulfcoast@gmail.com',
  deposit_cents int not null default 2500,
  updated_at timestamptz not null default now()
);

create table if not exists public.pw_rate_table (
  surface_type text not null check (surface_type in ('pad','home','roof')),
  service_type text not null check (service_type in ('pressure_wash','soft_wash')),
  grime_level text not null check (grime_level in ('clean','mild','dirty')),
  rate_per_sqft numeric not null,
  enabled boolean not null default true,
  primary key (surface_type, service_type, grime_level)
);

create table if not exists public.pw_chemicals (
  id text primary key,
  name text not null,
  unit text not null check (unit in ('gal','oz','lb')),
  cost_per_unit numeric not null,
  active boolean not null default true
);

create table if not exists public.pw_chemical_usage (
  chemical_id text not null references public.pw_chemicals(id),
  surface_type text not null,
  service_type text not null,
  grime_level text not null,
  units_per_1000_sqft numeric not null,
  primary key (chemical_id, surface_type, service_type, grime_level)
);

create sequence if not exists public.pw_service_id_seq start 1001;

create table if not exists public.pw_clients (
  id uuid primary key default gen_random_uuid(),
  service_id text unique,
  name text not null,
  phone text,
  email text,
  address text not null,
  normalized_address text,
  lat double precision,
  lng double precision,
  geocode_status text,
  round_trip_miles numeric,
  mileage_source text check (mileage_source in ('osrm','manual','approx')),
  notes text,
  sms_opt_in boolean not null default false,
  stripe_customer_id text,
  stripe_payment_method_id text,
  card_brand text,
  card_last4 text,
  card_exp_month int,
  card_exp_year int,
  property_intel jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pw_clients_addr on public.pw_clients (normalized_address);
create index if not exists pw_clients_sid on public.pw_clients (service_id);

create table if not exists public.pw_client_surfaces (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.pw_clients(id) on delete cascade,
  surface_type text not null check (surface_type in ('pad','home','roof')),
  sq_ft numeric,
  default_grime text check (default_grime in ('clean','mild','dirty')),
  locked_pressure_wash_price numeric,
  locked_soft_wash_price numeric,
  locked_at timestamptz,
  unique (client_id, surface_type)
);

create table if not exists public.pw_jobs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid references public.pw_clients(id),
  service_id text,
  request_type text not null check (request_type in ('on_site_quote','repeat_booking')),
  req_name text, req_phone text, req_email text, req_address text,
  req_services jsonb not null default '[]'::jsonb,
  req_notes text,
  preferred_date date,
  scheduled_date date,
  scheduled_time time,
  status text not null default 'pending_review' check (status in ('pending_review','scheduled','paid','customer_contact','services_declined','payment_not_collected','cancelled')),
  baseline_quote jsonb,
  baseline_frozen_at timestamptz,
  quoted_total numeric,
  adjusted_total numeric,
  amount_paid_cents int not null default 0,
  balance_due_cents int not null default 0,
  payment_method text check (payment_method in ('cash','check','card','other')),
  pay_in_cash boolean not null default false,
  adjustment_note text,
  deposit_amount_cents int not null default 0,
  deposit_status text not null default 'not_required' check (deposit_status in ('not_required','pending','card_on_file','paid','refunded','forfeited')),
  apply_deposit_to_balance boolean not null default true,
  stripe_customer_id text,
  stripe_payment_method_id text,
  stripe_setup_intent_id text,
  stripe_payment_intent_id text,
  card_brand text,
  card_last4 text,
  card_exp_month int,
  card_exp_year int,
  card_on_file boolean not null default false,
  tos_accepted_at timestamptz,
  tos_version text,
  tos_signature_name text,
  inspection_notes text,
  preexisting_damage_flags jsonb not null default '[]'::jsonb,
  sms_opt_in boolean not null default false,
  sms_confirmation_sent_at timestamptz,
  sms_sid text,
  sms_status text,
  property_intel jsonb,
  owner_notified_at timestamptz,
  canceled_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pw_jobs_status on public.pw_jobs (status);
create index if not exists pw_jobs_sched on public.pw_jobs (scheduled_date);

create table if not exists public.pw_job_status_log (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.pw_jobs(id) on delete cascade,
  from_status text, to_status text, note text,
  changed_at timestamptz not null default now()
);

create table if not exists public.pw_job_line_items (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.pw_jobs(id) on delete cascade,
  surface_type text, service_type text, sq_ft numeric, grime_level text,
  rate_per_sqft numeric, line_total numeric, is_baseline boolean default true,
  source text
);

create table if not exists public.pw_job_cost_projections (
  job_id uuid primary key references public.pw_jobs(id) on delete cascade,
  round_trip_miles numeric, fuel_gallons numeric, projected_fuel_cost numeric,
  projected_chem_breakdown jsonb, projected_chem_cost numeric,
  projected_labor_minutes numeric, projected_total_cost numeric,
  projected_revenue numeric, projected_profit numeric, projected_margin_pct numeric,
  computed_at timestamptz not null default now()
);

create table if not exists public.pw_job_actuals (
  job_id uuid primary key references public.pw_jobs(id) on delete cascade,
  resources_used jsonb, actual_miles numeric, actual_fuel_cost numeric,
  actual_chemicals jsonb, actual_labor_minutes numeric, other_cost numeric,
  actual_total_cost numeric, actual_revenue numeric, actual_profit numeric,
  actual_margin_pct numeric, variance_cost numeric, variance_profit numeric,
  variance_margin_pct numeric, notes text, logged_at timestamptz not null default now()
);

create table if not exists public.pw_rate_limit (
  ip_hash text not null, action text not null, window_start timestamptz not null, count int not null default 1,
  primary key (ip_hash, action, window_start)
);

create table if not exists public.pw_sms_log (
  id uuid primary key default gen_random_uuid(),
  job_id uuid, to_masked text, body text, provider_sid text, status text, error text,
  sent_at timestamptz not null default now()
);

create table if not exists public.pw_charge_log (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.pw_jobs(id),
  kind text not null,
  amount_cents int,
  stripe_payment_intent_id text,
  status text,
  error text,
  created_at timestamptz not null default now()
);

-- Lock tables: no direct anon/authenticated access.
do $$
declare t text;
begin
  foreach t in array array[
    'pw_settings','pw_rate_table','pw_chemicals','pw_chemical_usage','pw_clients','pw_client_surfaces',
    'pw_jobs','pw_job_status_log','pw_job_line_items','pw_job_cost_projections','pw_job_actuals',
    'pw_rate_limit','pw_sms_log','pw_charge_log'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Admin gate: reuse the site helper when present.
create or replace function public.pw_need_admin()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if to_regprocedure('paige_private.need()') is not null then
    perform paige_private.need();
  elsif not exists (select 1 from public.admins a where a.user_id = auth.uid()) then
    raise exception 'admin only' using errcode = '42501';
  end if;
end $$;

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
      ), '[]'::jsonb) from public.pw_jobs j)
  );
end $$;

create or replace function public.pw_admin_save_settings(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.pw_need_admin();
  update public.pw_settings set
    home_base_address = coalesce(p->>'home_base_address', home_base_address),
    home_lat = coalesce((p->>'home_lat')::double precision, home_lat),
    home_lng = coalesce((p->>'home_lng')::double precision, home_lng),
    fuel_price_per_gal = coalesce((p->>'fuel_price_per_gal')::numeric, fuel_price_per_gal),
    truck_mpg = coalesce((p->>'truck_mpg')::numeric, truck_mpg),
    minimum_charge = coalesce((p->>'minimum_charge')::numeric, minimum_charge),
    due_repeat_months = coalesce((p->>'due_repeat_months')::int, due_repeat_months),
    sms_enabled = coalesce((p->>'sms_enabled')::boolean, sms_enabled),
    updated_at = now()
  where id = 1;
  return (select to_jsonb(s) from public.pw_settings s where id = 1);
end $$;

create or replace function public.pw_admin_history(p_address text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.pw_need_admin();
  return (
    select coalesce(jsonb_agg(jsonb_build_object('client', to_jsonb(c), 'jobs', (
      select coalesce(jsonb_agg(to_jsonb(j)), '[]'::jsonb) from public.pw_jobs j
      where j.client_id = c.id or j.req_address ilike '%' || p_address || '%'
    ))), '[]'::jsonb)
    from public.pw_clients c
    where p_address is null or p_address = '' or c.normalized_address like '%' || lower(p_address) || '%'
       or c.name ilike '%' || p_address || '%' or c.service_id ilike '%' || p_address || '%'
  );
end $$;

create or replace function public.pw_admin_ledger(p_from date, p_to date)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.pw_need_admin();
  return jsonb_build_object(
    'paid_cents', (select coalesce(sum(amount_paid_cents),0) from public.pw_jobs where status = 'paid' and coalesce(scheduled_date, preferred_date) between p_from and p_to),
    'outstanding', (select count(*) from public.pw_jobs where status = 'payment_not_collected'),
    'jobs', (select coalesce(jsonb_agg(to_jsonb(j)), '[]'::jsonb) from public.pw_jobs j
             where coalesce(scheduled_date, preferred_date) between p_from and p_to)
  );
end $$;

revoke all on function public.pw_need_admin() from public, anon, authenticated;
grant execute on function public.pw_admin_bootstrap() to authenticated;
grant execute on function public.pw_admin_save_settings(jsonb) to authenticated;
grant execute on function public.pw_admin_history(text) to authenticated;
grant execute on function public.pw_admin_ledger(date, date) to authenticated;

-- Seeds: undercut-the-market starter rates, editable in admin.
insert into public.pw_settings (id, business_name, sms_template_confirmation)
values (1, 'Water Works Wash and Cleaning Service', 'Hi {name}, your {services} at {address} is confirmed for {date}. We will call ahead before we arrive. Reply STOP to opt out. – Water Works Wash and Cleaning Service')
on conflict (id) do update set
  business_name = excluded.business_name,
  sms_template_confirmation = coalesce(public.pw_settings.sms_template_confirmation, excluded.sms_template_confirmation);

insert into public.pw_rate_table (surface_type, service_type, grime_level, rate_per_sqft, enabled) values
  ('pad','pressure_wash','clean',0.12,true), ('pad','pressure_wash','mild',0.15,true), ('pad','pressure_wash','dirty',0.19,true),
  ('pad','soft_wash','clean',0.05,true), ('pad','soft_wash','mild',0.07,true), ('pad','soft_wash','dirty',0.09,true),
  ('home','pressure_wash','clean',0.14,true), ('home','pressure_wash','mild',0.18,true), ('home','pressure_wash','dirty',0.23,true),
  ('home','soft_wash','clean',0.06,true), ('home','soft_wash','mild',0.08,true), ('home','soft_wash','dirty',0.09,true),
  ('roof','pressure_wash','clean',0.18,false), ('roof','pressure_wash','mild',0.22,false), ('roof','pressure_wash','dirty',0.28,false),
  ('roof','soft_wash','clean',0.22,true), ('roof','soft_wash','mild',0.27,true), ('roof','soft_wash','dirty',0.33,true)
on conflict do nothing;

insert into public.pw_chemicals (id, name, unit, cost_per_unit, active) values
  ('sh','Sodium hypochlorite (SH)','gal',4.50,true),
  ('surf','Surfactant','oz',0.18,true),
  ('deg','Degreaser','oz',0.22,true)
on conflict do nothing;

create table if not exists public.pw_expenses (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('gas', 'repairs', 'tools', 'chemicals', 'other')),
  amount_cents integer not null check (amount_cents >= 0),
  card_used text not null default '',
  notes text not null default '',
  expense_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id)
);
alter table public.pw_expenses enable row level security;
drop policy if exists pw_expenses_admin_all on public.pw_expenses;
create policy pw_expenses_admin_all on public.pw_expenses for all to authenticated
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admins a where a.user_id = auth.uid()));
grant select, insert, update, delete on public.pw_expenses to authenticated;

insert into public.pw_chemical_usage (chemical_id, surface_type, service_type, grime_level, units_per_1000_sqft) values
  ('sh','pad','pressure_wash','clean',0.15), ('sh','pad','pressure_wash','mild',0.25), ('sh','pad','pressure_wash','dirty',0.40),
  ('deg','pad','pressure_wash','clean',2), ('deg','pad','pressure_wash','mild',4), ('deg','pad','pressure_wash','dirty',6),
  ('sh','home','pressure_wash','clean',0.20), ('sh','home','pressure_wash','mild',0.35), ('sh','home','pressure_wash','dirty',0.50),
  ('surf','home','soft_wash','clean',5), ('surf','home','soft_wash','mild',7), ('surf','home','soft_wash','dirty',10),
  ('sh','roof','soft_wash','clean',0.60), ('sh','roof','soft_wash','mild',0.90), ('sh','roof','soft_wash','dirty',1.20),
  ('surf','roof','soft_wash','clean',6), ('surf','roof','soft_wash','mild',8), ('surf','roof','soft_wash','dirty',12)
on conflict do nothing;
