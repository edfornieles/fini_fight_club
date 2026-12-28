-- PREPARED, NOT APPLIED. The next special takes over by itself at the moment the last one leaves: packs, banner and Collection all go by these dates.
-- Put its number in the line marked NUMBER. Run it any day before the change, after one-month-thirty.sql, and only when the live website
-- (and the app) already know that number: an older one can't show the collection of anyone who owns it. Nobody is told about it early.
-- With nobody next, nothing has to be done: the last one leaves and the front page goes back to normal.
-- To call it off before it comes out: delete from public.fini_visits where token = NUMBER and opens > now();
do $next$
declare
  next_one int := null; -- NUMBER
  starts timestamptz;
begin
  select max(closes) into starts from public.fini_visits;
  if next_one is null then raise exception 'Put the number of the next special in first'; end if;
  if starts is null or starts <= now() then raise exception 'Nobody is here now: write its dates out by hand'; end if;
  -- One month in London, where midnight moves with summer time.
  insert into public.fini_visits (token,opens,closes,stars)
  values (next_one, starts, (starts at time zone 'Europe/London' + interval '1 month') at time zone 'Europe/London', 160);
end $next$;
