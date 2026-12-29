-- Additive. The same daily totals as visit_totals (0049), for the apps. app_count() adds one to a total and stores nothing
-- else: no account, address, device or code for a person. widget/web/src/totals.ts and Totals.java decide when to call it.
-- Nobody can read the totals with the apps' keys. The owner reads the view app_report in the Supabase dashboard.
create table public.app_totals (
  platform text not null check (platform in ('android', 'iphone', 'mac')),
  -- For the app's own columns, the day someone first opened it. For the widget's, the day they first put it on their
  -- home screen. For the last two, simply the day it happened.
  day date not null,
  first_opened int not null default 0,
  gave_spark int not null default 0,
  signed_in int not null default 0,
  opened_next_day int not null default 0,
  opened_week_later int not null default 0,
  widget_placed int not null default 0,
  widget_next_day int not null default 0,
  widget_week_later int not null default 0,
  app_to_site int not null default 0,
  site_to_store int not null default 0,
  primary key (platform, day)
);
alter table public.app_totals enable row level security;
revoke all on public.app_totals from public, anon, authenticated;

create function public.app_count(what text, platform text, day date) returns boolean
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  -- A brake on anyone inflating a day by hand. Raise it if a real day ever gets near.
  most constant int := 20000;
  thing constant text := $1;
  -- Somebody's own calendar can be a day either side of ours.
  age constant int := (now() at time zone 'utc')::date - $3;
begin
  if thing is null or age is null or $2 is null or $2 not in ('android', 'iphone', 'mac') or age < -1 or age > 14
    or thing not in ('new', 'spark', 'signed_in', 'next_day', 'week_later', 'widget', 'widget_next_day', 'widget_week_later', 'to_site', 'to_store')
    or (thing in ('next_day', 'widget_next_day') and age > 2)
    or (thing in ('week_later', 'widget_week_later') and age < 6) then
    return false;
  end if;
  insert into public.app_totals as t (platform, day) values ($2, $3) on conflict (platform, day) do nothing;
  update public.app_totals as t set
    first_opened = least(most, t.first_opened + (thing = 'new')::int),
    gave_spark = least(most, t.gave_spark + (thing = 'spark')::int),
    signed_in = least(most, t.signed_in + (thing = 'signed_in')::int),
    opened_next_day = least(most, t.opened_next_day + (thing = 'next_day')::int),
    opened_week_later = least(most, t.opened_week_later + (thing = 'week_later')::int),
    widget_placed = least(most, t.widget_placed + (thing = 'widget')::int),
    widget_next_day = least(most, t.widget_next_day + (thing = 'widget_next_day')::int),
    widget_week_later = least(most, t.widget_week_later + (thing = 'widget_week_later')::int),
    app_to_site = least(most, t.app_to_site + (thing = 'to_site')::int),
    site_to_store = least(most, t.site_to_store + (thing = 'to_store')::int)
  where t.platform = $2 and t.day = $3;
  return true;
end $$;
revoke all on function public.app_count(text, text, date) from public;
grant execute on function public.app_count(text, text, date) to anon, authenticated;

-- One line a day for each app, newest first. A percentage stays empty until those people have had their chance to come back.
create view public.app_report with (security_invoker = true) as
select platform, day, first_opened, gave_spark, signed_in,
  opened_next_day, case when current_date > day + 2 then round(100.0 * opened_next_day / nullif(first_opened, 0)) end as opened_next_day_percent,
  opened_week_later, case when current_date > day + 14 then round(100.0 * opened_week_later / nullif(first_opened, 0)) end as opened_week_later_percent,
  widget_placed,
  widget_next_day, case when current_date > day + 2 then round(100.0 * widget_next_day / nullif(widget_placed, 0)) end as widget_next_day_percent,
  widget_week_later, case when current_date > day + 14 then round(100.0 * widget_week_later / nullif(widget_placed, 0)) end as widget_week_later_percent,
  app_to_site, site_to_store
from public.app_totals
order by day desc, platform;
revoke all on public.app_report from public, anon, authenticated;
