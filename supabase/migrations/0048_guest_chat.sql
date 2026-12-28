-- Additive. Three free chat answers on fini.boo before anyone has to log in. api/bud-chat.js calls guest_chat_turn()
-- before answering someone who isn't signed in. It counts two things for the day (midnight UTC): everybody's free answers
-- together, and those of one network. `visitor` is a scrambled internet address that changes every day; the address itself
-- never gets here. Signed-in players are counted by chat_turn() (0042) as before.
create table public.guest_chat_days (
  day date not null,
  visitor text not null,
  used int not null default 0 check (used >= 0),
  primary key (day, visitor)
);
alter table public.guest_chat_days enable row level security;
revoke all on public.guest_chat_days from public, anon, authenticated;

create function public.guest_chat_turn(visitor text) returns boolean
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  -- What free answers can cost in a day, and how many a school or a family behind one address can share.
  everyone constant int := 2000;
  one_network constant int := 60;
  who constant text := $1;
  today constant date := (now() at time zone 'utc')::date;
begin
  if who is null or who !~ '^[0-9a-f]{32}$' then return false; end if;
  -- Everybody's count first: when that is full, nobody can add rows.
  insert into public.guest_chat_days as d (day, visitor, used) values (today, 'all', 1)
    on conflict (day, visitor) do update set used = d.used + 1 where d.used < everyone;
  if not found then return false; end if;
  insert into public.guest_chat_days as d (day, visitor, used) values (today, who, 1)
    on conflict (day, visitor) do update set used = d.used + 1 where d.used < one_network;
  if not found then
    update public.guest_chat_days as d set used = d.used - 1 where d.day = today and d.visitor = 'all';
    return false;
  end if;
  delete from public.guest_chat_days as d where d.day < today;
  return true;
end $$;
revoke all on function public.guest_chat_turn(text) from public;
grant execute on function public.guest_chat_turn(text) to anon, authenticated;
