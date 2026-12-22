-- The binder held only 3 resting Finis, so a player could buy one pack ever. Room for 60 cards now.
do $$
declare d text;
begin
  select pg_get_functiondef('public.dojo_mat(uuid,text,integer[],integer,integer,integer,uuid,jsonb)'::regprocedure) into d;
  if position('cardinality(mine.cards)>6 ' in d) = 0 then raise exception 'pack cap not found'; end if;
  d := replace(d, 'cardinality(mine.cards)>6 ', 'cardinality(mine.cards)>57 ');
  execute d;
end $$;
