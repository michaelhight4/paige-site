-- Persist property_intel when admin saves a job after Look Up Property.
-- Columns already exist from the live pw_property_intel migration.

alter table public.pw_jobs add column if not exists property_intel jsonb;
alter table public.pw_clients add column if not exists property_intel jsonb;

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
      apply_deposit_to_balance, inspection_notes, preexisting_damage_flags, property_intel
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
      p->'property_intel'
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
      updated_at = now()
    where id = jid
    returning * into rec;
  end if;

  if p ? 'actuals' then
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

revoke all on function public.pw_admin_save_job(jsonb) from public, anon;
grant execute on function public.pw_admin_save_job(jsonb) to authenticated;
