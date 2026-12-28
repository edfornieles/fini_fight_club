-- PREPARED, NOT APPLIED, and not in supabase/migrations on purpose. Marxboo in packs for one month, while the game still has only
-- the first thirty Finiboos. Works on the live database as it is, and stops without changing anything if dojo_mat isn't what it expects.
-- No player's cards or stars are touched. Run it AFTER the website that knows him is live: he is out from that moment,
-- and an older website can't show the collection of anyone who owns him.
-- When the rest of Gen 1 comes (0044), scripts/new-fini/one-month.sql takes over from this.
begin;
-- opens and closes are on the server's clock, so changing the date on a phone does nothing.
create table public.fini_visits (
  token int primary key check (token > 9999),
  opens timestamptz not null,
  closes timestamptz not null,
  stars int not null, -- what retiring one pays, as for others of its rarity
  check (opens < closes)
);
alter table public.fini_visits enable row level security;
revoke all on public.fini_visits from public, anon, authenticated;

do $patch$
declare
  body text := pg_get_functiondef('public.dojo_mat(uuid,text,int[],int,int,int,uuid,jsonb)'::regprocedure);
  -- What is there now, once each, and what it becomes.
  change text[] := array[
    -- A swap can ask for one that has come out, also after its month.
    ['or not wanted=any(deck))',
     'or not (wanted=any(deck) or exists(select from public.fini_visits v where v.token=wanted and now()>=v.opens)))'],
    ['mine.stars:=mine.stars+values_by_card[array_position(deck,giving)];',
     'mine.stars:=mine.stars+coalesce(values_by_card[array_position(deck,giving)],(select v.stars from public.fini_visits v where v.token=giving));'],
    -- While one is here, 1 pack in 15 has it in place of the last card. All thirty take about nine packs to find,
    -- so someone who finds them all has nearly an even chance of meeting it on the way.
    ['order by random() limit 3);',
     $new$order by random() limit 3);
    if random()<1.0/15 and cardinality(mine.cards)>(select cardinality(c.cards) from public.dojo_club c where c.player=me) then
      mine.cards[cardinality(mine.cards)]:=coalesce((select v.token from public.fini_visits v where now()>=v.opens and now()<v.closes
        and not v.token=any(mine.cards) order by random() limit 1),mine.cards[cardinality(mine.cards)]);
    end if;$new$]];
begin
  for i in 1..array_length(change,1) loop
    if (length(body)-length(replace(body,change[i][1],'')))/length(change[i][1]) <> 1
      then raise exception 'dojo_mat has changed: look at "%" again', change[i][1]; end if;
    body:=replace(body,change[i][1],change[i][2]);
  end loop;
  execute body;
end $patch$;

-- Every visitor so far, with its dates. ed, 28 December 2026: they are only found at random in packs, never for a price.
create function public.fini_visitors() returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce(jsonb_agg(jsonb_build_object('token',token,'opens',opens,'closes',closes,'here',now()<closes) order by opens desc),'[]')
  from public.fini_visits where now()>=opens
$$;
revoke all on function public.fini_visitors() from public;
grant execute on function public.fini_visitors() to anon, authenticated;

-- Marxboo (Karl Marx). ed, 28 December 2026: from the day he is published until the end of 31 January.
insert into public.fini_visits (token,opens,closes,stars) values (11818,now(),'2027-02-01 00:00+00',160);
commit;
