-- PREPARED, NOT APPLIED, and not in supabase/migrations on purpose. New specials that can be had for one month.
-- Goes after 0044 (and 0047, if that is in by then): it changes two rules inside dojo_mat and stops if it can't find them.
-- opens and closes are on the server's clock, so changing the date on a phone does nothing.
-- Run it on the day he is published: he is out from that moment.
alter table public.fini_cards add column opens timestamptz, add column closes timestamptz, add column price int,
  add constraint fini_cards_month check ((opens is null and closes is null and price is null)
    or (opens is not null and closes is not null and price is not null and opens < closes and price > 0));

do $patch$
declare
  body text := pg_get_functiondef('public.dojo_mat(uuid,text,int[],int,int,int,uuid,jsonb)'::regprocedure);
  -- What is there now, how many times, and what it becomes.
  change text[] := array[
    -- An ordinary draw never deals a visitor.
    ['where not c.token=any(mine.cards)', '2', 'where c.opens is null and not c.token=any(mine.cards)'],
    -- A device can't claim to have had one before it had an account.
    ['where c.token=x)', '1', 'where c.token=x and c.opens is null)'],
    -- While one is here, 5 packs in 100 have it in place of the third card.
    ['      if picked is null then', '1', $new$      if slot=3 and random()<0.05 then
        picked:=coalesce((select c.token from public.fini_cards c where now()>=c.opens and now()<c.closes
          and not c.token=any(mine.cards) order by random() limit 1),picked);
      end if;
      if picked is null then$new$]];
begin
  for i in 1..array_length(change,1) loop
    if (length(body)-length(replace(body,change[i][1],'')))/length(change[i][1]) <> change[i][2]::int
      then raise exception 'dojo_mat has changed: look at "%" again', change[i][1]; end if;
    body:=replace(body,change[i][1],change[i][3]);
  end loop;
  execute body;
end $patch$;

-- Every visitor so far, with its dates. The sure way to get one: pay its price in Stars while it is here.
create function public.fini_visitors(adopt int default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare mine public.dojo_club%rowtype; cost int;
begin
  if adopt is not null then
    if auth.uid() is null then raise exception 'Sign in again'; end if;
    select * into mine from public.dojo_club where player=auth.uid() for update;
    if not found then raise exception 'Check your team'; end if;
    select price into cost from public.fini_cards where token=adopt and now()>=opens and now()<closes;
    if cost is null then raise exception 'Not here now'; end if;
    if adopt=any(mine.cards) then raise exception 'Already yours'; end if;
    if cardinality(mine.cards)>999 then raise exception 'No space'; end if;
    if mine.stars<cost then raise exception 'Not enough stars'; end if;
    update public.dojo_club set cards=cards||adopt, stars=stars-cost where player=mine.player;
    delete from public.dojo_offers where seller=mine.player and want=adopt;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('token',token,'opens',opens,'closes',closes,'price',price,'here',now()<closes) order by opens desc)
    from public.fini_cards where now()>=opens),'[]');
end $$;
revoke all on function public.fini_visitors(int) from public;
grant execute on function public.fini_visitors(int) to anon, authenticated;

-- Marxboo (Karl Marx). ed, 28 December 2026: from the day he is published until the end of 31 January. Later ones go by
-- calendar months. The price is a suggestion: ed decides.
insert into public.fini_cards (token,tier,opens,closes,price) values (11818,5,now(),'2027-02-01 00:00+00',2500);
