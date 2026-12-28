-- The first wave of Gen 1: every card a pack can hold now lives in a table, so the next wave is a few rows.
-- Packs draw by rarity (55 common, 25 uncommon, 14 rare, 5 ultra, 1 mythic in 100) instead of evenly, and a
-- collection holds 3,000 cards. Same signature as 0030 with the changes of 0034, 0038 and 0040 in it.
-- A new collection takes in what the device had, up to what a device can collect (START in src/world/packs.ts).
-- Anything over that is left out rather than refused, so nobody is locked out of their account.
-- Run before the website that knows these cards goes live. No player's cards or stars are touched.
create table public.fini_cards (
  token int primary key,
  tier smallint not null check (tier between 1 and 6),
  gen smallint not null default 1
);
alter table public.fini_cards enable row level security;
revoke all on public.fini_cards from public, anon, authenticated;
insert into public.fini_cards (token, tier) values
  (0,2), (1,3), (2,3), (10,3), (12,3), (13,4), (23,3), (50,1), (74,1), (100,1), (104,3), (106,2), (109,1), (112,3), (115,1), (117,2),
  (120,1), (121,4), (124,4), (128,1), (148,4), (159,6), (168,4), (173,1), (191,1), (193,3), (216,5), (229,3), (238,4), (239,3), (243,2),
  (245,4), (257,3), (272,1), (276,1), (278,2), (289,1), (303,5), (312,2), (322,1), (332,1), (351,2), (355,2), (360,1), (361,4), (362,5),
  (382,2), (385,1), (389,3), (397,2), (400,3), (410,4), (431,3), (440,5), (441,2), (443,4), (450,2), (463,5), (476,2), (478,3), (482,2),
  (488,4), (498,4), (513,1), (519,2), (522,5), (530,1), (535,3), (550,2), (568,3), (577,4), (580,2), (582,4), (593,3), (617,4), (620,4),
  (661,1), (665,3), (672,3), (678,5), (679,1), (693,3), (704,5), (710,5), (731,4), (733,2), (750,4), (754,2), (764,3), (772,5), (780,1),
  (790,2), (799,4), (807,4), (824,1), (827,4), (833,1), (840,2), (848,2), (862,1), (878,1), (880,5), (892,1), (975,1), (983,3), (990,1),
  (998,3), (1001,3), (1002,2), (1003,6), (1004,2), (1005,1), (1007,2), (1009,2), (1010,3), (1011,1), (1012,1), (1013,1), (1014,3), (1015,1),
  (1016,2), (1018,4), (1020,1), (1021,2), (1022,2), (1023,2), (1024,1), (1025,2), (1027,2), (1028,3), (1029,2), (1030,2), (1031,2),
  (1032,4), (1033,1), (1034,5), (1037,1), (1038,1), (1039,2), (1042,1), (1044,5), (1045,2), (1046,1), (1047,1), (1048,3), (1051,3),
  (1052,4), (1053,3), (1056,2), (1058,2), (1059,3), (1061,3), (1062,4), (1064,1), (1068,3), (1069,2), (1070,2), (1071,5), (1074,1),
  (1075,2), (1077,1), (1079,3), (1081,5), (1083,1), (1084,2), (1087,1), (1090,4), (1091,2), (1093,1), (1095,3), (1098,4), (1100,3),
  (1102,4), (1105,3), (1108,1), (1109,2), (1111,1), (1114,2), (1123,3), (1125,3), (1127,1), (1130,1), (1134,4), (1138,2), (1140,1),
  (1145,4), (1152,1), (1159,4), (1160,1), (1161,3), (1172,1), (1179,5), (1180,3), (1187,5), (1189,4), (1192,4), (1195,2), (1203,1),
  (1205,3), (1207,4), (1214,1), (1216,4), (1217,2), (1237,6), (1247,1), (1251,6), (1254,5), (1259,2), (1260,1), (1261,1), (1265,2),
  (1268,1), (1269,1), (1278,4), (1291,2), (1294,2), (1302,3), (1305,3), (1310,2), (1314,3), (1319,3), (1346,1), (1375,1), (1377,1),
  (1394,1), (1401,2), (1403,6), (1416,3), (1417,4), (1420,3), (1434,4), (1435,1), (1439,4), (1443,3), (1468,4), (1480,3), (1490,5),
  (1491,4), (1495,2), (1513,1), (1525,4), (1528,3), (1537,4), (1546,4), (1562,3), (1563,6), (1565,6), (1568,4), (1575,1), (1584,2),
  (1589,4), (1593,5), (1610,3), (1619,1), (1624,3), (1625,1), (1634,4), (1638,1), (1658,4), (1662,3), (1663,2), (1666,4), (1674,4),
  (1676,3), (1693,3), (1704,1), (1719,3), (1720,2), (1725,4), (1738,2), (1739,4), (1740,4), (1743,1), (1755,3), (1760,4), (1778,5),
  (1782,5), (1788,4), (1803,2), (1822,2), (1829,4), (1830,3), (1866,3), (1867,1), (1870,3), (1877,2), (1879,2), (1880,2), (1889,2),
  (1901,2), (1905,4), (1918,2), (1922,1), (1945,4), (1946,4), (1952,3), (1982,1), (1990,2), (1995,1), (2012,2), (2018,3), (2026,4),
  (2032,5), (2043,3), (2056,2), (2064,4), (2068,5), (2078,3), (2092,1), (2098,4), (2102,1), (2109,3), (2110,4), (2115,3), (2128,4),
  (2149,4), (2167,4), (2169,2), (2197,2), (2203,6), (2207,1), (2222,1), (2225,3), (2231,4), (2235,4), (2256,4), (2257,1), (2265,2),
  (2274,3), (2277,2), (2279,1), (2298,2), (2315,2), (2346,3), (2347,4), (2357,1), (2361,2), (2384,6), (2386,4), (2387,1), (2389,2),
  (2390,1), (2402,2), (2409,4), (2413,1), (2419,2), (2432,5), (2452,3), (2465,3), (2470,1), (2473,2), (2483,4), (2485,4), (2519,4),
  (2520,2), (2531,3), (2550,3), (2576,3), (2579,2), (2591,3), (2592,5), (2606,3), (2620,3), (2634,3), (2637,5), (2639,6), (2650,1),
  (2653,4), (2658,2), (2666,1), (2668,1), (2670,2), (2672,1), (2674,4), (2685,2), (2689,2), (2700,3), (2703,4), (2714,3), (2728,3),
  (2734,1), (2759,3), (2762,4), (2768,1), (2769,2), (2785,2), (2802,1), (2832,5), (2847,2), (2854,2), (2866,1), (2878,1), (2881,3),
  (2891,3), (2912,1), (2914,5), (2920,2), (2932,4), (2939,1), (2941,2), (2949,4), (2952,4), (2974,2), (2978,4), (2981,3), (3003,1),
  (3031,1), (3034,5), (3036,2), (3047,3), (3069,4), (3078,2), (3090,4), (3106,2), (3115,2), (3118,4), (3135,1), (3137,2), (3148,2),
  (3151,2), (3160,5), (3165,1), (3185,5), (3205,4), (3211,2), (3216,2), (3232,4), (3237,2), (3249,1), (3268,5), (3271,2), (3276,3),
  (3280,3), (3286,1), (3288,1), (3318,1), (3328,6), (3353,4), (3354,1), (3371,6), (3375,3), (3399,3), (3410,2), (3412,2), (3414,2),
  (3420,4), (3431,1), (3433,2), (3437,2), (3443,3), (3446,2), (3454,1), (3461,2), (3462,1), (3480,2), (3486,3), (3500,4), (3526,2),
  (3585,3), (3643,4), (3647,6), (3660,5), (3666,2), (3677,4), (3683,5), (3684,5), (3689,1), (3703,3), (3733,3), (3736,1), (3747,2),
  (3758,3), (3765,1), (3779,2), (3787,3), (3793,3), (3798,2), (3806,3), (3807,3), (3815,3), (3817,3), (3818,3), (3822,6), (3829,4),
  (3831,3), (3835,3), (3859,1), (3863,1), (3879,2), (3885,2), (3886,4), (3888,2), (3907,3), (3921,5), (3925,3), (3940,5), (3942,4),
  (3946,5), (3952,4), (3955,2), (3957,4), (3972,4), (4011,3), (4012,3), (4026,4), (4040,3), (4042,3), (4057,4), (4058,1), (4061,3),
  (4071,2), (4074,2), (4097,1), (4105,2), (4123,1), (4129,3), (4175,1), (4181,3), (4194,1), (4202,5), (4208,4), (4211,4), (4219,3),
  (4237,3), (4244,5), (4245,3), (4273,3), (4279,3), (4287,5), (4300,4), (4309,5), (4316,1), (4320,3), (4323,2), (4337,1), (4345,4),
  (4348,4), (4349,5), (4356,2), (4359,5), (4363,2), (4366,3), (4383,5), (4386,4), (4387,1), (4400,2), (4407,3), (4411,3), (4413,1),
  (4421,1), (4424,3), (4432,4), (4433,1), (4441,4), (4448,2), (4459,4), (4478,3), (4490,2), (4501,3), (4529,4), (4533,4), (4539,2),
  (4572,2), (4577,1), (4586,4), (4589,2), (4625,4), (4631,4), (4642,3), (4645,3), (4651,5), (4655,4), (4660,2), (4669,6), (4679,1),
  (4680,1), (4705,3), (4708,3), (4714,3), (4740,3), (4762,1), (4784,5), (4788,1), (4802,3), (4804,4), (4831,3), (4845,2), (4855,2),
  (4861,5), (4888,2), (4913,1), (4915,5), (4923,4), (4934,1), (4938,4), (4944,4), (4954,2), (4966,4), (4981,2), (4983,3), (4992,2),
  (5013,1), (5014,4), (5015,5), (5017,1), (5022,3), (5027,6), (5040,4), (5065,4), (5070,1), (5078,2), (5090,3), (5102,4), (5139,5),
  (5159,4), (5172,2), (5189,2), (5194,4), (5222,3), (5223,1), (5231,5), (5245,5), (5249,2), (5253,4), (5257,1), (5295,3), (5317,3),
  (5321,4), (5338,1), (5354,4), (5365,1), (5370,1), (5402,3), (5406,1), (5453,3), (5457,5), (5459,2), (5463,3), (5473,3), (5481,3),
  (5487,2), (5499,3), (5522,2), (5546,4), (5549,4), (5553,2), (5572,3), (5595,3), (5611,4), (5623,1), (5624,3), (5625,2), (5635,4),
  (5639,2), (5644,2), (5666,3), (5675,1), (5708,4), (5717,2), (5718,5), (5738,2), (5755,1), (5764,2), (5767,1), (5768,4), (5770,1),
  (5781,3), (5787,3), (5805,3), (5822,2), (5828,3), (5830,3), (5844,4), (5847,4), (5865,3), (5868,2), (5876,1), (5908,4), (5921,2),
  (5922,2), (5932,3), (5945,4), (5993,1), (6016,5), (6041,3), (6043,1), (6045,3), (6051,3), (6066,2), (6076,4), (6090,5), (6107,3),
  (6124,2), (6146,5), (6149,4), (6158,4), (6177,3), (6187,4), (6209,2), (6233,2), (6284,3), (6288,6), (6290,3), (6296,3), (6305,1),
  (6310,6), (6312,2), (6314,3), (6328,2), (6333,4), (6350,1), (6353,2), (6363,2), (6366,4), (6373,3), (6374,3), (6396,1), (6398,1),
  (6437,1), (6461,4), (6469,2), (6484,4), (6487,4), (6509,5), (6517,2), (6522,3), (6523,3), (6525,1), (6562,1), (6576,3), (6580,4),
  (6581,4), (6585,1), (6588,4), (6595,1), (6607,1), (6614,1), (6621,1), (6628,4), (6655,4), (6680,1), (6689,5), (6695,2), (6697,5),
  (6741,5), (6753,1), (6776,1), (6783,1), (6806,4), (6823,1), (6844,5), (6853,1), (6854,2), (6861,4), (6862,3), (6879,3), (6880,1),
  (6894,4), (6906,5), (6932,2), (6965,2), (6975,2), (6988,4), (7024,4), (7079,1), (7082,2), (7087,1), (7109,3), (7111,5), (7140,6),
  (7147,1), (7149,1), (7150,3), (7176,3), (7179,4), (7191,1), (7196,2), (7199,4), (7209,2), (7222,5), (7224,4), (7229,4), (7233,4),
  (7242,4), (7264,5), (7271,2), (7275,1), (7279,2), (7322,4), (7323,5), (7329,1), (7332,2), (7335,4), (7336,5), (7350,2), (7372,3),
  (7384,1), (7394,5), (7397,5), (7400,1), (7411,5), (7413,2), (7422,2), (7486,2), (7515,4), (7519,5), (7530,2), (7533,1), (7553,1),
  (7559,4), (7578,1), (7592,2), (7620,1), (7623,4), (7625,5), (7636,3), (7648,6), (7688,1), (7690,2), (7691,3), (7699,1), (7702,3),
  (7706,1), (7709,1), (7712,5), (7724,2), (7754,4), (7755,5), (7756,4), (7775,3), (7785,3), (7793,3), (7797,4), (7816,5), (7828,3),
  (7831,4), (7836,4), (7843,4), (7844,4), (7845,2), (7862,2), (7867,3), (7875,5), (7879,3), (7891,4), (7909,4), (7911,3), (7927,4),
  (7946,2), (7948,3), (7986,2), (8035,4), (8050,1), (8051,1), (8061,3), (8082,3), (8093,1), (8146,6), (8149,1), (8169,5), (8172,3),
  (8214,3), (8235,4), (8237,1), (8249,3), (8252,2), (8261,1), (8267,3), (8268,1), (8292,2), (8295,1), (8305,1), (8320,5), (8334,4),
  (8340,3), (8343,4), (8352,5), (8361,5), (8368,1), (8385,2), (8390,5), (8398,5), (8419,1), (8447,2), (8458,1), (8459,1), (8467,4),
  (8468,4), (8492,2), (8497,3), (8525,4), (8538,4), (8559,5), (8565,4), (8572,3), (8573,3), (8575,4), (8593,2), (8595,1), (8640,1),
  (8643,2), (8661,4), (8679,3), (8699,3), (8708,1), (8710,1), (8712,1), (8722,6), (8734,4), (8741,2), (8743,4), (8745,2), (8762,1),
  (8767,5), (8773,3), (8774,5), (8791,1), (8792,3), (8796,2), (8797,4), (8805,2), (8816,3), (8822,4), (8841,1), (8851,3), (8853,5),
  (8872,4), (8874,1), (8876,5), (8878,5), (8879,1), (8894,1), (8901,3), (8928,2), (8934,2), (8937,2), (8950,6), (8958,3), (8967,6),
  (8972,1), (8975,4), (8988,3), (8993,3), (9007,4), (9018,1), (9030,2), (9032,3), (9033,2), (9034,2), (9038,1), (9040,1), (9052,4),
  (9074,2), (9075,1), (9077,4), (9082,1), (9095,2), (9113,2), (9120,3), (9143,4), (9145,3), (9166,3), (9178,4), (9205,5), (9218,4),
  (9230,3), (9232,1), (9235,2), (9251,3), (9259,2), (9280,1), (9290,3), (9299,3), (9300,1), (9303,5), (9319,5), (9333,2), (9336,1),
  (9351,2), (9354,3), (9360,1), (9361,4), (9392,2), (9420,4), (9424,1), (9433,4), (9436,2), (9437,2), (9441,5), (9454,4), (9467,3),
  (9473,5), (9483,2), (9494,2), (9498,6), (9542,4), (9544,3), (9563,4), (9570,3), (9587,1), (9613,3), (9622,5), (9640,4), (9651,5),
  (9652,3), (9654,3), (9670,6), (9695,4), (9698,3), (9700,3), (9709,5), (9725,1), (9738,2), (9748,2), (9749,3), (9766,3), (9771,4),
  (9790,4), (9800,3), (9809,1), (9814,1), (9816,2), (9857,2), (9868,1), (9873,2), (9875,3), (9880,3), (9887,4), (9905,1), (9906,4),
  (9914,2), (9945,2), (9956,2), (9963,6), (9964,1), (9967,5), (9974,6), (9976,4);

alter table public.dojo_club drop constraint dojo_club_cards_check;
alter table public.dojo_club add constraint dojo_club_cards_check check (cardinality(cards) between 3 and 3000);

create or replace function public.dojo_mat(
  account uuid, action text default 'view', initial int[] default null, balance int default 0,
  giving int default null, wanted int default null, listing uuid default null,
  credits jsonb default '[]'
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  me uuid := auth.uid();
  offer public.dojo_offers%rowtype;
  mine public.dojo_club%rowtype;
  theirs int[];
  gift record;
  i int;
  j int;
  slot int;
  kind int;
  picked int;
  first_thirty constant int[] := '{1077,1029,1081,1068,1046,1045,121,1083,1024,1179,1095,10,1214,1004,1052,1075,1145,1030,1563,1071,1565,1207,112,1020,2078,1003,1034,1039,1251,1}';
begin
  if me is null or account is distinct from me then raise exception 'Sign in again'; end if;
  if not exists(select from public.dojo_club where player=me) then
    if initial is null or array_ndims(initial)<>1 or array_lower(initial,1)<>1 or cardinality(initial)>3000
      or exists(select from unnest(initial) x where not exists(select from public.fini_cards c where c.token=x))
      or cardinality(initial)<>(select count(distinct x) from unnest(initial) x)
      or action <> 'view' then raise exception 'Check your team'; end if;
    -- The battle team always comes. So do the first 30 Finiboos, however rare; of the others, 10 ultra and 3 mythic.
    initial:=array(select s.token from (
        select t.token, t.place, c.tier, count(*) over (partition by c.tier, t.token=any(first_thirty) order by t.place) as nth
        from unnest(initial) with ordinality t(token,place) join public.fini_cards c on c.token=t.token) s
      where s.place<=3 or s.tier<5 or s.token=any(first_thirty) or s.nth<=case s.tier when 5 then 10 else 3 end
      order by s.place limit 60);
    insert into public.dojo_club values(me,initial,least(balance,5000)) on conflict do nothing;
  end if;

  if action='accept' then
    select * into offer from public.dojo_offers where id=listing;
    if not found or offer.seller=me or giving is distinct from offer.want or wanted is distinct from offer.give
      then raise exception 'Offer changed'; end if;
  end if;
  -- All operations lock the relevant owners in the same order, then recheck the offer.
  perform 1 from public.dojo_club where player in (me,offer.seller) order by player for update;
  select * into strict mine from public.dojo_club where player=me;
  for gift in select * from jsonb_to_recordset(credits) as x(id uuid,amount int) loop
    -- Positive: stars earned in a battle. Negative: stars spent in the Pantry.
    if gift.amount not between -250 and 400 or gift.amount = 0 then raise exception 'Invalid credit'; end if;
    insert into public.dojo_credits values(me,gift.id) on conflict do nothing;
    if found then mine.stars:=mine.stars+gift.amount; end if;
  end loop;
  if mine.stars < 0 then raise exception 'Not enough stars'; end if;
  i:=array_position(mine.cards,giving);
  j:=array_position(mine.cards,wanted);
  if action in ('list','accept') and (i is null or j is not null or wanted is null or not exists(select from public.fini_cards c where c.token=wanted))
    then raise exception 'Check your cards'; end if;
  case action
  when 'view' then null;
  when 'list' then
    insert into public.dojo_offers(seller,give,want) values(me,giving,wanted);
  when 'cancel' then
    delete from public.dojo_offers where seller=me and id=listing;
  when 'swap' then
    if i is null or i>3 or j is null or j<=3 then raise exception 'Check the seats'; end if;
    mine.cards[i]:=wanted;
    mine.cards[j]:=giving;
  when 'retire' then
    if i is null or i<=3 then raise exception 'Only resting friends can retire'; end if;
    mine.cards:=array_remove(mine.cards,giving);
    mine.stars:=mine.stars+(select (array[40,40,65,90,160,260])[c.tier] from public.fini_cards c where c.token=giving);
  when 'pack' then
    if cardinality(mine.cards)>2997 or mine.stars<250 then raise exception 'Need three spaces and 250 stars'; end if;
    -- How rare first, then who. -ln(random())/share picks one rarity of those left, each by its share.
    for slot in 1..3 loop
      select k.tier into kind from (select distinct greatest(c.tier,2) as tier from public.fini_cards c where not c.token=any(mine.cards)) k
        order by -ln(1-random())/(array[0,55,25,14,5,1])[k.tier] limit 1;
      select c.token into picked from public.fini_cards c
        where not c.token=any(mine.cards) and greatest(c.tier,2)=kind order by random() limit 1;
      if picked is null then
        if slot=1 then raise exception 'You have everyone'; end if;
        exit;
      end if;
      mine.cards:=mine.cards||picked;
    end loop;
    mine.stars:=mine.stars-250;
  when 'accept' then
    perform 1 from public.dojo_offers where id=listing for update;
    if not found then raise exception 'Offer already taken'; end if;
    select cards into strict theirs from public.dojo_club where player=offer.seller;
    if not wanted=any(theirs) or giving=any(theirs) then raise exception 'Offer changed'; end if;
    mine.cards[i]:=wanted;
    update public.dojo_club set cards=array_replace(theirs,wanted,giving) where player=offer.seller;
    insert into public.dojo_activity(player,sent,received) values(me,giving,wanted),(offer.seller,wanted,giving);
  else raise exception 'Unknown action';
  end case;
  if action<>'view' or mine.stars<>(select stars from public.dojo_club where player=me) then
    update public.dojo_club set cards=mine.cards,stars=mine.stars where player=me;
    delete from public.dojo_offers o using public.dojo_club c
      where c.player=o.seller and c.player in (me,offer.seller) and (o.want=any(c.cards) or not o.give=any(c.cards));
  end if;
  return jsonb_build_object('cards',mine.cards,'stars',mine.stars,
    'offers',array(select jsonb_build_object('id',id,'give',give,'want',want,'mine',seller=me)
      from public.dojo_offers where seller=me or id=listing order by (seller=me) desc,posted desc),
    'activity',array(select jsonb_build_object('id',id,'sent',sent,'received',received,'at',happened)
      from public.dojo_activity where player=me order by happened desc limit 12));
end $$;
revoke all on function public.dojo_mat(uuid,text,int[],int,int,int,uuid,jsonb) from public,anon;
grant execute on function public.dojo_mat(uuid,text,int[],int,int,int,uuid,jsonb) to authenticated;
