-- PREPARED, NOT APPLIED. Needs 0055 (library_lookers). Additive: touches no player's cards, Stars or account.
-- The last card of Honey Trap asks "Should we make them as soft toys?" (ed, 29 December 2026). Two things that are never joined up:
--   toy_votes  how many said Aliboo, Jenboo or the pair each day. A number, and nothing about who.
--   toy_news   emails people chose to leave, with the toy they picked, for ONE email if the toys go on sale. Its own list: never add it to
--              app_news or the letters. Once that email is sent, or if no toys are made: truncate public.toy_news;
-- Nobody can read the emails with the site's keys. The owner sees both in the Supabase dashboard, and toy_totals() gives the counts, without
-- emails, to whoever is in library_lookers (/make/look).
create table public.toy_votes (
  day date not null,
  toy text not null check (toy in ('aliboo', 'jenboo', 'pair')),
  votes int not null default 0,
  primary key (day, toy)
);
create table public.toy_news (
  email text primary key check (length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  toy text not null check (toy in ('aliboo', 'jenboo', 'pair')),
  joined_at timestamptz not null default now()
);
create index toy_news_joined on public.toy_news (joined_at);
alter table public.toy_votes enable row level security;
alter table public.toy_news enable row level security;
revoke all on public.toy_votes, public.toy_news from public, anon, authenticated;

create function public.toy_vote(which text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if which is null or which not in ('aliboo', 'jenboo', 'pair') then raise exception 'Which toy?' using errcode = '22023'; end if;
  -- The browser votes once (src/lib/softToys.ts). This is only a brake on a script: raise it if a real day ever gets near.
  insert into public.toy_votes as t (day, toy, votes) values ((now() at time zone 'utc')::date, which, 1)
    on conflict (day, toy) do update set votes = least(20000, t.votes + 1);
end $$;

-- Joining twice looks the same as joining once, so the answer never says whether an address was already there.
create function public.toy_news_join(address text, which text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  mail text := lower(btrim(address));
begin
  if which is null or which not in ('aliboo', 'jenboo', 'pair') then raise exception 'Which toy?' using errcode = '22023'; end if;
  if mail is null or length(mail) > 254 or mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'Not an email address' using errcode = '22023'; end if;
  if (select count(*) from public.toy_news where joined_at > now() - interval '1 hour') >= 1000 then raise exception 'Too many at once' using errcode = '53400'; end if;
  insert into public.toy_news (email, toy) values (mail, which) on conflict do nothing;
end $$;

-- Null for everyone who isn't a looker.
create function public.toy_totals() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when public.library_looker() then (
    select jsonb_object_agg(k.toy, jsonb_build_object(
      'votes', (select coalesce(sum(v.votes), 0) from public.toy_votes v where v.toy = k.toy),
      'emails', (select count(*) from public.toy_news n where n.toy = k.toy)))
    from unnest(array['aliboo', 'jenboo', 'pair']) as k(toy)) end;
$$;
revoke all on function public.toy_vote(text), public.toy_news_join(text, text), public.toy_totals() from public, anon, authenticated;
grant execute on function public.toy_vote(text), public.toy_news_join(text, text) to anon, authenticated;
grant execute on function public.toy_totals() to authenticated;
