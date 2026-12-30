-- PREPARED, NOT APPLIED. Needs 0055 (library_lookers). Additive: touches no player's cards, Stars or account.
-- ed, 30 December 2026: "is there a way of keep track of how many ppl played and for how long". Daily totals for Honey Trap and nothing about who:
-- no account, address, device or code for a person or a play. src/lib/honeyCount.ts decides when to call honey_count().
-- Nobody can read the totals with the site's keys. honey_totals() gives them to whoever is in library_lookers (/make/look).
create table public.honey_plays (
  day date not null,
  phone boolean not null,
  what text not null,
  n bigint not null default 0,
  primary key (day, phone, what)
);
alter table public.honey_plays enable row level security;
revoke all on public.honey_plays from public, anon, authenticated;

-- 'secs' adds seconds with the game on screen, sent about once a minute. Everything else adds one.
create function public.honey_count(what text, phone boolean, much int default 1) returns void
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare
  -- A brake on anyone inflating a day by hand. Raise it if a real day ever gets near.
  most constant bigint := case when $1 = 'secs' then 20000 * 900 else 20000 end;
  more constant int := case when $1 = 'secs' then least(120, greatest(0, coalesce($3, 0))) else 1 end;
begin
  if $1 is null or $2 is null or more = 0 or $1 not in ('press', 'person', 'start', 'game', 'feast', 'morning', 'damage', 'coup', 'tower', 'comment',
    'won', 'lost', 'share', 'want', 'light', 'm1', 'm5', 'm10', 'm20', 'secs',
    'open', 'ready', 'w5', 'w15', 'w45', 'nogl', 'stuck') then return; end if;
  insert into public.honey_plays as t (day, phone, what, n) values ((now() at time zone 'utc')::date, $2, $1, more)
    on conflict (day, phone, what) do update set n = least(most, t.n + more);
end $$;

-- Null for everyone who isn't a looker. "all" is since the start, "days" the last fourteen that had anything.
create function public.honey_totals() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when public.library_looker() then jsonb_build_object(
    'all', coalesce((select jsonb_object_agg(a.what, jsonb_build_object('phone', a.p, 'computer', a.c)) from (
      select what, coalesce(sum(n) filter (where phone), 0) p, coalesce(sum(n) filter (where not phone), 0) c from public.honey_plays group by what) a), '{}'),
    'days', coalesce((select jsonb_agg(d order by d.day desc) from (
      select day, coalesce(sum(n) filter (where what = 'person'), 0) people, coalesce(sum(n) filter (where what = 'start'), 0) plays, coalesce(sum(n) filter (where what = 'secs'), 0) secs
      from public.honey_plays group by day order by day desc limit 14) d), '[]')) end;
$$;
revoke all on function public.honey_count(text, boolean, int), public.honey_totals() from public, anon, authenticated;
grant execute on function public.honey_count(text, boolean, int) to anon, authenticated;
grant execute on function public.honey_totals() to authenticated;
