-- Forward fix for Water Works live backend: owner email, SMS columns, and admin write RPCs.
-- Tables stay locked; the browser talks to these SECURITY DEFINER functions after pw_need_admin().

alter table public.pw_jobs add column if not exists sms_sid text;
alter table public.pw_jobs add column if not exists sms_status text;

alter table public.pw_settings alter column owner_email set default 'Waterworksgulfcoast@gmail.com';
update public.pw_settings
set owner_email = 'Waterworksgulfcoast@gmail.com',
    updated_at = now()
where id = 1;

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
    'jobs', (select coalesce(jsonb_agg(to_jsonb(j) order by j.created_at desc), '[]'::jsonb) from public.pw_jobs j),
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

create or replace function public.pw_admin_save_rates(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  perform public.pw_need_admin();
  for r in select * from jsonb_array_elements(coalesce(p, '[]'::jsonb))
  loop
    update public.pw_rate_table set
      rate_per_sqft = coalesce((r->>'rate_per_sqft')::numeric, rate_per_sqft),
      enabled = coalesce((r->>'enabled')::boolean, enabled)
    where surface_type = r->>'surface_type'
      and service_type = r->>'service_type'
      and grime_level = r->>'grime_level';
  end loop;
  return (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from public.pw_rate_table x);
end $$;

create or replace function public.pw_admin_save_chemicals(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare c jsonb;
begin
  perform public.pw_need_admin();
  for c in select * from jsonb_array_elements(coalesce(p, '[]'::jsonb))
  loop
    update public.pw_chemicals set
      cost_per_unit = coalesce((c->>'cost_per_unit')::numeric, cost_per_unit),
      active = coalesce((c->>'active')::boolean, active)
    where id = c->>'id';
  end loop;
  return (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from public.pw_chemicals x);
end $$;

create or replace function public.pw_admin_next_service_id()
returns text language plpgsql security definer set search_path = public as $$
declare prefix text;
begin
  perform public.pw_need_admin();
  select coalesce(service_id_prefix, 'PW') into prefix from public.pw_settings where id = 1;
  return prefix || '-' || nextval('public.pw_service_id_seq')::text;
end $$;

create or replace function public.pw_admin_upsert_client(p jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  cid uuid;
  rec public.pw_clients;
  s jsonb;
begin
  perform public.pw_need_admin();
  cid := nullif(p->>'id', '')::uuid;
  if cid is null then
    insert into public.pw_clients (
      name, phone, email, address, normalized_address, notes, service_id,
      lat, lng, geocode_status, round_trip_miles, mileage_source, sms_opt_in
    ) values (
      coalesce(p->>'name', 'New client'),
      p->>'phone',
      p->>'email',
      coalesce(p->>'address', ''),
      p->>'normalized_address',
      coalesce(p->>'notes', ''),
      coalesce(p->>'service_id', public.pw_admin_next_service_id()),
      nullif(p->>'lat', '')::double precision,
      nullif(p->>'lng', '')::double precision,
      p->>'geocode_status',
      nullif(p->>'round_trip_miles', '')::numeric,
      p->>'mileage_source',
      coalesce((p->>'sms_opt_in')::boolean, true)
    ) returning * into rec;
  else
    update public.pw_clients set
      name = coalesce(p->>'name', name),
      phone = coalesce(p->>'phone', phone),
      email = coalesce(p->>'email', email),
      address = coalesce(p->>'address', address),
      normalized_address = coalesce(p->>'normalized_address', normalized_address),
      notes = coalesce(p->>'notes', notes),
      service_id = coalesce(p->>'service_id', service_id),
      lat = coalesce(nullif(p->>'lat', '')::double precision, lat),
      lng = coalesce(nullif(p->>'lng', '')::double precision, lng),
      geocode_status = coalesce(p->>'geocode_status', geocode_status),
      round_trip_miles = coalesce(nullif(p->>'round_trip_miles', '')::numeric, round_trip_miles),
      mileage_source = coalesce(p->>'mileage_source', mileage_source),
      updated_at = now()
    where id = cid
    returning * into rec;
  end if;

  if p ? 'surfaces' then
    for s in select * from jsonb_array_elements(coalesce(p->'surfaces', '[]'::jsonb))
    loop
      insert into public.pw_client_surfaces (
        client_id, surface_type, sq_ft, default_grime, locked_pressure_wash_price, locked_soft_wash_price, locked_at
      ) values (
        rec.id,
        s->>'surface_type',
        nullif(s->>'sq_ft', '')::numeric,
        s->>'default_grime',
        nullif(s->>'locked_pressure_wash_price', '')::numeric,
        nullif(s->>'locked_soft_wash_price', '')::numeric,
        nullif(s->>'locked_at', '')::timestamptz
      )
      on conflict (client_id, surface_type) do update set
        sq_ft = excluded.sq_ft,
        default_grime = excluded.default_grime,
        locked_pressure_wash_price = coalesce(excluded.locked_pressure_wash_price, public.pw_client_surfaces.locked_pressure_wash_price),
        locked_soft_wash_price = coalesce(excluded.locked_soft_wash_price, public.pw_client_surfaces.locked_soft_wash_price),
        locked_at = coalesce(excluded.locked_at, public.pw_client_surfaces.locked_at);
    end loop;
  end if;

  return to_jsonb(rec) || jsonb_build_object('surfaces', (
    select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from public.pw_client_surfaces x where x.client_id = rec.id
  ));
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

create or replace function public.pw_admin_log_status(p_job_id uuid, p_from text, p_to text, p_note text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare rec public.pw_job_status_log;
begin
  perform public.pw_need_admin();
  insert into public.pw_job_status_log (job_id, from_status, to_status, note)
  values (p_job_id, p_from, p_to, coalesce(p_note, ''))
  returning * into rec;
  return to_jsonb(rec);
end $$;

revoke all on function public.pw_admin_save_rates(jsonb) from public, anon;
revoke all on function public.pw_admin_save_chemicals(jsonb) from public, anon;
revoke all on function public.pw_admin_next_service_id() from public, anon;
revoke all on function public.pw_admin_upsert_client(jsonb) from public, anon;
revoke all on function public.pw_admin_save_job(jsonb) from public, anon;
revoke all on function public.pw_admin_log_status(uuid, text, text, text) from public, anon;

grant execute on function public.pw_admin_bootstrap() to authenticated;
grant execute on function public.pw_admin_save_settings(jsonb) to authenticated;
grant execute on function public.pw_admin_save_rates(jsonb) to authenticated;
grant execute on function public.pw_admin_save_chemicals(jsonb) to authenticated;
grant execute on function public.pw_admin_next_service_id() to authenticated;
grant execute on function public.pw_admin_upsert_client(jsonb) to authenticated;
grant execute on function public.pw_admin_save_job(jsonb) to authenticated;
grant execute on function public.pw_admin_log_status(uuid, text, text, text) to authenticated;
