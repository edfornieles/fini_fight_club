-- Friends-only trading. Replaces the body of dojo_mat from 0029; no table or data changes.
-- Before: every signed-in player received up to 48 open offers from everyone.
-- Now: a player receives their own offers, plus the single offer whose id they pass as
-- `listing`. The id is a random uuid that only the seller is given, so it works as a
-- private share link. Whoever holds the link can see that offer and accept it once.
-- Only the final offers query differs from 0029. The signature is unchanged, so the
-- existing grants stay; they are repeated here so this file is safe on its own.
create or replace function public.dojo_mat(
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
      from public.dojo_offers where seller=me or id=listing order by (seller=me) desc,posted desc),
    'activity',array(select jsonb_build_object('id',id,'sent',sent,'received',received,'at',happened)
      from public.dojo_activity where player=me order by happened desc limit 12));
end $$;
revoke all on function public.dojo_mat(uuid,text,int[],int,int,int,uuid,jsonb) from public,anon;
grant execute on function public.dojo_mat(uuid,text,int[],int,int,int,uuid,jsonb) to authenticated;
