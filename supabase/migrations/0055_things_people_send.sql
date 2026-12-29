-- Additive. Someone signed in sends us a 3D thing they made (/make/thing), for the open pack. The file is private: only
-- its maker and the people in library_lookers can open it. A yes here puts nothing in the pack; that is a separate step.
-- To let somebody look and decide: insert into library_lookers select id from auth.users where email = '...';
create table public.library_lookers (player uuid primary key references auth.users on delete cascade);
alter table public.library_lookers enable row level security;
revoke all on public.library_lookers from public, anon, authenticated;

create table public.library_entries (
  id bigint generated always as identity primary key,
  maker uuid not null references auth.users on delete cascade,
  -- The file is <maker>/<file>.glb and is never written over, so a yes is always for the thing that was looked at.
  file uuid not null unique,
  name text not null check (length(name) between 1 and 40),
  credit text not null check (length(credit) between 1 and 24 and credit !~ '[@/]'),
  -- Its longest side. A Finiboo is about 1.5.
  size real not null check (size between 0.1 and 4),
  stage text not null default 'sent' check (stage in ('sent', 'change', 'yes', 'in', 'no', 'out')),
  note text not null default '' check (length(note) <= 600),
  sent_at timestamptz not null default now()
);
create index library_entries_maker on public.library_entries (maker);
alter table public.library_entries enable row level security;
revoke all on public.library_entries from public, anon, authenticated;
grant select on public.library_entries to authenticated;
create policy library_entries_own on public.library_entries for select to authenticated using (maker = (select auth.uid()));

-- What has to come out of the pack because its maker deleted their account. It says nothing about who they were.
create table public.library_gone (file uuid primary key, name text not null, gone_at timestamptz not null default now());
alter table public.library_gone enable row level security;
revoke all on public.library_gone from public, anon, authenticated;
create function public.library_forget() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.library_gone (file, name) values (old.file, old.name) on conflict do nothing;
  return old;
end $$;
revoke all on function public.library_forget() from public, anon, authenticated;
create trigger library_forget after delete on public.library_entries for each row when (old.stage in ('in', 'out')) execute function public.library_forget();

create function public.library_looker() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.library_lookers where player = auth.uid());
$$;

-- Sends a new thing, or sends one again after a change was asked for.
create function public.library_send(thing uuid, title text, by_name text, how_big real, again bigint default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first'; end if;
  perform pg_advisory_xact_lock(hashtextextended('library' || me::text, 0));
  if not exists (select 1 from storage.objects where bucket_id = 'library-things' and name = me::text || '/' || thing::text || '.glb') then
    raise exception 'The file is missing';
  end if;
  if again is not null then
    update public.library_entries set file = thing, name = btrim(title), credit = btrim(by_name), size = how_big, stage = 'sent', sent_at = now()
      where id = again and maker = me and stage in ('sent', 'change');
    if not found then raise exception 'That one can''t be changed'; end if;
  else
    if (select count(*) from public.library_entries where maker = me) >= 30 then raise exception 'That''s thirty already'; end if;
    insert into public.library_entries (maker, file, name, credit, size) values (me, thing, btrim(title), btrim(by_name), how_big);
  end if;
end $$;

-- Takes one back, and says which file can now be removed. If it is already in the pack we are told to take it out; if
-- not, it is forgotten straight away.
create function public.library_take_back(entry bigint) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  gone uuid;
begin
  update public.library_entries set stage = 'out' where id = entry and maker = auth.uid() and stage = 'in' returning file into gone;
  if not found then delete from public.library_entries where id = entry and maker = auth.uid() and stage <> 'out' returning file into gone; end if;
  return gone;
end $$;

-- What there is to look at, for the people who decide.
create function public.library_waiting() returns table (id bigint, path text, name text, credit text, size real, stage text, note text, sent_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.library_looker() then raise exception 'Not for you' using errcode = '42501'; end if;
  return query select e.id, e.maker::text || '/' || e.file::text || '.glb', e.name, e.credit, e.size, e.stage, e.note, e.sent_at
    from public.library_entries e order by e.stage <> 'sent', e.sent_at;
end $$;

-- A yes, a no, or the one thing to change. `seen` is the path of the file they were looking at.
create function public.library_judge(entry bigint, seen text, verdict text, words text default '') returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.library_looker() then raise exception 'Not for you' using errcode = '42501'; end if;
  if verdict is null or verdict not in ('yes', 'no', 'change') then raise exception 'Yes, no or change'; end if;
  update public.library_entries set stage = verdict, note = btrim(coalesce(words, ''))
    where id = entry and maker::text || '/' || file::text || '.glb' = seen and stage in ('sent', 'yes', 'no', 'change');
  if not found then raise exception 'It has changed since you opened it'; end if;
end $$;

-- For the storage rules: how many files somebody has, and whether one of them has had its yes.
create function public.library_room() returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 40 from storage.objects where bucket_id = 'library-things' and name like auth.uid()::text || '/%';
$$;
create function public.library_chosen(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.library_entries where maker::text || '/' || file::text || '.glb' = path and stage in ('yes', 'in'));
$$;

revoke all on function public.library_looker(), public.library_send(uuid, text, text, real, bigint), public.library_take_back(bigint), public.library_waiting(),
  public.library_judge(bigint, text, text, text), public.library_room(), public.library_chosen(text) from public, anon;
grant execute on function public.library_looker(), public.library_send(uuid, text, text, real, bigint), public.library_take_back(bigint), public.library_waiting(),
  public.library_judge(bigint, text, text, text), public.library_room(), public.library_chosen(text) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('library-things', 'library-things', false, 5242880, array['model/gltf-binary']);
create policy library_things_see on storage.objects for select to authenticated
  using (bucket_id = 'library-things' and (name like (select auth.uid())::text || '/%' or (select public.library_looker())));
create policy library_things_add on storage.objects for insert to authenticated
  with check (bucket_id = 'library-things' and name ~ ('^' || (select auth.uid())::text || '/[0-9a-f-]{36}\.glb$') and public.library_room());
-- No rule for changing a file: a new version is a new file.
create policy library_things_remove on storage.objects for delete to authenticated
  using (bucket_id = 'library-things' and name like (select auth.uid())::text || '/%' and not public.library_chosen(name));
