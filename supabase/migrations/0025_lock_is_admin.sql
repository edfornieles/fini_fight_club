-- 0025_lock_is_admin.sql
-- SECURITY FIX (critical): users_self_update (0001_core.sql:103) has no WITH CHECK
-- and no column restriction, and 0010_admin.sql added `is_admin` to the same
-- table. Any authenticated player could PATCH their own row to is_admin=true and
-- then drive admin-ops (mint CUTE$, resolve/void battles, retire bots).
--
-- RLS WITH CHECK cannot reference the OLD row, so a column-level guard needs a
-- trigger. This blocks ANY change to is_admin unless the caller is the service
-- role (edge functions / admin-ops run as service_role and are exempt).

create or replace function public.guard_is_admin_immutable()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  jwt_role text := coalesce(
    nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'role',
    ''
  );
begin
  -- Block ONLY the attack path: a PostgREST request carrying an end-user JWT
  -- (role 'authenticated' or 'anon') trying to change its own is_admin. Edge
  -- functions run as service_role, and direct SQL admin-seeding (Supabase SQL
  -- editor / migrations, which carry NO jwt claims) are both intentionally
  -- allowed — that's how the first operator is bootstrapped (see 0010_admin.sql).
  if new.is_admin is distinct from old.is_admin
     and jwt_role in ('authenticated', 'anon')
  then
    raise exception 'is_admin cannot be changed by end users'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_is_admin on public.users;
create trigger trg_guard_is_admin
  before update on public.users
  for each row
  execute function public.guard_is_admin_immutable();

-- Defensive: even the self-update policy should re-assert row ownership on the
-- NEW row so a user can't repoint id. (Belt-and-braces with the trigger.)
drop policy if exists users_self_update on public.users;
create policy users_self_update on public.users
  for update
  using ( auth.uid() = id )
  with check ( auth.uid() = id );
