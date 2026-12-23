-- Additive. Friendship, diary and Fini names for signed-in players, so they survive a new
-- phone or a cleared browser. One private row each: nobody else can read it.
-- Not kept here: what a player told their Fini in chat, or the player's own nickname.
create table public.fini_bonds (
  player uuid primary key default auth.uid() references auth.users on delete cascade,
  care jsonb not null default '{}' check (jsonb_typeof(care) = 'object' and length(care::text) <= 8000),
  diary jsonb not null default '[]'
    check (case when jsonb_typeof(diary) = 'array' then jsonb_array_length(diary) <= 60 and length(diary::text) <= 24000 else false end),
  names jsonb not null default '{}' check (jsonb_typeof(names) = 'object' and length(names::text) <= 4000),
  updated_at timestamptz not null default now()
);
alter table public.fini_bonds enable row level security;
revoke all on public.fini_bonds from public, anon, authenticated;
grant select, insert, update, delete on public.fini_bonds to authenticated;
create policy fini_bonds_own on public.fini_bonds for all to authenticated
  using (player = (select auth.uid())) with check (player = (select auth.uid()));
