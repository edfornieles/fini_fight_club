-- Additive. People apply on /make for the pack of Finiboos to build a game with. The page can only add an application,
-- through game_makers_apply(). Nobody can read them with the site's keys, signed in or not: they are only visible to the
-- project's owner in the Supabase dashboard. The answer never says whether an address was already there.
create table public.game_makers (
  id bigint generated always as identity primary key,
  applied_at timestamptz not null default now(),
  name text not null check (length(name) between 1 and 60),
  email text not null check (length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  idea text not null check (length(idea) between 20 and 1000),
  age text not null check (age in ('14-17', '18+')),
  parent_ok boolean not null default false,
  -- Somebody under 18 has asked at home first.
  check (age = '18+' or parent_ok)
);
create index game_makers_applied on public.game_makers (applied_at);
create index game_makers_email on public.game_makers (email);
alter table public.game_makers enable row level security;
revoke all on public.game_makers from public, anon, authenticated;

create function public.game_makers_apply(who text, address text, plan text, years text, asked_parent boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  mail text := lower(btrim(address));
begin
  -- The privacy page promises that nothing is kept for more than a year.
  delete from public.game_makers where applied_at < now() - interval '1 year';
  -- A brake on anyone filling the list by script.
  if (select count(*) from public.game_makers where applied_at > now() - interval '1 hour') >= 200 then
    raise exception 'Too many at once' using errcode = '53400';
  end if;
  -- A few ideas each. More than that looks the same from outside, but isn't kept.
  if (select count(*) from public.game_makers where email = mail) >= 3 then return; end if;
  insert into public.game_makers (name, email, idea, age, parent_ok)
  values (btrim(who), mail, btrim(plan), years, years = '14-17' and coalesce(asked_parent, false));
end $$;
revoke all on function public.game_makers_apply(text, text, text, text, boolean) from public;
grant execute on function public.game_makers_apply(text, text, text, text, boolean) to anon, authenticated;
