-- Snapshot of pw-property-lookup results on jobs and clients.
alter table public.pw_jobs add column if not exists property_intel jsonb;
alter table public.pw_clients add column if not exists property_intel jsonb;
comment on column public.pw_jobs.property_intel is 'Snapshot of pw-property-lookup result (projected home/roof sqft, pitch, footprint, parcel, sources) saved at booking.';
comment on column public.pw_clients.property_intel is 'Latest pw-property-lookup result for the client address.';
