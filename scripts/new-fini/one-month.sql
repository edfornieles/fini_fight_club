-- PREPARED, NOT APPLIED, and not in supabase/migrations on purpose. New specials that can be had for one month.
-- Goes after 0044 (and 0047, if that is in by then): it changes two rules inside dojo_mat and stops if it can't find them.
-- opens and closes are on the server's clock, so changing the date on a phone does nothing.
-- Run it on the day he is published: he is out from that moment.
alter table public.fini_cards add column opens timestamptz, add column closes timestamptz,
  add constraint fini_cards_month check ((opens is null and closes is null) or (opens is not null and closes is not null and opens < closes));

do $patch$
declare
  body text := pg_get_functiondef('public.dojo_mat(uuid,text,int[],int,int,int,uuid,jsonb)'::regprocedure);
  -- What is there now, how many times, and what it becomes.
  change text[] := array[
    -- An ordinary draw never deals a visitor.
    ['where not c.token=any(mine.cards)', '2', 'where c.opens is null and not c.token=any(mine.cards)'],
    -- A device can't claim to have had one before it had an account.
    ['where c.token=x)', '1', 'where c.token=x and c.opens is null)'],
    -- While one is here, 1 pack in 100 has it in place of the third card. Someone who plays about 20 minutes on most days opens
    -- some 60 packs in a month (2.5 a day), so they have nearly an even chance.
    ['      if picked is null then', '1', $new$      if slot=3 and random()<0.01 then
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

-- Every visitor so far, with its dates. ed, 28 December 2026: they are only found at random in packs, never for a price.
create or replace function public.fini_visitors() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('token',token,'opens',opens,'closes',closes,'here',now()<closes) order by opens desc),'[]')
  from public.fini_cards where now()>=opens
$$;
revoke all on function public.fini_visitors() from public;
grant execute on function public.fini_visitors() to anon, authenticated;

-- Marxboo (Karl Marx). ed, 28 December 2026: from the day he is published until the end of 31 January. Later ones go by
-- calendar months. If one-month-thirty.sql came first, everyone in its table comes over with the dates they have there.
do $move$
begin
  if to_regclass('public.fini_visits') is null then
    insert into public.fini_cards (token,tier,opens,closes) values (11818,5,now(),'2027-02-01 00:00+00');
  else
    insert into public.fini_cards (token,tier,opens,closes)
      select v.token, case v.stars when 260 then 6 when 160 then 5 when 90 then 4 when 65 then 3 else 2 end, v.opens, v.closes from public.fini_visits v;
    drop table public.fini_visits;
  end if;
end $move$;
