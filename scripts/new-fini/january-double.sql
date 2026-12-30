-- PREPARED, NOT APPLIED. Marxiboo leaves early and Aliboo and Jenboo take over until the end of 31 January (ed, 29 December 2026).
-- Run it once, straight after a website that knows 11820 and 11821 is live: an older one can't show the collection of anyone who owns them.
-- Nothing else changes. dojo_mat gives 1 pack in 10 one of whoever is here now that the player doesn't have, so having one means the next is the other.
-- Anyone who has Marxiboo keeps him. To bring him back: update public.fini_cards set opens=..., closes=... where token=11818.
-- To undo it: closes=now() for these two, and closes='2027-02-01 00:00+00' for 11818.
do $pair$
begin
  update public.fini_cards set closes=now() where token=11818 and opens<now() and closes>now();
  if not found then raise exception 'Marxiboo is not here now: look at the dates again'; end if;
  insert into public.fini_cards (token,tier,opens,closes) values
    (11820,5,now(),'2027-02-01 00:00+00'),
    (11821,5,now(),'2027-02-01 00:00+00');
end $pair$;
