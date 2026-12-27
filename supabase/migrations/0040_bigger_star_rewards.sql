-- One reward could be at most 95 stars, but the game pays more: the day 7 streak gift is 100, a first
-- Rally cup win up to 120, and winning a Moonlit cup up to 355 (320 + 35 for the battle). The server
-- refused such a reward on every sync, so that player's
-- packs and swaps stayed offline for good. Only this limit changes; no rows are touched.
do $$
declare d text;
begin
  select pg_get_functiondef('public.dojo_mat(uuid,text,integer[],integer,integer,integer,uuid,jsonb)'::regprocedure) into d;
  if position('not between -250 and 95 ' in d) = 0 then raise exception 'credit limit not found'; end if;
  execute replace(d, 'not between -250 and 95 ', 'not between -250 and 400 ');
end $$;
