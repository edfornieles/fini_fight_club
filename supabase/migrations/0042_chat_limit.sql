-- Additive. Chatting on fini.boo needs a free sign-in and has a daily limit. api/bud-chat.js calls chat_turn() with
-- the player's own sign-in before each answer: it counts one message and says how many are left today, or -1 when
-- today's are used up. Days turn over at midnight UTC. Only a count is kept, never what was said.
create table public.chat_days (
  player uuid not null references auth.users on delete cascade,
  day date not null default (now() at time zone 'utc')::date,
  used int not null default 0 check (used >= 0),
  primary key (player, day)
);
alter table public.chat_days enable row level security;
revoke all on public.chat_days from public, anon, authenticated;

create function public.chat_turn() returns int
language plpgsql security definer set search_path = '' as $$
declare
  most constant int := 50;
  me uuid := auth.uid();
  today date := (now() at time zone 'utc')::date;
  n int;
begin
  if me is null or coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) then
    raise exception 'Sign in again' using errcode = '42501';
  end if;
  delete from public.chat_days where player = me and day < today;
  insert into public.chat_days as d (player, day, used) values (me, today, 1)
    on conflict (player, day) do update set used = d.used + 1 where d.used < most
    returning used into n;
  return coalesce(most - n, -1);
end $$;
revoke all on function public.chat_turn() from public, anon;
grant execute on function public.chat_turn() to authenticated;
