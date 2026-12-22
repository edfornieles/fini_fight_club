-- Additive migration for the cute game. All collection writes use the functions below.
create table public.dojo_ghosts (
  id uuid primary key,
  owner_id uuid references auth.users on delete cascade,
  cup_tier text not null check(cup_tier in ('meadow','sunset','moonlit')),
  round int not null check(round between 1 and 5),
  wins int not null check(wins between 0 and 5),
  units jsonb not null check (
    jsonb_typeof(units) = 'object' and units ?& array['attempt','code']
    and (units->>'attempt')::int >= round and length(units::text) <= 320
    and jsonb_typeof(units->'attempt')='number'
    and jsonb_typeof(units->'code')='string'
    and units - 'attempt' - 'code' = '{}'::jsonb
    and units->>'code' ~ '^v1[.][0-9.[:lower:]_-]+(~[0-9.[:lower:]_-]+){2}$'),
  created_at timestamptz not null default now()
);
create index dojo_ghost_match on public.dojo_ghosts(cup_tier,round,(units->>'attempt'),created_at desc);
alter table public.dojo_ghosts enable row level security;
revoke all on public.dojo_ghosts from public,anon,authenticated;
grant select(id,units,cup_tier,round,created_at) on public.dojo_ghosts to anon,authenticated;
create policy dojo_play on public.dojo_ghosts for select using(owner_id is null or owner_id is distinct from auth.uid());
create function public.dojo_publish(batch jsonb) returns void
language plpgsql security definer set search_path='' as $$
begin
  if jsonb_array_length(batch)>50 then raise exception 'Batch too large'; end if;
  if exists(select from jsonb_to_recordset(batch) as g(owner_id uuid)
            where g.owner_id is distinct from auth.uid()) then
    raise exception 'Wrong player';
  end if;
  insert into public.dojo_ghosts(id,owner_id,cup_tier,round,wins,units)
  select g.id,auth.uid(),g.cup_tier,g.round,g.wins,g.units
  from jsonb_to_recordset(batch) as g(id uuid,owner_id uuid,cup_tier text,round int,wins int,units jsonb)
  where true
  on conflict(id) do nothing;
end $$;
revoke all on function public.dojo_publish(jsonb) from public;
grant execute on function public.dojo_publish(jsonb) to anon,authenticated;

create table public.dojo_club (
  player uuid primary key references auth.users on delete cascade,
  cards int[] not null check(cardinality(cards) between 3 and 9),
  stars int not null check(stars>=0)
);
create table public.dojo_offers (
  id uuid primary key default gen_random_uuid(),
  seller uuid not null references public.dojo_club on delete cascade,
  give int not null,
  want int not null check(want<>give),
  posted timestamptz not null default now(),
  unique(seller,give)
);
create table public.dojo_activity (
  id uuid primary key default gen_random_uuid(),
  player uuid not null references public.dojo_club on delete cascade,
  sent int not null, received int not null,
  happened timestamptz not null default now()
);
create index dojo_activity_recent on public.dojo_activity(player,happened desc);
create table public.dojo_credits (
  player uuid references public.dojo_club on delete cascade,
  event uuid, primary key(player,event)
);
alter table public.dojo_club enable row level security;
alter table public.dojo_offers enable row level security;
alter table public.dojo_activity enable row level security;
alter table public.dojo_credits enable row level security;
revoke all on public.dojo_club,public.dojo_offers,public.dojo_activity,public.dojo_credits from public,anon,authenticated;

-- One-time import of the pre-existing device collection. After import the database
-- owns the roster. Battle rewards remain client-scored in this unranked game.
create function public.dojo_mat(
  account uuid, action text default 'view', initial int[] default null, balance int default 0,
  giving int default null, wanted int default null, listing uuid default null,
  credits jsonb default '[]'
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid := auth.uid();
  deck int[] := '{1077,1029,1081,1068,1046,1045,121,1083,1024,1179,1095,10,1214,1004,1052,1075,1145,1030,1563,1071,1565,1207,112,1020,2078,1003,1034,1039,1251,1}';
  values_by_card int[] := '{40,40,160,65,40,40,90,40,40,160,65,65,40,40,90,40,90,40,260,160,260,90,65,40,65,260,160,40,260,65}';
  offer public.dojo_offers%rowtype;
  mine public.dojo_club%rowtype;
  theirs int[];
  gift record;
  i int;
  j int;
begin
  if me is null or account is distinct from me then raise exception 'Sign in again'; end if;
  if not exists(select from public.dojo_club where player=me) then
    if initial is null or array_ndims(initial)<>1 or array_lower(initial,1)<>1 or not (initial <@ deck)
      or cardinality(initial)<>(select count(distinct x) from unnest(initial) x)
      or action <> 'view' then raise exception 'Check your team'; end if;
    insert into public.dojo_club values(me,initial,balance) on conflict do nothing;
  end if;

  if action='accept' then
    select * into offer from public.dojo_offers where id=listing;
    if not found or offer.seller=me or giving is distinct from offer.want or wanted is distinct from offer.give
      then raise exception 'Offer changed'; end if;
  end if;
  -- All operations lock the relevant owners in the same order, then recheck the offer.
  perform 1 from public.dojo_club where player in (me,offer.seller) order by player for update;
  select * into strict mine from public.dojo_club where player=me;
  for gift in select * from jsonb_to_recordset(credits) as x(id uuid,amount int) loop
    -- Positive: stars earned in a battle. Negative: stars spent in the Pantry.
    if gift.amount not between -250 and 95 or gift.amount = 0 then raise exception 'Invalid credit'; end if;
    insert into public.dojo_credits values(me,gift.id) on conflict do nothing;
    if found then mine.stars:=mine.stars+gift.amount; end if;
  end loop;
  if mine.stars < 0 then raise exception 'Not enough stars'; end if;
  i:=array_position(mine.cards,giving);
  j:=array_position(mine.cards,wanted);
  if action in ('list','accept') and (i is null or j is not null or wanted is null or not wanted=any(deck))
    then raise exception 'Check your cards'; end if;
  case action
  when 'view' then null;
  when 'list' then
    insert into public.dojo_offers(seller,give,want) values(me,giving,wanted);
  when 'cancel' then
    delete from public.dojo_offers where seller=me and id=listing;
  when 'swap' then
    if i is null or i>3 or j is null or j<=3 then raise exception 'Check the seats'; end if;
    mine.cards[i]:=wanted;
    mine.cards[j]:=giving;
  when 'retire' then
    if i is null or i<=3 then raise exception 'Only resting friends can retire'; end if;
    mine.cards:=array_remove(mine.cards,giving);
    mine.stars:=mine.stars+values_by_card[array_position(deck,giving)];
  when 'pack' then
    if cardinality(mine.cards)>6 or mine.stars<250 then raise exception 'Need three spaces and 250 stars'; end if;
    mine.cards:=mine.cards||array(select x from unnest(deck) x where not x=any(mine.cards) order by random() limit 3);
    mine.stars:=mine.stars-250;
  when 'accept' then
    perform 1 from public.dojo_offers where id=listing for update;
    if not found then raise exception 'Offer already taken'; end if;
    select cards into strict theirs from public.dojo_club where player=offer.seller;
    if not wanted=any(theirs) or giving=any(theirs) then raise exception 'Offer changed'; end if;
    mine.cards[i]:=wanted;
    update public.dojo_club set cards=array_replace(theirs,wanted,giving) where player=offer.seller;
    insert into public.dojo_activity(player,sent,received) values(me,giving,wanted),(offer.seller,wanted,giving);
  else raise exception 'Unknown action';
  end case;
  if action<>'view' or mine.stars<>(select stars from public.dojo_club where player=me) then
    update public.dojo_club set cards=mine.cards,stars=mine.stars where player=me;
    delete from public.dojo_offers o using public.dojo_club c
      where c.player=o.seller and c.player in (me,offer.seller) and (o.want=any(c.cards) or not o.give=any(c.cards));
  end if;
  return jsonb_build_object('cards',mine.cards,'stars',mine.stars,
    'offers',array(select jsonb_build_object('id',id,'give',give,'want',want,'mine',seller=me)
      from public.dojo_offers order by (seller=me) desc,(want=any(mine.cards) and not give=any(mine.cards)) desc,posted desc limit 48),
    'activity',array(select jsonb_build_object('id',id,'sent',sent,'received',received,'at',happened)
      from public.dojo_activity where player=me order by happened desc limit 12));
end $$;
revoke all on function public.dojo_mat(uuid,text,int[],int,int,int,uuid,jsonb) from public,anon;
grant execute on function public.dojo_mat(uuid,text,int[],int,int,int,uuid,jsonb) to authenticated;

-- Realtime signals the two participants only. The client also refreshes on focus.
grant select on public.dojo_activity to authenticated;
create policy dojo_own_receipts on public.dojo_activity for select to authenticated using(player=auth.uid());
do $$
begin
  if exists(select from pg_publication where pubname='supabase_realtime' and not puballtables)
     and not exists(select from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='dojo_activity')
  then
    alter publication supabase_realtime add table public.dojo_activity;
  end if;
end $$;
