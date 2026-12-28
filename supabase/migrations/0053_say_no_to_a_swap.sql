-- A friend can say no to a swap. Until now only the person who made an offer could end it, so an offer to someone who
-- couldn't take it (they own that card already, or the card asked for is their favourite) held the card for good.
-- Now whoever holds the link can turn the offer down. It stops working for everyone, its owner is told why, and the
-- card can be offered again. The offer stays in the owner's list, marked, until they clear it or offer that card again.
-- Adds one empty column and changes four places in dojo_mat. No player's cards, stars or open offers are touched.
-- Works with the website that is live now. Safe to run twice. Run it again after 0044, which replaces dojo_mat.
alter table public.dojo_offers add column if not exists said text check (said in ('no','have','favourite'));

do $$
declare
  d text;
  change text[];
begin
  select pg_get_functiondef('public.dojo_mat(uuid,text,integer[],integer,integer,integer,uuid,jsonb)'::regprocedure) into d;
  if position('when ''decline''' in d) > 0 then return; end if;
  foreach change slice 1 in array array[
    -- An offer that was turned down no longer holds its card.
    array['insert into public.dojo_offers(seller,give,want) values(me,giving,wanted);',
      'delete from public.dojo_offers where seller=me and give=giving and said is not null;
    insert into public.dojo_offers(seller,give,want) values(me,giving,wanted);'],
    -- The id in the link is the only way in, as it is for accepting. An id that doesn't exist gets the same answer.
    array['when ''cancel'' then',
      'when ''decline'',''favourite'' then
    update public.dojo_offers set said=case when give=any(mine.cards) then ''have'' when action=''favourite'' then ''favourite'' else ''no'' end
      where id=listing and seller<>me and said is null;
  when ''cancel'' then'],
    array['perform 1 from public.dojo_offers where id=listing for update;',
      'perform 1 from public.dojo_offers where id=listing and said is null for update;'],
    array['''mine'',seller=me)
      from public.dojo_offers where seller=me or id=listing order',
      '''mine'',seller=me)||case when said is null then ''{}''::jsonb else jsonb_build_object(''said'',said) end
      from public.dojo_offers where seller=me or (id=listing and said is null) order']
  ] loop
    if position(change[1] in d) = 0 then raise exception 'not found in dojo_mat: %', change[1]; end if;
    d := replace(d, change[1], change[2]);
  end loop;
  execute d;
end $$;
