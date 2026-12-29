-- Additive. One Finiboo looked after by a few friends (/together): two for now, `seats` allows up to five later.
-- It can be one of the sender's own Finiboos, or a new one for both. Sharing one isn't giving it away: the card stays
-- where it is, the friend gets no card, and nothing here touches cards or Stars.
-- Friends reach it by a private link only. There is no list of people and no search. No names: the Finiboo gives each a
-- nickname from a list in the website. Nobody is ever told another friend's account or email, only their seat.
-- The rules of how it feels live in src/together/pal.ts and are worked out from the deeds.
-- The two can type to each other (pal_notes). Only they can read it, it goes after 30 days, either can take back what they
-- said or switch it off, and either can report something: pal_reports, read in the dashboard only.
-- CLOSED TEST: only the accounts in pal_testers can start one or make a link. Anybody else needs a link from one of them.
-- The list starts empty, so it is shut to everyone until an account is added in the dashboard. Accounts never go in this file.
create table public.pals (
  id uuid primary key default gen_random_uuid(),
  -- One the sender has, or empty until the friend opens the link: then they meet a new one together.
  fini int references public.fini_cards (token),
  seats smallint not null default 2 check (seats between 1 and 5),
  code uuid unique default gen_random_uuid(),
  code_until timestamptz not null default now() + interval '14 days',
  -- When the friend said yes. Nothing can be done with it before that.
  born timestamptz,
  created_at timestamptz not null default now()
);
create table public.pal_friends (
  pal uuid not null references public.pals on delete cascade,
  player uuid not null references auth.users on delete cascade,
  seat smallint not null check (seat between 0 and 4),
  nick smallint not null check (nick between 0 and 7),
  knack text not null check (knack in ('hum','cocoa','breathe','brush')),
  -- They've switched messages off, for everyone sharing this one.
  hushed boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (pal, player), unique (pal, seat), unique (pal, nick)
);
create index pal_friends_player on public.pal_friends (player);
create table public.pal_deeds (
  id bigint generated always as identity primary key,
  pal uuid not null references public.pals on delete cascade,
  seat smallint not null check (seat between 0 and 4),
  what text not null check (what in ('treat','fizzy','race','poke','late','hum','cocoa','breathe','brush')),
  at timestamptz not null default now()
);
create index pal_deeds_pal on public.pal_deeds (pal, at);
create table public.pal_notes (
  id bigint generated always as identity primary key,
  pal uuid not null references public.pals on delete cascade,
  seat smallint not null check (seat between 0 and 4),
  -- 'ask' is the Finiboo butting in: `words` is which question (src/together/talk.ts). 'answer' is for the question `reply`.
  kind text not null check (kind in ('say','ask','answer')),
  words text check (char_length(words) between 1 and 300),
  reply bigint references public.pal_notes on delete cascade,
  at timestamptz not null default now(),
  check ((kind = 'answer') = (reply is not null)), check (kind <> 'ask' or words ~ '^[a-z]{2,12}$')
);
create index pal_notes_pal on public.pal_notes (pal, id);
create unique index pal_notes_once on public.pal_notes (reply, seat) where kind = 'answer';
create table public.pal_reports (
  id bigint generated always as identity primary key,
  note bigint not null,
  by_player uuid references auth.users on delete set null,
  about_player uuid references auth.users on delete set null,
  words text not null,
  -- The five messages before it, as {seat, words}.
  before jsonb not null,
  at timestamptz not null default now(),
  dealt_with timestamptz,
  unique (note, by_player)
);
create table public.pal_testers (
  player uuid primary key references auth.users on delete cascade,
  added_at timestamptz not null default now()
);
-- Nobody reads or writes these directly, only through the functions below.
alter table public.pals enable row level security;
alter table public.pal_friends enable row level security;
alter table public.pal_deeds enable row level security;
alter table public.pal_notes enable row level security;
alter table public.pal_reports enable row level security;
alter table public.pal_testers enable row level security;
revoke all on public.pals, public.pal_friends, public.pal_deeds, public.pal_notes, public.pal_reports, public.pal_testers from public, anon, authenticated;

-- What somebody did goes with them, so whoever is asked next is never taken for them. When the last friend goes,
-- or deletes their account, the whole thing goes.
create function public.pal_empty() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  delete from public.pal_deeds d where d.pal = old.pal and d.seat = old.seat;
  delete from public.pal_notes n where n.pal = old.pal; -- all of it: whoever comes next never reads an old conversation
  delete from public.pals p where p.id = old.pal and not exists (select 1 from public.pal_friends f where f.pal = p.id);
  return null;
end $$;
create trigger pal_empty after delete on public.pal_friends for each row execute function public.pal_empty();

create function public.pal_me() returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  return auth.uid();
end $$;

-- Whether you can start one. Only ever about yourself.
create function public.pal_open() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.pal_testers t where t.player = auth.uid());
$$;

create function public.pal_begin(my_knack text, ours int default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := public.pal_me(); p public.pals;
begin
  if not public.pal_open() then raise exception 'This isn''t open yet'; end if;
  perform pg_advisory_xact_lock(hashtextextended('pal' || me::text, 0));
  if (select count(*) from public.pal_friends where player = me) >= 5 then raise exception 'That''s five already'; end if;
  if ours is not null and not exists (select 1 from public.dojo_club c where c.player = me and ours = any (c.cards)) then raise exception 'That one isn''t yours to share'; end if;
  insert into public.pals (fini) values (ours) returning * into p;
  insert into public.pal_friends (pal, player, seat, nick, knack) values (p.id, me, 0, floor(random() * 8), my_knack);
  return jsonb_build_object('id', p.id, 'code', p.code);
end $$;

-- A new link. The old one stops working, whether or not anyone has it.
create function public.pal_invite(which uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := public.pal_me(); fresh uuid;
begin
  if not public.pal_open() then raise exception 'This isn''t open yet'; end if;
  update public.pals p set code = gen_random_uuid(), code_until = now() + interval '14 days'
    where p.id = which and exists (select 1 from public.pal_friends f where f.pal = p.id and f.player = me)
      and (select count(*) from public.pal_friends f where f.pal = p.id) < p.seats returning p.code into fresh;
  if fresh is null then raise exception 'There''s no room'; end if;
  return fresh;
end $$;

-- What somebody holding a link may know before joining: who needs looking after, and which knacks are taken. Null if it no longer works.
create function public.pal_look(code uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('fini', p.fini, 'taken', (select jsonb_agg(f.knack) from public.pal_friends f where f.pal = p.id))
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

create function public.pal_do(which uuid, what text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.pal_me(); mine smallint;
begin
  select f.seat into mine from public.pal_friends f join public.pals p on p.id = f.pal where f.pal = which and f.player = me and p.born is not null;
  if mine is null then raise exception 'Not yours'; end if;
  perform pg_advisory_xact_lock(hashtextextended('pal-do' || which::text, 0));
  if (select count(*) from public.pal_deeds d where d.pal = which and d.seat = mine and d.at > now() - interval '1 day') >= 200 then raise exception 'It needs a rest'; end if;
  delete from public.pal_deeds d where d.pal = which and d.at < now() - interval '7 days';
  insert into public.pal_deeds (pal, seat, what) values (which, mine, pal_do.what);
end $$;

create function public.pal_mine() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.pal_me();
begin
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'fini', p.fini, 'born', p.born is not null, 'me', m.seat,
      'heard', (select max(n.at) from public.pal_notes n where n.pal = p.id and n.seat <> m.seat),
      'friends', (select jsonb_agg(jsonb_build_object('seat', f.seat, 'nick', f.nick, 'knack', f.knack) order by f.seat) from public.pal_friends f where f.pal = p.id),
      'deeds', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'seat', d.seat, 'what', d.what, 'at', d.at) order by d.id)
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
  if others > 0 and p.born is not null then
    insert into public.pals (fini, seats, code, born) values (p.fini, p.seats, null, p.born) returning id into own;
    insert into public.pal_friends (pal, player, seat, nick, knack) values (own, me, 0, f.nick, f.knack);
  end if;
  delete from public.pal_friends x where x.pal = which and x.player = me;
end $$;

-- The seat of whoever is asking, if there is somebody to talk to.
create function public.pal_seat(which uuid) returns smallint language plpgsql stable security definer set search_path = '' as $$
declare me uuid := public.pal_me(); mine smallint;
begin
  select f.seat into mine from public.pal_friends f join public.pals p on p.id = f.pal where f.pal = which and f.player = me and p.born is not null;
  if mine is null then raise exception 'Not yours'; end if;
  return mine;
end $$;

create function public.pal_say(which uuid, kind text, words text, reply bigint default null) returns void language plpgsql security definer set search_path = '' as $$
declare mine smallint := public.pal_seat(which); said text := btrim(words);
begin
  perform pg_advisory_xact_lock(hashtextextended('pal-say' || which::text, 0));
  if (select count(*) from public.pal_friends f where f.pal = which) < 2 then raise exception 'There''s nobody to hear it'; end if;
  if exists (select 1 from public.pal_friends f where f.pal = which and f.hushed) then raise exception 'Messages are off'; end if;
  if (select count(*) from public.pal_notes n where n.pal = which and n.seat = mine and n.at > now() - interval '1 minute') >= 20
    or (select count(*) from public.pal_notes n where n.pal = which and n.seat = mine and n.at > now() - interval '1 day') >= 500 then raise exception 'Slow down a bit'; end if;
  -- The same as wrongWith in src/together/talk.ts.
  if kind <> 'ask' and (said ~* 'https?:|www\.|\S@\S+\.\S|\y[a-z0-9-]+\.(com|net|org|io|gg|co|me|uk|app|ly|tv|xyz)\y' or said ~ '(\+|\y)(\d[\s().-]?){9,}\d\y') then raise exception 'No links, email addresses or phone numbers in here'; end if;
  if kind = 'answer' and not exists (select 1 from public.pal_notes n where n.id = pal_say.reply and n.pal = which and n.kind = 'ask') then raise exception 'That question has gone'; end if;
  if kind = 'ask' and exists (select 1 from public.pal_notes q where q.pal = which and q.kind = 'ask' and not exists (select 1 from public.pal_notes a where a.reply = q.id and a.seat = mine)) then raise exception 'Answer the last one first'; end if;
  delete from public.pal_notes n where n.pal = which and n.at < now() - interval '30 days';
  insert into public.pal_notes (pal, seat, kind, words, reply) values (which, mine, pal_say.kind, said, pal_say.reply);
end $$;

-- An answer comes without its words until you've given your own.
create function public.pal_talk(which uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare mine smallint := public.pal_seat(which);
begin
  return jsonb_build_object('off', (select bool_or(f.hushed) from public.pal_friends f where f.pal = which),
    'mine_off', (select f.hushed from public.pal_friends f where f.pal = which and f.seat = mine),
    'notes', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'seat', n.seat, 'kind', n.kind, 'to', n.reply, 'at', n.at, 'gone', n.words is null,
      'words', case when n.kind = 'answer' and n.seat <> mine and not exists (select 1 from public.pal_notes a where a.reply = n.reply and a.seat = mine) then null else n.words end) order by n.id)
      from (select * from public.pal_notes x where x.pal = which and x.at > now() - interval '30 days' order by x.id desc limit 200) n), '[]'::jsonb));
end $$;

create function public.pal_unsay(note bigint) returns void language plpgsql security definer set search_path = '' as $$
declare n public.pal_notes;
begin
  select * into n from public.pal_notes x where x.id = note;
  if n.id is null or n.kind = 'ask' or n.seat <> public.pal_seat(n.pal) then raise exception 'Not yours'; end if;
  update public.pal_notes x set words = null where x.id = note;
end $$;

-- What was said is copied, so taking it back afterwards doesn't hide it.
create function public.pal_report(note bigint) returns void language plpgsql security definer set search_path = '' as $$
declare n public.pal_notes; mine smallint;
begin
  select * into n from public.pal_notes x where x.id = note;
  if n.id is null then raise exception 'That has gone'; end if;
  mine := public.pal_seat(n.pal);
  if n.kind = 'ask' or n.seat = mine or n.words is null then raise exception 'That can''t be reported'; end if;
  insert into public.pal_reports (note, by_player, about_player, words, before) values (note, public.pal_me(),
    (select f.player from public.pal_friends f where f.pal = n.pal and f.seat = n.seat), n.words,
    coalesce((select jsonb_agg(jsonb_build_object('seat', b.seat, 'words', b.words) order by b.id) from (select * from public.pal_notes x where x.pal = n.pal and x.id < note order by x.id desc limit 5) b), '[]'::jsonb))
    on conflict do nothing;
end $$;

create function public.pal_hush(which uuid, hushed boolean) returns void language plpgsql security definer set search_path = '' as $$
declare mine smallint := public.pal_seat(which);
begin
  update public.pal_friends f set hushed = pal_hush.hushed where f.pal = which and f.seat = mine;
end $$;

revoke all on function public.pal_empty(), public.pal_me(), public.pal_open(), public.pal_begin(text, int), public.pal_invite(uuid), public.pal_look(uuid), public.pal_join(uuid, text), public.pal_do(uuid, text), public.pal_mine(), public.pal_part(uuid), public.pal_seat(uuid), public.pal_say(uuid, text, text, bigint), public.pal_talk(uuid), public.pal_unsay(bigint), public.pal_report(bigint), public.pal_hush(uuid, boolean) from public, anon, authenticated;
grant execute on function public.pal_open(), public.pal_begin(text, int), public.pal_invite(uuid), public.pal_join(uuid, text), public.pal_do(uuid, text), public.pal_mine(), public.pal_part(uuid), public.pal_say(uuid, text, text, bigint), public.pal_talk(uuid), public.pal_unsay(bigint), public.pal_report(bigint), public.pal_hush(uuid, boolean) to authenticated;
-- The link is opened before signing in.
grant execute on function public.pal_look(uuid) to anon, authenticated;
