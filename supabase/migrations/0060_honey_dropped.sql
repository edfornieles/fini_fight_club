-- PREPARED, NOT APPLIED. Needs 0059. The same honey_count() with one more word it knows: 'dropped', when a phone's browser closed the page during play.
-- Changes no table, no total and no permission (replacing a function keeps those).
create or replace function public.honey_count(what text, phone boolean, much int default 1) returns void
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  -- A brake on anyone inflating a day by hand. Raise it if a real day ever gets near.
  most constant bigint := case when $1 = 'secs' then 20000 * 900 else 20000 end;
  more constant int := case when $1 = 'secs' then least(120, greatest(0, coalesce($3, 0))) else 1 end;
begin
  if $1 is null or $2 is null or more = 0 or $1 not in ('press', 'person', 'start', 'game', 'feast', 'morning', 'damage', 'coup', 'tower', 'comment',
    'won', 'lost', 'share', 'want', 'light', 'm1', 'm5', 'm10', 'm20', 'secs',
    'open', 'ready', 'w5', 'w15', 'w45', 'nogl', 'stuck', 'dropped') then return; end if;
  insert into public.honey_plays as t (day, phone, what, n) values ((now() at time zone 'utc')::date, $2, $1, more)
    on conflict (day, phone, what) do update set n = least(most, t.n + more);
end $$;
