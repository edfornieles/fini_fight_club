-- Additive. People can leave an email address on the home page to hear when the app is out. The page can only add an
-- address through app_news_join(). Nobody can read the list with the site's keys, signed in or not: it is only visible
-- to the project's owner in the Supabase dashboard. Joining twice looks the same as joining once, so the answer never
-- says whether an address was already there.
create table public.app_news (
  email text primary key check (length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  joined_at timestamptz not null default now()
);
create index app_news_joined on public.app_news (joined_at);
alter table public.app_news enable row level security;
revoke all on public.app_news from public, anon, authenticated;

create function public.app_news_join(address text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  mail text := lower(btrim(address));
begin
  if mail is null or length(mail) > 254 or mail !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Not an email address' using errcode = '22023';
  end if;
  -- A brake on anyone filling the list by script.
  if (select count(*) from public.app_news where joined_at > now() - interval '1 hour') >= 1000 then
    raise exception 'Too many at once' using errcode = '53400';
  end if;
  insert into public.app_news (email) values (mail) on conflict do nothing;
end $$;
revoke all on function public.app_news_join(text) from public;
grant execute on function public.app_news_join(text) to anon, authenticated;
