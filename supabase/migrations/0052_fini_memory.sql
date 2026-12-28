-- Additive. What a player's Finiboos have written down about them from chatting, once the player has said yes: short
-- notes such as "Loves Dune", never the chat itself. One private row each: nobody else can read it, and it goes when
-- the account goes. The player reads, corrects and deletes notes at /memory; a deleted note leaves only its id behind.
-- The rules live in src/game/notes.ts. `version` goes up by one with every save, as in fini_home (0041).
create table public.fini_memory (
  player uuid primary key default auth.uid() references auth.users on delete cascade,
  memory jsonb not null check (jsonb_typeof(memory) = 'object' and length(memory::text) <= 200000),
  version int not null default 1 check (version > 0),
  updated_at timestamptz not null default now()
);
alter table public.fini_memory enable row level security;
revoke all on public.fini_memory from public, anon, authenticated;
grant select, insert, update, delete on public.fini_memory to authenticated;
create policy fini_memory_own on public.fini_memory for all to authenticated
  using (player = (select auth.uid())) with check (player = (select auth.uid()));
