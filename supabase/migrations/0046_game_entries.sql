-- Additive. Someone signed in shows us a game they've made (/make/submit): a link, a picture and a few words. They can
-- see how far their own games have got, and nobody else's. Stages and notes are written by the project's owner in the
-- Supabase dashboard. A game only reaches players when it is added to src/lib/games.ts, so a row here opens nothing.
create table public.game_entries (
  id bigint generated always as identity primary key,
  player uuid not null references auth.users on delete cascade,
  -- Which of the player's ten places it has. The picture is <player>/<place>.
  place smallint not null check (place between 0 and 9),
  name text not null check (length(name) between 1 and 24),
  link text not null check (length(link) <= 500 and link ~ '^https://[^\s/@]+\.[^\s/@]+(/\S*)?$'),
  line text not null check (length(line) between 1 and 60),
  colour smallint not null check (colour between 0 and 4),
  stage text not null default 'sent' check (stage in ('sent', 'playing', 'change', 'in', 'no')),
  note text not null default '' check (length(note) <= 600),
  sent_at timestamptz not null default now(),
  unique (player, place)
);
alter table public.game_entries enable row level security;
revoke all on public.game_entries from public, anon, authenticated;
grant select on public.game_entries to authenticated;
create policy game_entries_own on public.game_entries for select to authenticated using (player = (select auth.uid()));

-- Sends a new game, or sends one again after a change was asked for. It starts at the first stage either way.
create function public.game_enter(slot int, title text, address text, words text, tint int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first'; end if;
  insert into public.game_entries as g (player, place, name, link, line, colour)
  values (me, slot, btrim(title), btrim(address), btrim(words), tint)
  on conflict (player, place) do update
    set name = excluded.name, link = excluded.link, line = excluded.line, colour = excluded.colour, stage = 'sent', sent_at = now()
    where g.stage in ('sent', 'change');
  if not found then raise exception 'That place is taken'; end if;
end $$;
revoke all on function public.game_enter(int, text, text, text, int) from public, anon;
grant execute on function public.game_enter(int, text, text, text, int) to authenticated;

-- The pictures: private, small, and at most ten each because the only names allowed are 0 to 9.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('game-pictures', 'game-pictures', false, 3145728, array['image/png', 'image/jpeg']);
create policy game_pictures_see on storage.objects for select to authenticated
  using (bucket_id = 'game-pictures' and name ~ ('^' || (select auth.uid())::text || '/[0-9]$'));
create policy game_pictures_add on storage.objects for insert to authenticated
  with check (bucket_id = 'game-pictures' and name ~ ('^' || (select auth.uid())::text || '/[0-9]$'));
create policy game_pictures_swap on storage.objects for update to authenticated
  using (bucket_id = 'game-pictures' and name ~ ('^' || (select auth.uid())::text || '/[0-9]$'))
  with check (bucket_id = 'game-pictures' and name ~ ('^' || (select auth.uid())::text || '/[0-9]$'));
