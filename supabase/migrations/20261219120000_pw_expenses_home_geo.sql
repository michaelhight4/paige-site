-- Expenses ledger, home-base coordinates, and job actuals on admin bootstrap.
-- pw_expenses is already live; keep this idempotent for repo/schema sync.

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

create index if not exists pw_expenses_expense_at on public.pw_expenses (expense_at desc);

alter table public.pw_expenses enable row level security;

drop policy if exists pw_expenses_admin_all on public.pw_expenses;
create policy pw_expenses_admin_all
  on public.pw_expenses
  for all
  to authenticated
  using (exists (select 1 from public.admins a where a.user_id = auth.uid()))
  with check (exists (select 1 from public.admins a where a.user_id = auth.uid()));

grant select, insert, update, delete on public.pw_expenses to authenticated;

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
    'status_log', (select coalesce(jsonb_agg(to_jsonb(l) order by l.changed_at desc), '[]'::jsonb) from public.pw_job_status_log l)
  );
end $$;

create or replace function public.pw_admin_save_settings(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform public.pw_need_admin();
  update public.pw_settings set
    business_name = coalesce(p->>'business_name', business_name),
    home_base_address = coalesce(p->>'home_base_address', home_base_address),
    home_lat = coalesce((p->>'home_lat')::double precision, home_lat),
    home_lng = coalesce((p->>'home_lng')::double precision, home_lng),
    fuel_price_per_gal = coalesce((p->>'fuel_price_per_gal')::numeric, fuel_price_per_gal),
    truck_mpg = coalesce((p->>'truck_mpg')::numeric, truck_mpg),
    minimum_charge = coalesce((p->>'minimum_charge')::numeric, minimum_charge),
    due_repeat_months = coalesce((p->>'due_repeat_months')::int, due_repeat_months),
    sms_enabled = coalesce((p->>'sms_enabled')::boolean, sms_enabled),
    owner_email = coalesce(p->>'owner_email', owner_email),
    owner_phone = coalesce(p->>'owner_phone', owner_phone),
    updated_at = now()
  where id = 1;
  return (select to_jsonb(s) from public.pw_settings s where id = 1);
end $$;

revoke all on function public.pw_admin_bootstrap() from public, anon;
revoke all on function public.pw_admin_save_settings(jsonb) from public, anon;
grant execute on function public.pw_admin_bootstrap() to authenticated;
grant execute on function public.pw_admin_save_settings(jsonb) to authenticated;
