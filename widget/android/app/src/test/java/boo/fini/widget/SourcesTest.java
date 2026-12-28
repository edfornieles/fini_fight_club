package boo.fini.widget;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.io.IOException;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import org.json.JSONObject;
import org.junit.Test;

public class SourcesTest {
    private final Map<String, String> web = new LinkedHashMap<>();
    private final Sources.Phone phone = new Sources.Phone();
    private LocalDateTime now = LocalDateTime.of(2026, 12, 27, 12, 0);

    private Sources sources() {
        return new Sources(url -> {
            for (Map.Entry<String, String> e : web.entrySet()) if (url.contains(e.getKey())) return e.getValue();
            throw new IOException("no page for " + url);
        }, (lat, lon, past, ahead, when) -> {
            if (!web.containsKey("sky")) throw new IOException("no sky");
            return new JSONObject(web.get("sky"));
        }, new Towns(() -> new java.io.FileInputStream(TOWNS)), phone, now);
    }

    /** Gradle runs from the app's folder, and other things from the top. */
    static final java.io.File TOWNS = new java.io.File("../../towns/towns.bin").isFile() ? new java.io.File("../../towns/towns.bin") : new java.io.File("widget/towns/towns.bin");

    private static JSONObject pick(String value, String label) throws Exception { return new JSONObject().put("value", value).put("label", label); }

    private static String weather(int code, double temp) {
        return "{\"current\":{\"temperature_2m\":" + temp + ",\"weather_code\":" + code + "},\"daily\":{\"weather_code\":[" + code + ",61],\"temperature_2m_max\":[9.4,7.6]}}";
    }

    private static String alert(String event, String severity, String type, String onset, String ends) {
        return "{\"properties\":{\"status\":\"Actual\",\"messageType\":\"" + type + "\",\"event\":\"" + event + "\",\"severity\":\"" + severity + "\",\"onset\":\"" + onset + "\",\"ends\":" + ends + ",\"expires\":\"2026-12-28T06:00:00Z\"}}";
    }

    @Test public void aRealWarningTakesOverAndSaysSo() throws Exception {
        java.time.Instant at = now.atZone(java.time.ZoneId.systemDefault()).toInstant();
        String before = at.minusSeconds(600).toString(), soon = "\"" + at.plusSeconds(1800) + "\"", later = at.plusSeconds(7200).toString();
        web.put("sky", weather(95, 21).replace("{\"current\"", "{\"timezone\":\"UTC\",\"current\""));
        web.put("api.weather.gov", "{\"features\":[" + alert("Severe Thunderstorm Warning", "Severe", "Alert", before, soon) + "," + alert("Tornado Warning", "Extreme", "Alert", before, soon) + "]}");
        Reading r = sources().read("weather", pick("35.22,-97.44", "Norman"));
        assertEquals("Tornado warning", r.headline);
        assertEquals("tornado", r.sky);
        assertTrue(r.warn && r.detail.startsWith("Until ") && r.detail.contains("National Weather Service"));
        assertTrue("kept for the app", Reading.from(r.json()).warn);
        web.put("api.weather.gov", "{\"features\":[" + alert("Tornado Warning", "Extreme", "Cancel", before, soon) + "," + alert("Tornado Watch", "Extreme", "Alert", before, soon) + "," + alert("Blizzard Warning", "Extreme", "Alert", later, "null") + "]}");
        r = sources().read("weather", pick("35.22,-97.44", "Norman"));
        assertFalse("cancelled, only a watch, or not yet", r.warn);
        assertEquals("storm", r.sky);
        web.put("api.weather.gov", "not json");
        assertEquals("the weather still comes without it", "Stormy, 21°C", sources().read("weather", pick("35.22,-97.44", "Norman")).headline);
        web.remove("api.weather.gov");
        assertFalse("nobody else's town is sent there", Warning.covers(53.8, -1.55));
        web.put("sky", weather(3, 9).replace("\"weather_code\":3}", "\"weather_code\":3,\"wind_gusts_10m\":104.4}"));
        r = sources().read("weather", pick("53.8,-1.55", "Leeds"));
        assertEquals("Very strong wind", r.headline);
        assertTrue(r.warn && r.sky.equals("wind") && r.detail.contains("104 km/h"));
    }

    @Test public void weatherDecidesTheSkyAndTheMood() throws Exception {
        web.put("sky", weather(0, 18.4));
        Reading r = sources().read("weather", pick("53.8,-1.55", "Leeds"));
        assertEquals("Clear, 18°C", r.headline);
        assertEquals("Tomorrow: rain, 8°C", r.detail);
        assertEquals(Reading.HAPPY, r.mood);
        assertEquals("clear", r.sky);
        web.put("sky", weather(61, 9));
        assertEquals("rain is cosy, not sad", Reading.HAPPY, sources().read("weather", pick("1,2", "Leeds")).mood);
        web.put("sky", weather(75, -3));
        assertEquals(Reading.THRILLED, sources().read("weather", pick("1,2", "Oslo")).mood);
        web.put("sky", weather(0, -4));
        assertEquals("cold", sources().read("weather", pick("1,2", "Oslo")).pose);
    }

    @Test public void theChatCanOnlyLookAtForecasts() throws Exception {
        web.put("sky", weather(0, 4));
        assertTrue(sources().look("https://api.open-meteo.com/v1/forecast?latitude=53.8&longitude=-1.55&forecast_days=9").has("current"));
        JSONObject leeds = sources().look("https://geocoding-api.open-meteo.com/v1/search?count=1&name=Leeds").getJSONArray("results").getJSONObject(0);
        assertEquals("GB", leeds.getString("country_code"));
        for (String bad : new String[] {"https://api.open-meteo.com.example.com/v1/forecast?latitude=1&longitude=1&forecast_days=9", "http://api.open-meteo.com/v1/forecast?", "file:///etc/hosts", "https://example.com/?open-meteo.com", "https://api.open-meteo.com/v1/forecast?latitude=1"}) {
            try { sources().look(bad); } catch (IOException e) { continue; }
            throw new AssertionError(bad);
        }
    }

    /** A game, as SportScore tells it. A team's address is its name in small letters. */
    private static String game(String home, String away, String hs, String as, String date) { return played(home, away, hs, as, LocalDateTime.parse(date + "T15:00"), hs.equals("null") ? "upcoming" : "finished"); }
    private static String slug(String team) { return team.toLowerCase().replaceAll("&amp;", "").replaceAll("[^a-z]+", "-"); }
    private static String played(String home, String away, String hs, String as, LocalDateTime kick, String status) {
        return "{\"home\":\"" + home + "\",\"away\":\"" + away + "\",\"home_slug\":\"" + slug(home) + "\",\"away_slug\":\"" + slug(away) + "\",\"home_score\":" + hs + ",\"away_score\":" + as
            + ",\"status\":\"" + status + "\",\"url\":\"/" + slug(home) + slug(away) + kick + "/\",\"time\":\"" + kick.atZone(java.time.ZoneId.systemDefault()).toOffsetDateTime().withOffsetSameInstant(java.time.ZoneOffset.UTC) + "\"}";
    }
    private void games(String... all) { web.put("widget/team/", "{\"matches\":[" + String.join(",", all) + "]}"); }

    private Reading arsenal() throws Exception { return sources().read("football", pick("arsenal", "Arsenal")); }

    @Test public void footballReadsTheScoreFromTheTeamsSide() throws Exception {
        games(game("Brighton &amp; Hove", "Arsenal", "null", "null", "2026-12-30"), game("Chelsea FC", "Arsenal", "\"1\"", "\"2\"", "2026-12-26"));
        Reading r = arsenal();
        assertEquals("Beat Chelsea FC 2-1", r.headline);
        assertEquals("Next: Brighton & Hove, Wed 30 Dec", r.detail);
        assertEquals(Reading.HAPPY, r.mood);
        games(game("Arsenal", "Chelsea FC", "\"0\"", "\"4\"", "2026-12-26"));
        assertEquals(Reading.POORLY, arsenal().mood);
    }

    @Test public void anOldDefeatIsForgiven() throws Exception {
        games(game("Arsenal", "Chelsea FC", "\"0\"", "\"4\"", "2026-12-20"));
        Reading r = arsenal();
        assertEquals("Lost to Chelsea FC 0-4", r.headline);
        assertEquals(Reading.CALM, r.mood);
    }

    @Test public void aTeamWithNoGamesIsNotAnError() throws Exception {
        games();
        Reading r = arsenal();
        assertEquals("No games just now", r.headline);
        assertEquals("", r.problem);
    }

    @Test public void aMatchDayFromBreakfastToFullTime() throws Exception {
        LocalDateTime kick = LocalDateTime.of(2026, 12, 27, 15, 0);
        String chelsea = game("Arsenal", "Chelsea FC", "\"0\"", "\"4\"", "2026-12-26");
        games(played("Fulham", "Arsenal", "null", "null", kick, "upcoming"), game("Arsenal", "Leeds", "null", "null", "2026-12-30"), chelsea);
        Reading r = arsenal(); // noon
        assertEquals("matchday", r.pose);
        assertEquals("Fulham today", r.headline);
        assertEquals("Kick-off 15:00", r.detail);
        assertEquals(kick.atZone(java.time.ZoneId.systemDefault()).toInstant().toEpochMilli(), r.game.getLong("kick"));
        assertFalse(r.game.getBoolean("home"));
        now = kick.plusMinutes(50);
        games(played("Fulham", "Arsenal", "\"1\"", "\"0\"", kick, "live"), chelsea); // a score so far is not a result
        r = arsenal();
        assertEquals("playing", r.pose);
        assertEquals("0-1 down to Fulham", r.headline);
        assertEquals("[0,1]", r.game.get("score").toString());
        assertEquals("not in the last results yet", "L", r.game.getString("form"));
        assertEquals(Reading.SAD, r.mood);
        games(played("Fulham", "Arsenal", "\"1\"", "\"2\"", kick, "live").replace("\"status\"", "\"live_minute\":\"34\",\"status\""), chelsea);
        assertEquals("2-1 up against Fulham", arsenal().headline);
        assertEquals("After 34 minutes", arsenal().detail);
        games(played("Fulham", "Arsenal", "null", "null", kick, "live"), chelsea);
        assertEquals("Playing Fulham now", arsenal().headline);
        assertTrue(arsenal().game.isNull("score"));
        now = kick.plusMinutes(150);
        games(played("Fulham", "Arsenal", "\"1\"", "\"1\"", kick, "live"), chelsea);
        assertEquals("extra time", "1-1 with Fulham", arsenal().headline);
        now = kick.plusMinutes(125);
        games(played("Fulham", "Arsenal", "null", "null", kick, "unknown"), chelsea);
        r = arsenal();
        assertEquals("match", r.pose);
        assertEquals("Full time", r.headline);
        games(played("Fulham", "Arsenal", "\"1\"", "\"1\"", kick, "finished"), chelsea);
        r = arsenal();
        assertEquals("draw", r.pose);
        assertEquals("Drew with Fulham 1-1", r.headline);
        assertEquals("[1,1]", r.game.get("score").toString());
        assertEquals("LD", r.game.getString("form"));
        assertEquals("draw", Reading.from(r.json()).game.getString("kind"));
    }

    @Test public void footballKnowsAQuietWeekFromASummer() throws Exception {
        games(game("Arsenal", "Chelsea FC", "\"0\"", "\"3\"", "2026-12-20"), game("Arsenal", "Leeds", "null", "null", "2026-12-31"));
        Reading r = arsenal();
        assertEquals("match", r.pose);
        assertEquals("Leeds", r.game.getString("foe"));
        assertEquals(4, r.game.getInt("sleeps"));
        now = LocalDateTime.of(2027, 6, 20, 12, 0);
        games(game("Arsenal", "Leeds", "null", "null", "2027-08-14"));
        r = arsenal();
        assertEquals("rest", r.pose);
        assertEquals("Next: Leeds", r.headline);
    }

    @Test public void aGamePutOffIsNotPlayed() throws Exception {
        games(played("Fulham", "Arsenal", "null", "null", now.minusMinutes(30), "postponed"), game("Arsenal", "Leeds", "null", "null", "2026-12-30"));
        assertEquals("Next: Leeds", arsenal().headline);
    }

    private Reading giants(String sport) throws Exception { return sources().read("football", pick("giants", "Giants").put("sport", sport)); }

    @Test public void eachSportHasItsOwnWordsAndBigWins() throws Exception {
        LocalDateTime kick = LocalDateTime.of(2026, 12, 27, 18, 0);
        String won = game("Giants", "Eagles FC", "\"110\"", "\"100\"", "2026-12-26"), theirs = game("Somebody", "Else entirely", "\"1\"", "\"0\"", "2026-12-27");
        games(won, theirs);
        Reading r = giants("basketball");
        assertEquals("ten is not much in basketball", "win", r.pose);
        assertEquals("Beat Eagles FC 110-100", r.headline);
        assertEquals("basketball", r.game.getString("sport"));
        assertEquals("bigwin", giants("soccer").pose);
        games(won, played("Fulham", "Giants", "null", "null", kick, "upcoming"));
        now = kick.plusMinutes(150);
        assertEquals("still on after two and a half hours", "playing", giants("basketball").pose);
        now = kick.plusMinutes(170);
        assertEquals("Final", giants("basketball").headline);
        now = kick.minusMinutes(60);
        assertEquals("Tip-off 18:00", giants("basketball").detail);
        for (String waiting : new String[] {"gridiron", "baseball", "hockey"}) {
            assertFalse(waiting, giants(waiting).problem.isEmpty());
            assertEquals(Reading.CALM, giants(waiting).mood);
        }
    }

    private static String found(String... names) {
        StringBuilder out = new StringBuilder();
        for (String n : names) out.append(out.length() > 0 ? "," : "").append("{\"name\":\"").append(n).append("\",\"slug\":\"").append(slug(n)).append("\"}");
        return "{\"teams\":[" + out + "],\"players\":[{\"name\":\"Noah Leeds\"}]}";
    }

    @Test public void aClubIsOfferedBeforeItsYouthSides() throws Exception {
        web.put("sport=football", found("Leeds United", "Leeds United U21", "Leeds United FC Women", "Leeds United XI", "Leeds Utd (R)"));
        web.put("sport=basketball", found("Leeds Force"));
        org.json.JSONArray all = sources().search("football", "leeds");
        assertEquals(3, all.length());
        assertEquals("leeds-united", all.getJSONObject(0).getString("value"));
        assertEquals("basketball", all.getJSONObject(2).getString("sport"));
    }

    @Test public void aTeamPickedByNumberIsFoundByItsName() throws Exception {
        games(game("Arsenal", "Chelsea FC", "\"2\"", "\"0\"", "2026-12-26"));
        web.put("v1/search/", found("Arsenal Tula", "Arsenal"));
        assertEquals("Beat Chelsea FC 2-0", sources().read("football", pick("133604", "Arsenal")).headline);
        web.put("v1/search/", found());
        assertFalse(sources().read("football", pick("133604", "Arsenal")).problem.isEmpty());
    }

    @Test public void aGroundIsPaintedInTwoColoursThatCanBeToldApart() throws Exception {
        assertEquals("[\"#ef0107\",\"#ffffff\"]", Sources.colours("#EF0107,#FFFFFF").toString());
        assertEquals("[\"#e5395c\",\"#ffffff\"]", Sources.colours("").toString());
        assertEquals("[\"#132257\",\"#ffffff\"]", Sources.colours("#132257,#101f50").toString());
        assertEquals("[\"#ffffff\",\"#33415c\"]", Sources.colours("#ffffff,").toString());
    }

    private static String chart(String currency, double price, String closes) {
        return "{\"chart\":{\"result\":[{\"meta\":{\"currency\":\"" + currency + "\",\"regularMarketPrice\":" + price + ",\"chartPreviousClose\":1},"
            + "\"indicators\":{\"quote\":[{\"close\":[" + closes + "]}]}}]}}";
    }

    @Test public void aCompanyIsMeasuredFromTheCloseBefore() throws Exception {
        web.put("chart/AAPL", chart("USD", 206, "190,null,200,206"));
        Reading r = sources().read("company", pick("AAPL", "Apple Inc."));
        assertEquals("Apple", r.subject);
        assertEquals("Up 3.0% today", r.headline);
        assertEquals("$206.00 a share", r.detail);
        assertEquals(3, r.series.length);
        assertEquals(r.mood, Reading.from(r.json()).mood);
    }

    private static String coin(String closes, LocalDateTime latest) {
        long at = latest.atZone(java.time.ZoneId.systemDefault()).toInstant().toEpochMilli();
        return "{\"closes\":[" + closes + "],\"at\":[" + (at - 86_400_000L) + "," + at + "]}";
    }

    @Test public void aCoinIsFeltButTakesMoreToMove() throws Exception {
        web.put("fini.boo/api/coin?coin=dogecoin", coin("0.05,0.048", now.minusMinutes(9)));
        Reading r = sources().read("coin", pick("dogecoin", "Dogecoin"));
        assertEquals("Down 4.0% today", r.headline);
        assertEquals("One costs $0.0480", r.detail);
        assertEquals("down", r.pose);
        web.put("fini.boo/api/coin?coin=bitcoin", coin("50000,42000", now.minusDays(2)));
        r = sources().read("coin", pick("bitcoin", "Bitcoin"));
        assertEquals("an old price never passes for today's", "Down 16.0% on Friday", r.headline);
        assertEquals("One costs $42,000.00", r.detail);
        assertEquals("tears", r.pose);
    }

    @Test public void londonPricesAreInPence() throws Exception {
        web.put("chart/TSCO.L", chart("GBp", 380, "400,380"));
        Reading r = sources().read("company", pick("TSCO.L", "Tesco PLC"));
        assertEquals("£3.80 a share", r.detail);
        assertEquals("Down 5.0% today", r.headline);
        assertEquals(Reading.POORLY, r.mood);
        assertEquals("bigdown", r.pose);
    }

    @Test public void investmentsAreAddedUpInOneCurrency() throws Exception {
        web.put("chart/TSCO.L", chart("GBp", 400, "400,400"));
        web.put("chart/AAPL", chart("USD", 220, "200,220"));
        web.put("chart/USDGBP", chart("GBP", 0.5, "0.5,0.5"));
        JSONObject c = new JSONObject("{\"holdings\":[{\"value\":\"TSCO.L\",\"label\":\"Tesco PLC\",\"shares\":25},{\"value\":\"AAPL\",\"label\":\"Apple Inc.\",\"shares\":1}]}");
        Reading r = sources().read("investments", c);
        // £100 of Tesco stays put, £100 of Apple becomes £110: up 5% on £200.
        assertEquals("Up 5.0% today", r.headline);
        assertEquals("Biggest move: Apple, up 10.0%", r.detail);
        assertEquals(210, r.series[1], 0.01);
        web.remove("chart/AAPL");
        assertEquals("Couldn't check 1 of 2", sources().read("investments", c).detail);
    }

    @Test public void aGardenHasNineKindsOfDay() throws Exception {
        String[][] days = {
            {"bigup", "100,101,105"}, {"up", "100,101,102"}, {"level", "100,101,101.1"}, {"down", "100,101,100"}, {"bigdown", "100,101,96"}, {"bigdown", "100,100,93.5"}, {"tears", "100,100,92.9"},
            {"rebound", "110,108,106,104,105"}, {"swing", "100,104,99,103,98,102,100"},
        };
        for (String[] d : days) {
            String price = d[1].substring(d[1].lastIndexOf(',') + 1);
            web.put("chart/AAPL", chart("USD", Double.parseDouble(price), d[1]));
            assertEquals(d[1], d[0], sources().read("company", pick("AAPL", "Apple Inc.")).pose);
        }
        assertEquals("It's UP again! After 3 days of down!", again("110,108,106,104,105", 105).say);
    }
    private Reading again(String closes, double price) throws Exception {
        web.put("chart/AAPL", chart("USD", price, closes));
        return sources().read("company", pick("AAPL", "Apple Inc."));
    }

    private static String dated(String chart, String day, int hoursAhead) {
        long at = java.time.LocalDateTime.parse(day).toEpochSecond(java.time.ZoneOffset.ofHours(hoursAhead));
        return chart.replace("\"chartPreviousClose\"", "\"regularMarketTime\":" + at + ",\"gmtoffset\":" + hoursAhead * 3600 + ",\"chartPreviousClose\"");
    }

    @Test public void aShutMarketSaysWhichDayThePriceIsFrom() throws Exception {
        web.put("chart/AAPL", dated(chart("USD", 206, "200,206"), "2026-12-24T13:00:00", -5)); // it is Sunday
        Reading r = sources().read("company", pick("AAPL", "Apple Inc."));
        assertEquals("Up 3.0% on Thursday", r.headline);
        assertEquals("shut", r.pose);
        assertEquals(Reading.CALM, r.mood);
        now = LocalDateTime.of(2026, 12, 24, 21, 30); // the same evening it is still today's news
        r = sources().read("company", pick("AAPL", "Apple Inc."));
        assertEquals("Up 3.0% today", r.headline);
        assertEquals("bigup", r.pose);
    }

    @Test public void aMarketThatHasNotOpenedIsLeftOutOfToday() throws Exception {
        now = LocalDateTime.of(2026, 12, 23, 10, 0);
        web.put("chart/TSCO.L", dated(chart("GBP", 101, "100,101"), "2026-12-23T10:00:00", 0));
        web.put("chart/VOD.L", dated(chart("GBP", 200, "100,200"), "2026-12-22T16:00:00", 0));
        JSONObject c = new JSONObject("{\"holdings\":[{\"value\":\"TSCO.L\",\"label\":\"Tesco PLC\",\"shares\":2},{\"value\":\"VOD.L\",\"label\":\"Vodafone\",\"shares\":1}]}");
        Reading r = sources().read("investments", c);
        assertEquals("Up 0.5% today", r.headline);
        assertEquals("Biggest move: Tesco, up 1.0%", r.detail);
        now = LocalDateTime.of(2026, 12, 27, 10, 0); // both shut: the last day either of them traded
        assertEquals("Up 0.5% on Wednesday", sources().read("investments", c).headline);
        assertEquals("shut", sources().read("investments", c).pose);
    }

    @Test public void onlySharesAndFundsCanBePicked() throws Exception {
        web.put("finance/search", "{\"quotes\":[{\"symbol\":\"BTC-USD\",\"quoteType\":\"CRYPTOCURRENCY\"},{\"symbol\":\"AAPL\",\"shortname\":\"Apple Inc.\",\"quoteType\":\"EQUITY\",\"exchDisp\":\"NASDAQ\"},{\"symbol\":\"BTCC-B.TO\",\"shortname\":\"Purpose Bitcoin ETF\",\"quoteType\":\"ETF\"},{\"symbol\":\"VUSA.L\",\"quoteType\":\"ETF\"}]}");
        assertEquals(1, sources().search("company", "a stock").length());
        assertEquals(2, sources().search("investments", "a stock").length());
    }

    private static final String STEAM = "<profile><steamID><![CDATA[Ed & Fini]]></steamID><privacyState>public</privacyState>%s<mostPlayedGames><mostPlayedGame><gameName><![CDATA[Hades]]></gameName>"
        + "<hoursPlayed>7.5</hoursPlayed><hoursOnRecord>1,204</hoursOnRecord><statsLink><![CDATA[http://steamcommunity.com/id/ed/stats/Hades]]></statsLink></mostPlayedGame>"
        + "<mostPlayedGame><gameName><![CDATA[Tetris]]></gameName><hoursPlayed>2.0</hoursPlayed></mostPlayedGame></mostPlayedGames></profile>";

    @Test public void steamCountsHoursAndAchievements() throws Exception {
        web.put("stats/Hades", "<playerstats><achievement closed=\"1\"></achievement><achievement closed=\"0\"></achievement><achievement closed=\"1\"></achievement></playerstats>");
        web.put("steamcommunity.com/id/ed/", String.format(STEAM, ""));
        Reading r = sources().read("steam", pick("ed", ""));
        assertEquals("Ed & Fini", r.subject);
        assertEquals("10 hours in two weeks", r.headline);
        assertEquals("Hades: 2 of 3 achievements", r.detail);
        web.put("steamcommunity.com/id/ed/", String.format(STEAM, "<inGameInfo><gameName><![CDATA[Portal]]></gameName></inGameInfo>"));
        assertEquals("Playing Portal now", sources().read("steam", pick("ed", "")).headline);
    }

    @Test public void steamPrivateAndMissingProfilesSaySo() throws Exception {
        web.put("steamcommunity.com", "<profile><steamID>x</steamID><privacyState>private</privacyState></profile>");
        assertTrue(sources().read("steam", pick("x", "")).problem.contains("private"));
        web.put("steamcommunity.com", "<response><error>The specified profile could not be found.</error></response>");
        assertTrue(sources().read("steam", pick("x", "")).problem.contains("Couldn't find"));
        assertEquals("id/ed", Sources.steamPath(" https://steamcommunity.com/id/ed/ "));
        assertEquals("profiles/76561198000000000", Sources.steamPath("76561198000000000"));
    }

    @Test public void chessCountsTheLastGamesOfOneKind() throws Exception {
        web.put("/games/archives", "{\"archives\":[\"https://api.chess.com/month\"]}");
        long t = now.minusDays(1).toEpochSecond(java.time.ZoneOffset.UTC);
        String g = "{\"time_class\":\"%s\",\"end_time\":" + t + ",\"white\":{\"username\":\"Ed\",\"result\":\"%s\",\"rating\":%d},\"black\":{\"username\":\"b\",\"result\":\"x\",\"rating\":1}}";
        web.put("/month", "{\"games\":[" + String.format(g, "blitz", "win", 800) + "," + String.format(g, "rapid", "win", 900) + "," + String.format(g, "rapid", "timeout", 895) + "," + String.format(g, "rapid", "win", 903) + "]}");
        Reading r = sources().read("chess", pick("ed", ""));
        assertEquals("Won 2, lost 1", r.headline);
        assertEquals("Rapid rating 903", r.detail);
        assertEquals(Reading.HAPPY, r.mood);
    }

    @Test public void countdownCountsSleeps() throws Exception {
        assertEquals("1 sleep to go", sources().read("countdown", pick("2026-12-28", "Holiday")).headline);
        assertEquals("It's today!", sources().read("countdown", pick("2026-12-27", "Holiday")).headline);
        assertEquals("That was yesterday", sources().read("countdown", pick("2026-12-26", "Holiday")).headline);
        assertFalse(sources().read("countdown", pick("soon", "Holiday")).problem.isEmpty());
    }

    @Test public void theClockAndBatteryNeedNoInternet() throws Exception {
        now = LocalDateTime.of(2026, 12, 27, 23, 30);
        assertEquals(Reading.SLEEPY, sources().read("daylight", new JSONObject()).mood);
        phone.battery = 8;
        assertEquals(Reading.POORLY, sources().read("battery", new JSONObject()).mood);
        phone.charging = true;
        assertEquals(Reading.HAPPY, sources().read("battery", new JSONObject()).mood);
    }

    @Test public void noInternetIsNeverSad() throws Exception {
        for (String s : new String[] {"weather", "football", "company", "coin", "steam", "chess"}) {
            Reading r = sources().read(s, pick("1,2", "x"));
            assertEquals(s, Reading.CALM, r.mood);
            assertFalse(s, r.problem.isEmpty());
        }
    }

    @Test public void heatAndFrostNeedAClearSky() {
        assertEquals("hot", Sources.felt("clear", 30, false));
        assertEquals("clear", Sources.felt("clear", 31, true));
        assertEquals("clear", Sources.felt("clear", 29, false));
        assertEquals("frost", Sources.felt("clear", 0, true));
        for (String sky : new String[] {"rain", "snow", "fog", "storm", "wind", "cloud"}) assertEquals(sky, Sources.felt(sky, -5, false));
    }

    @Test public void windShowsOnlyWhenNothingFallsOrHides() {
        assertEquals("wind", Sources.windy("clear", 40, 0));
        assertEquals("wind", Sources.windy("cloud", 20, 65));
        assertEquals("clear", Sources.windy("clear", 25, 45));
        for (String sky : new String[] {"rain", "snow", "fog", "storm"}) assertEquals(sky, Sources.windy(sky, 90, 120));
    }
}
