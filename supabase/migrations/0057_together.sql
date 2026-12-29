-- Additive. One Finiboo looked after by a few friends (/together): two for now, `seats` allows up to five later.
-- It is not a card: nobody owns it, so it can't be swapped, won, sold or lost, and nothing here touches cards or Stars.
-- Friends reach it by a private link only. There is no list of people and no search. What friends send each other is a
-- word from a fixed list, so nothing anyone types is ever stored or passed on. No names either: the Finiboo gives each a
-- nickname from a list in the website. Nobody is ever told another friend's account or email, only their seat.
-- The rules of how it feels live in src/together/pal.ts and are worked out from the deeds.
create table public.pals (
  id uuid primary key default gen_random_uuid(),
  -- Empty until the friend opens the link: they meet it together.
  fini int references public.fini_cards (token),
  seats smallint not null default 2 check (seats between 1 and 5),
  code uuid unique default gen_random_uuid(),
  code_until timestamptz not null default now() + interval '14 days',
  born timestamptz,
  created_at timestamptz not null default now()
);
create table public.pal_friends (
  pal uuid not null references public.pals on delete cascade,
  player uuid not null references auth.users on delete cascade,
  seat smallint not null check (seat between 0 and 4),
  nick smallint not null check (nick between 0 and 7),
  knack text not null check (knack in ('hum','cocoa','breathe','brush')),
  joined_at timestamptz not null default now(),
  primary key (pal, player), unique (pal, seat), unique (pal, nick)
);
create index pal_friends_player on public.pal_friends (player);
create table public.pal_deeds (
  id bigint generated always as identity primary key,
  pal uuid not null references public.pals on delete cascade,
  seat smallint not null check (seat between 0 and 4),
  what text not null check (what in ('treat','fizzy','race','poke','late','hum','cocoa','breathe','brush','tell')),
  extra text,
  at timestamptz not null default now(),
  -- The only words that can be passed on.
  check (case when what = 'tell' then coalesce(extra in ('hello','luck','done','sorry','you','me','funny','hug','brave','bored','night','thanks'), false) else extra is null end)
);
create index pal_deeds_pal on public.pal_deeds (pal, at);
-- Nobody reads or writes these directly, only through the functions below.
alter table public.pals enable row level security;
alter table public.pal_friends enable row level security;
alter table public.pal_deeds enable row level security;
revoke all on public.pals, public.pal_friends, public.pal_deeds from public, anon, authenticated;

-- When the last friend goes, or deletes their account, it goes too.
create function public.pal_empty() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.pals p where p.id = old.pal and not exists (select 1 from public.pal_friends f where f.pal = p.id);
  return null;
end $$;
create trigger pal_empty after delete on public.pal_friends for each row execute function public.pal_empty();

create function public.pal_me() returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  return auth.uid();
end $$;

create function public.pal_begin(my_knack text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := public.pal_me(); p public.pals;
begin
  perform pg_advisory_xact_lock(hashtextextended('pal' || me::text, 0));
  if (select count(*) from public.pal_friends where player = me) >= 5 then raise exception 'That''s five already'; end if;
  insert into public.pals default values returning * into p;
  insert into public.pal_friends (pal, player, seat, nick, knack) values (p.id, me, 0, floor(random() * 8), my_knack);
  return jsonb_build_object('id', p.id, 'code', p.code);
end $$;

-- A new link. The old one stops working, whether or not anyone has it.
create function public.pal_invite(which uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := public.pal_me(); fresh uuid;
begin
  update public.pals p set code = gen_random_uuid(), code_until = now() + interval '14 days'
    where p.id = which and exists (select 1 from public.pal_friends f where f.pal = p.id and f.player = me)
      and (select count(*) from public.pal_friends f where f.pal = p.id) < p.seats returning p.code into fresh;
  if fresh is null then raise exception 'There''s no room'; end if;
  return fresh;
end $$;

-- What somebody holding a link may know before joining: which knacks are taken. Null if it no longer works.
create function public.pal_look(code uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('taken', (select jsonb_agg(f.knack) from public.pal_friends f where f.pal = p.id))
    from public.pals p where p.code = pal_look.code and p.code_until > now();
$$;

create function public.pal_join(code uuid, my_knack text) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := public.pal_me(); p public.pals; have int;
begin
  perform pg_advisory_xact_lock(hashtextextended('pal' || me::text, 0));
  select * into p from public.pals x where x.code = pal_join.code and x.code_until > now() for update;
  if p.id is null then raise exception 'That link has been used'; end if;
  if exists (select 1 from public.pal_friends f where f.pal = p.id and f.player = me) then raise exception 'That''s your own link'; end if;
  if (select count(*) from public.pal_friends where player = me) >= 5 then raise exception 'That''s five already'; end if;
  select count(*) into have from public.pal_friends f where f.pal = p.id;
  if have >= p.seats then raise exception 'That link has been used'; end if;
  if exists (select 1 from public.pal_friends f where f.pal = p.id and f.knack = my_knack) and have < 4 then raise exception 'That knack is taken'; end if;
  insert into public.pal_friends (pal, player, seat, nick, knack) values (p.id, me,
    (select min(s) from generate_series(0, 4) s where not exists (select 1 from public.pal_friends f where f.pal = p.id and f.seat = s)),
    (select n from generate_series(0, 7) n where not exists (select 1 from public.pal_friends f where f.pal = p.id and f.nick = n) order by random() limit 1), my_knack);
  update public.pals x set code = null, born = coalesce(born, now()),
    fini = coalesce(fini, (select c.token from public.fini_cards c where c.gen = 1 and c.tier <= 4 and c.token < 10000 order by random() limit 1)) where x.id = p.id;
  return p.id;
end $$;

create function public.pal_do(which uuid, what text, extra text default null) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.pal_me(); mine smallint;
begin
  select f.seat into mine from public.pal_friends f join public.pals p on p.id = f.pal where f.pal = which and f.player = me and p.fini is not null;
  if mine is null then raise exception 'Not yours'; end if;
  perform pg_advisory_xact_lock(hashtextextended('pal-do' || which::text, 0));
  if (select count(*) from public.pal_deeds d where d.pal = which and d.seat = mine and d.at > now() - interval '1 day') >= 200 then raise exception 'It needs a rest'; end if;
  delete from public.pal_deeds d where d.pal = which and d.at < now() - interval '7 days';
  insert into public.pal_deeds (pal, seat, what, extra) values (which, mine, pal_do.what, pal_do.extra);
end $$;

create function public.pal_mine() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.pal_me();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'fini', p.fini, 'me', m.seat,
      'friends', (select jsonb_agg(jsonb_build_object('seat', f.seat, 'nick', f.nick, 'knack', f.knack) order by f.seat) from public.pal_friends f where f.pal = p.id),
      'deeds', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'seat', d.seat, 'what', d.what, 'extra', d.extra, 'at', d.at) order by d.id)
        from (select * from public.pal_deeds x where x.pal = p.id and x.at > now() - interval '7 days' order by x.id desc limit 200) d), '[]'::jsonb)) order by p.created_at)
    from public.pal_friends m join public.pals p on p.id = m.pal where m.player = me), '[]'::jsonb);
end $$;

-- Going your own way. Each keeps it: theirs stays with them, and yours carries on with you. Nothing passes between the
-- two of you again, and the friend isn't sent anything about it.
create function public.pal_part(which uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.pal_me(); f public.pal_friends; p public.pals; others int; own uuid;
begin
  select * into p from public.pals x where x.id = which for update;
  select * into f from public.pal_friends x where x.pal = which and x.player = me;
  if f.player is null then raise exception 'Not yours'; end if;
  select count(*) into others from public.pal_friends x where x.pal = which and x.player <> me;
  if others > 0 and p.fini is not null then
    insert into public.pals (fini, seats, code, born) values (p.fini, p.seats, null, p.born) returning id into own;
    insert into public.pal_friends (pal, player, seat, nick, knack) values (own, me, 0, f.nick, f.knack);
  end if;
  delete from public.pal_friends x where x.pal = which and x.player = me;
  -- What they did goes with them, so whoever is asked next is never taken for them.
  delete from public.pal_deeds d where d.pal = which and d.seat = f.seat;
end $$;

revoke all on function public.pal_empty(), public.pal_me(), public.pal_begin(text), public.pal_invite(uuid), public.pal_look(uuid), public.pal_join(uuid, text), public.pal_do(uuid, text, text), public.pal_mine(), public.pal_part(uuid) from public, anon, authenticated;
grant execute on function public.pal_begin(text), public.pal_invite(uuid), public.pal_join(uuid, text), public.pal_do(uuid, text, text), public.pal_mine(), public.pal_part(uuid) to authenticated;
-- The link is opened before signing in.
grant execute on function public.pal_look(uuid) to anon, authenticated;
