-- PREPARED, NOT APPLIED. ed, 28 December 2026: Marxboo in 1 pack in 10 (it was 1 in 15). Goes after one-month-thirty.sql, together with the website
-- whose Collection page says 1 in 10. Changes that one number in dojo_mat and nothing else. No player's cards or stars are touched.
-- Safe to run twice, and stops without changing anything if dojo_mat isn't what it expects. Not for Gen 1: one-month.sql has 1 in 10 already.
do $patch$
declare
  body text := pg_get_functiondef('public.dojo_mat(uuid,text,int[],int,int,int,uuid,jsonb)'::regprocedure);
begin
  if position('if random()<1.0/10 and' in body) > 0 then return; end if;
  if (length(body)-length(replace(body,'if random()<1.0/15 and','')))/length('if random()<1.0/15 and') <> 1
    then raise exception 'dojo_mat has changed: the 1 in 15 is not there once'; end if;
  execute replace(body,'if random()<1.0/15 and','if random()<1.0/10 and');
end $patch$;
