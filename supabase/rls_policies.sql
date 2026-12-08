-- Wayza Row Level Security (RLS) Policy Setup
-- Applied in Supabase PostgreSQL across all application tables.
-- Note: The Next.js client exclusively uses NEXT_PUBLIC_SUPABASE_ANON_KEY;
-- no service_role keys or database secrets are committed or exposed client-side.

do $$
declare
  t text;
begin
  foreach t in array array[
    'trips',
    'trip_members',
    'stops',
    'journey_legs',
    'expenses',
    'expense_shares',
    'settlements',
    'trip_activity',
    'join_requests',
    'trip_intents'
  ] loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('drop policy if exists "Allow all for authenticated" on public.%I;', t);
    execute format('drop policy if exists "Allow read for anon" on public.%I;', t);
    execute format(
      'create policy "Allow all for authenticated" on public.%I for all to authenticated using (true) with check (true);',
      t
    );
    execute format(
      'create policy "Allow read for anon" on public.%I for select to anon using (true);',
      t
    );
  end loop;
end $$;
