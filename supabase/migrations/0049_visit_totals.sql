-- Additive. Daily totals for fini.boo: how many people came for the first time on a day, and how many of those gave a
-- Finiboo a spark, sent a link, came back the next day, or came back a week later. visit_count() adds one to a total and
-- stores nothing else: no account, address, device or code for a person. src/lib/visits.ts decides when to call it.
-- Nobody can read the totals with the site's keys. The owner reads the view visit_report in the Supabase dashboard.
create table public.visit_totals (
  first_day date primary key,
  new_visitors int not null default 0,
  gave_spark int not null default 0,
  sent_link int not null default 0,
  back_next_day int not null default 0,
  back_week_later int not null default 0
);
alter table public.visit_totals enable row level security;
revoke all on public.visit_totals from public, anon, authenticated;

create function public.visit_count(what text, first_day date) returns void
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  -- A brake on anyone inflating a day by hand. Raise it if a real day ever gets near.
  most constant int := 20000;
  thing constant text := $1;
  started constant date := $2;
  -- The visitor's own calendar can be a day either side of ours.
  age constant int := (now() at time zone 'utc')::date - $2;
begin
  if thing is null or age is null or age < -1 or age > 14
    or thing not in ('new', 'spark', 'link', 'next_day', 'week_later')
    or (thing = 'next_day' and age > 2)
    or (thing = 'week_later' and age < 6) then
    return;
  end if;
  insert into public.visit_totals as t (first_day) values (started) on conflict (first_day) do nothing;
  update public.visit_totals as t set
    new_visitors = least(most, t.new_visitors + (thing = 'new')::int),
    gave_spark = least(most, t.gave_spark + (thing = 'spark')::int),
    sent_link = least(most, t.sent_link + (thing = 'link')::int),
    back_next_day = least(most, t.back_next_day + (thing = 'next_day')::int),
    back_week_later = least(most, t.back_week_later + (thing = 'week_later')::int)
  where t.first_day = started;
end $$;
revoke all on function public.visit_count(text, date) from public;
grant execute on function public.visit_count(text, date) to anon, authenticated;

-- One line a day, newest first. A percentage stays empty until that day's visitors have had their chance to come back.
create view public.visit_report with (security_invoker = true) as
select first_day, new_visitors, gave_spark, sent_link,
  back_next_day,
  case when current_date > first_day + 2 then round(100.0 * back_next_day / nullif(new_visitors, 0)) end as next_day_percent,
  back_week_later,
  case when current_date > first_day + 14 then round(100.0 * back_week_later / nullif(new_visitors, 0)) end as week_later_percent
from public.visit_totals
order by first_day desc;
revoke all on public.visit_report from public, anon, authenticated;
