-- Additive. Someone signed in can delete their own account, straight away and for good. Google Play and Apple both ask
-- for this in any app you can sign in to. Every table that belongs to a player hangs on auth.users with "on delete
-- cascade", so cards, stars, treats, names, scores, open swaps and purchases go with it. A new table about a player
-- must do the same. It can only ever delete the caller: it takes no arguments.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  mail text;
begin
  if me is null then raise exception 'Sign in again' using errcode = '28000'; end if;
  select lower(u.email) into mail from auth.users u where u.id = me;
  delete from public.app_news where email = mail;
  delete from auth.users where id = me;
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
