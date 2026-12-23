-- 0034 let packs fill a binder of 60, but the table still refused more than 9 cards,
-- so a signed-in player's second extra pack failed. Widens the limit; changes no rows.
alter table public.dojo_club drop constraint dojo_club_cards_check;
alter table public.dojo_club add constraint dojo_club_cards_check check (cardinality(cards) between 3 and 60);
