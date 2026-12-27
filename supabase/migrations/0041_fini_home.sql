-- Additive. What a signed-in player shares between fini.boo and the apps besides cards and stars: treats, gear,
-- energy, closeness, the daily gift and the daily jobs. One private row each: nobody else can read it.
-- The rules live in src/world/home.ts. `version` goes up by one with every save, and a save only lands on the
-- version it started from, so two devices can't wipe each other's news.
create table public.fini_home (
  player uuid primary key default auth.uid() references auth.users on delete cascade,
  home jsonb not null check (jsonb_typeof(home) = 'object' and length(home::text) <= 30000),
  version int not null default 1 check (version > 0),
  updated_at timestamptz not null default now()
);
alter table public.fini_home enable row level security;
revoke all on public.fini_home from public, anon, authenticated;
grant select, insert, update on public.fini_home to authenticated;
create policy fini_home_own on public.fini_home for all to authenticated
  using (player = (select auth.uid())) with check (player = (select auth.uid()));
