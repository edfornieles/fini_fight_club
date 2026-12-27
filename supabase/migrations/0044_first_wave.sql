-- The first wave of Gen 1: every card a pack can hold now lives in a table, so the next wave is a few rows.
-- Packs draw by rarity (55 common, 25 uncommon, 14 rare, 5 ultra, 1 mythic in 100) instead of evenly, and a
-- collection holds 1,000 cards. Same signature as 0030 with the changes of 0034, 0038 and 0040 in it.
-- Run before the website that knows these cards goes live. No player's cards or stars are touched.
create table public.fini_cards (
  token int primary key,
  tier smallint not null check (tier between 1 and 6),
  gen smallint not null default 1
);
alter table public.fini_cards enable row level security;
revoke all on public.fini_cards from public, anon, authenticated;
insert into public.fini_cards (token, tier) values
--CARDS--;

alter table public.dojo_club drop constraint dojo_club_cards_check;
alter table public.dojo_club add constraint dojo_club_cards_check check (cardinality(cards) between 3 and 1000);

create or replace function public.dojo_mat(
  account uuid, action text default 'view', initial int[] default null, balance int default 0,
  giving int default null, wanted int default null, listing uuid default null,
  credits jsonb default '[]'
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid := auth.uid();
  offer public.dojo_offers%rowtype;
  mine public.dojo_club%rowtype;
  theirs int[];
  gift record;
  i int;
  j int;
  slot int;
  kind int;
  picked int;
begin
  if me is null or account is distinct from me then raise exception 'Sign in again'; end if;
  if not exists(select from public.dojo_club where player=me) then
    if initial is null or array_ndims(initial)<>1 or array_lower(initial,1)<>1 or cardinality(initial)>1000
      or exists(select from unnest(initial) x where not exists(select from public.fini_cards c where c.token=x))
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
    if gift.amount not between -250 and 400 or gift.amount = 0 then raise exception 'Invalid credit'; end if;
    insert into public.dojo_credits values(me,gift.id) on conflict do nothing;
    if found then mine.stars:=mine.stars+gift.amount; end if;
  end loop;
  if mine.stars < 0 then raise exception 'Not enough stars'; end if;
  i:=array_position(mine.cards,giving);
  j:=array_position(mine.cards,wanted);
  if action in ('list','accept') and (i is null or j is not null or wanted is null or not exists(select from public.fini_cards c where c.token=wanted))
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
    mine.stars:=mine.stars+(select (array[40,40,65,90,160,260])[c.tier] from public.fini_cards c where c.token=giving);
  when 'pack' then
    if cardinality(mine.cards)>997 or mine.stars<250 then raise exception 'Need three spaces and 250 stars'; end if;
    -- How rare first, then who. -ln(random())/share picks one rarity of those left, each by its share.
    for slot in 1..3 loop
      select k.tier into kind from (select distinct greatest(c.tier,2) as tier from public.fini_cards c where not c.token=any(mine.cards)) k
        order by -ln(1-random())/(array[0,55,25,14,5,1])[k.tier] limit 1;
      select c.token into picked from public.fini_cards c
        where not c.token=any(mine.cards) and greatest(c.tier,2)=kind order by random() limit 1;
      exit when picked is null;
      mine.cards:=mine.cards||picked;
    end loop;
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
      from public.dojo_offers where seller=me or id=listing order by (seller=me) desc,posted desc),
    'activity',array(select jsonb_build_object('id',id,'sent',sent,'received',received,'at',happened)
      from public.dojo_activity where player=me order by happened desc limit 12));
end $$;
revoke all on function public.dojo_mat(uuid,text,int[],int,int,int,uuid,jsonb) from public,anon;
grant execute on function public.dojo_mat(uuid,text,int[],int,int,int,uuid,jsonb) to authenticated;
