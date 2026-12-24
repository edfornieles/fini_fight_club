-- Additive. Lets a Fini buy things for its person, under three rules kept here, not in the app:
--   1. adults only   2. off until the player turns it on   3. every purchase needs their own yes.
-- Nobody, including our own server, can write these tables directly: only through the functions below.

create table public.fini_adults (
  player uuid primary key references auth.users on delete cascade,
  adult boolean not null,            -- the birthday itself is never kept
  buying boolean not null default false check (adult or not buying),
  checked_at timestamptz not null default now()
);

create table public.fini_purchases (
  id uuid primary key default gen_random_uuid(),
  player uuid not null references auth.users on delete cascade,
  item text not null check (length(item) between 1 and 200),
  seller text not null check (length(seller) between 1 and 80),
  total_pence integer not null check (total_pence between 1 and 50000), -- everything included, £500 at most
  status text not null default 'asked' check (status in ('asked', 'approved', 'declined', 'buying', 'bought', 'failed')),
  asked_at timestamptz not null default now(),
  decided_at timestamptz
);
create index fini_purchases_player on public.fini_purchases (player, asked_at desc);

alter table public.fini_adults enable row level security;
alter table public.fini_purchases enable row level security;
revoke all on public.fini_adults, public.fini_purchases from public, anon, authenticated, service_role;
grant select on public.fini_adults, public.fini_purchases to authenticated, service_role;
create policy fini_adults_own on public.fini_adults for select to authenticated using (player = (select auth.uid()));
create policy fini_purchases_own on public.fini_purchases for select to authenticated using (player = (select auth.uid()));

-- Player: answer once with a birthday. The first answer stands, so a "no" can't be retried with another date.
create function public.fini_check_age(born date) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); answer boolean;
begin
  if me is null then raise exception 'sign in first'; end if;
  if born is null or born < date '1900-01-01' or born > current_date then raise exception 'not a birthday'; end if;
  insert into public.fini_adults (player, adult)
    values (me, born <= ((now() at time zone 'Europe/London')::date - interval '18 years')::date)
    on conflict (player) do nothing;
  select a.adult into answer from public.fini_adults a where a.player = me;
  return answer;
end $$;

-- Player: turn buying on or off. Off also cancels anything not yet being bought.
create function public.fini_set_buying(allow boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  update public.fini_adults set buying = coalesce(allow, false) where player = me and adult;
  if not found then raise exception 'adults only'; end if;
  if not coalesce(allow, false) then
    update public.fini_purchases set status = 'declined', decided_at = now()
      where player = me and status in ('asked', 'approved');
  end if;
  return coalesce(allow, false);
end $$;

-- Player: yes or no to one purchase, at the total they were shown, within ten minutes of being asked.
create function public.fini_decide(purchase uuid, seen_pence integer, yes boolean) returns text
language plpgsql security definer set search_path = '' as $$
declare answer text;
begin
  update public.fini_purchases p set status = case when yes then 'approved' else 'declined' end, decided_at = now()
    where p.id = purchase and p.player = auth.uid() and p.status = 'asked'
      and (yes is not true or (
        p.total_pence = seen_pence and p.asked_at > now() - interval '10 minutes'
        and exists (select 1 from public.fini_adults a where a.player = p.player and a.adult and a.buying)))
    returning p.status into answer;
  return coalesce(answer, 'expired');
end $$;

-- Server: put a purchase in front of the player.
create function public.fini_ask(who uuid, what text, sold_by text, pence integer) returns uuid
language plpgsql security definer set search_path = '' as $$
declare made uuid;
begin
  if not exists (select 1 from public.fini_adults a where a.player = who and a.adult and a.buying) then
    raise exception 'buying is off';
  end if;
  insert into public.fini_purchases (player, item, seller, total_pence) values (who, what, sold_by, pence) returning id into made;
  return made;
end $$;

-- Server: the only way to start paying. Works once, for exactly the approved total, soon after the yes.
create function public.fini_claim(purchase uuid, pence integer) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.fini_purchases p set status = 'buying'
    where p.id = purchase and p.status = 'approved' and p.total_pence = pence
      and p.decided_at > now() - interval '10 minutes'
      and exists (select 1 from public.fini_adults a where a.player = p.player and a.adult and a.buying);
  return found;
end $$;

-- Server: how it went.
create function public.fini_finish(purchase uuid, worked boolean) returns void
language sql security definer set search_path = '' as $$
  update public.fini_purchases set status = case when worked then 'bought' else 'failed' end
    where id = purchase and status = 'buying';
$$;

revoke execute on function public.fini_check_age(date), public.fini_set_buying(boolean), public.fini_decide(uuid, integer, boolean),
  public.fini_ask(uuid, text, text, integer), public.fini_claim(uuid, integer), public.fini_finish(uuid, boolean)
  from public, anon, authenticated, service_role;
grant execute on function public.fini_check_age(date), public.fini_set_buying(boolean), public.fini_decide(uuid, integer, boolean) to authenticated;
grant execute on function public.fini_ask(uuid, text, text, integer), public.fini_claim(uuid, integer), public.fini_finish(uuid, boolean) to service_role;
