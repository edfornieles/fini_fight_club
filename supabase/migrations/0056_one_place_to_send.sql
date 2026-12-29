-- Additive. One place to send us a game, a 3D thing or anything else (/make/send). All three live in library_entries (0055).
-- An entry's files all carry its `file` as their name and are never written over: <maker>/<file>.glb in library-things,
-- and .zip, .jpg and .png in the new maker-files. The two functions the live pages use keep working the same way.
alter table public.library_entries
  add column kind text not null default 'thing' check (kind in ('game', 'thing', 'other')),
  add column link text check (length(link) <= 500 and link ~ '^https://[^\s/@]+\.[^\s/@]+(/\S*)?$'),
  add column line text not null default '' check (length(line) <= 120),
  add column colour smallint not null default 0 check (colour between 0 and 4),
  add column parts text[] not null default '{glb}' check (parts <@ array['glb', 'zip', 'jpg', 'png']),
  -- May other people use the files? Always yes for a thing or anything else. For a game its maker chooses.
  add column share boolean not null default true,
  add constraint library_entries_whole check (case kind
    when 'thing' then parts = '{glb}' and share
    when 'game' then link is not null and length(line) > 0 and parts && array['jpg', 'png'] and not parts @> '{glb}' and (not share or parts @> '{zip}')
    else length(line) > 0 and parts @> '{zip}' and not parts @> '{glb}' and share end);

create function public.library_send_any(what text, thing uuid, title text, by_name text, words text, has text[], address text default null, tint int default 0, sharing boolean default true, again bigint default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'Sign in first'; end if;
  if what is null or what not in ('game', 'other') then raise exception 'A game or something else'; end if;
  perform pg_advisory_xact_lock(hashtextextended('library' || me::text, 0));
  if coalesce(cardinality(has), 0) = 0 or exists (select 1 from unnest(has) p where not exists (select 1 from storage.objects where bucket_id = 'maker-files' and name = me::text || '/' || thing::text || '.' || p)) then
    raise exception 'The file is missing';
  end if;
  if again is not null then
    update public.library_entries set file = thing, name = btrim(title), credit = btrim(by_name), line = btrim(words), parts = has, link = btrim(address), colour = tint, share = sharing, stage = 'sent', sent_at = now()
      where id = again and maker = me and kind = what and stage in ('sent', 'change');
    if not found then raise exception 'That one can''t be changed'; end if;
  else
    if (select count(*) from public.library_entries where maker = me) >= 30 then raise exception 'That''s thirty already'; end if;
    insert into public.library_entries (maker, kind, file, name, credit, size, line, parts, link, colour, share)
      values (me, what, thing, btrim(title), btrim(by_name), 1, btrim(words), has, btrim(address), tint, sharing);
  end if;
end $$;

-- The same list, with what a game needs. `path` still ends in .glb whatever the kind: it says which files were looked at.
drop function public.library_waiting();
create function public.library_waiting() returns table (id bigint, path text, name text, credit text, size real, stage text, note text, sent_at timestamptz, kind text, link text, line text, colour smallint, parts text[], share boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.library_looker() then raise exception 'Not for you' using errcode = '42501'; end if;
  return query select e.id, e.maker::text || '/' || e.file::text || '.glb', e.name, e.credit, e.size, e.stage, e.note, e.sent_at, e.kind, e.link, e.line, e.colour, e.parts, e.share
    from public.library_entries e order by e.stage <> 'sent', e.sent_at;
end $$;

-- Whichever of an entry's files is asked about.
create or replace function public.library_chosen(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.library_entries where maker::text || '/' || file::text = regexp_replace(path, '\.[a-z]+$', '') and stage in ('yes', 'in'));
$$;

-- The free plan holds 1 GB for the whole project, so this store stops taking files at 700 MB, and at 150 MB from one person.
create function public.maker_room() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(sum((metadata->>'size')::bigint), 0) < 700 * 1048576::bigint
    and coalesce(sum((metadata->>'size')::bigint) filter (where name like auth.uid()::text || '/%'), 0) < 150 * 1048576::bigint
    and count(*) filter (where name like auth.uid()::text || '/%') < 60
  from storage.objects where bucket_id = 'maker-files';
$$;
revoke all on function public.library_send_any(text, uuid, text, text, text, text[], text, int, boolean, bigint), public.library_waiting(), public.maker_room() from public, anon;
grant execute on function public.library_send_any(text, uuid, text, text, text, text[], text, int, boolean, bigint), public.library_waiting(), public.maker_room() to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('maker-files', 'maker-files', false, 52428800, array['application/zip', 'image/png', 'image/jpeg']);
create policy maker_files_see on storage.objects for select to authenticated
  using (bucket_id = 'maker-files' and (name like (select auth.uid())::text || '/%' or (select public.library_looker())));
create policy maker_files_add on storage.objects for insert to authenticated
  with check (bucket_id = 'maker-files' and name ~ ('^' || (select auth.uid())::text || '/[0-9a-f-]{36}\.(zip|png|jpg)$') and public.maker_room());
create policy maker_files_remove on storage.objects for delete to authenticated
  using (bucket_id = 'maker-files' and name like (select auth.uid())::text || '/%' and not public.library_chosen(name));
