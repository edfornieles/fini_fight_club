-- Additive. Someone signed in can remove the pictures they sent with their own games, and nobody else's. "Delete my account"
-- needs it: 0051 takes the rows, but a file can only be removed through storage, by its owner, while they still have an account.
create policy game_pictures_remove on storage.objects for delete to authenticated
  using (bucket_id = 'game-pictures' and name ~ ('^' || (select auth.uid())::text || '/[0-9]$'));
