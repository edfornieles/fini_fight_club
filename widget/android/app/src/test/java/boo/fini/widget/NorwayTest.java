package boo.fini.widget;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

public class NorwayTest {
    private static final ZoneId LONDON = ZoneId.of("Europe/London");
    private static final double LAT = 53.8, LON = -1.55;
    private static final Towns TOWNS = new Towns(() -> new java.io.FileInputStream(SourcesTest.TOWNS));

    /** Two and a half days of hours, then every six for a week, as Norway sends it. */
    private static String met(Instant from, String symbol, double temp, double rain) throws Exception {
        JSONArray all = new JSONArray();
        for (int i = 0; i < 60 + 28; i++) {
            Instant t = from.plusSeconds((i < 60 ? i : 60 + (i - 60) * 6) * 3600L);
            JSONObject data = new JSONObject().put("instant", new JSONObject().put("details", new JSONObject().put("air_temperature", temp + (i < 60 ? 0 : i % 2)).put("wind_speed", 5).put("wind_from_direction", 270).put("relative_humidity", 80).put("cloud_area_fraction", rain > 0 ? 100 : 0)));
            JSONObject next = new JSONObject().put("summary", new JSONObject().put("symbol_code", symbol)).put("details", new JSONObject().put("precipitation_amount", rain * (i < 60 ? 1 : 6)).put("probability_of_precipitation", 90));
            if (i < 60) data.put("next_1_hours", next);
            if (i < 87) data.put("next_6_hours", next);
            all.put(new JSONObject().put("time", t.toString()).put("data", data));
        }
        return new JSONObject().put("properties", new JSONObject().put("timeseries", all)).toString();
    }

    private static void lengths(JSONObject lists, int n) throws Exception {
        for (java.util.Iterator<String> it = lists.keys(); it.hasNext(); ) { String k = it.next(); assertEquals(k, n, lists.getJSONArray(k).length()); }
    }

    @Test public void itComesOutInTheChatsShape() throws Exception {
        Instant now = Instant.parse("2026-07-01T09:20:00Z");
        JSONObject kept = Norway.merge(null, new JSONObject(met(Instant.parse("2026-07-01T09:00:00Z"), "lightrainshowers_day", 14.6, 0.5)), now, LAT, LON, LONDON);
        JSONObject f = Norway.forecast(kept, now, 1, 9, LAT, LON, LONDON);
        assertEquals(3600, f.getInt("utc_offset_seconds"));
        assertEquals(80, f.getJSONObject("current").getInt("weather_code"));
        assertEquals(18, f.getJSONObject("current").getDouble("wind_speed_10m"), 0.01);
        assertTrue(f.getJSONObject("current").getBoolean("gusts_guessed"));
        JSONObject hourly = f.getJSONObject("hourly"), daily = f.getJSONObject("daily");
        lengths(hourly, 240);
        lengths(daily, 10);
        assertEquals("2026-06-30T00:00", hourly.getJSONArray("time").getString(0));
        assertTrue("yesterday isn't known on the first day", hourly.getJSONArray("temperature_2m").isNull(5) && daily.getJSONArray("precipitation_sum").isNull(0));
        assertEquals("a day of six-hour steps rains as much as one of hours", 12, daily.getJSONArray("precipitation_sum").getDouble(6), 0.01);
        assertEquals("2026-07-01T04:4", daily.getJSONArray("sunrise").getString(1).substring(0, 15));
        assertEquals("2026-07-01T21:4", daily.getJSONArray("sunset").getString(1).substring(0, 15));
    }

    @Test public void itsNamesBecomeOurNumbers() {
        String[] names = {"clearsky_day", "fair_night", "partlycloudy_polartwilight", "cloudy", "fog", "lightrain", "rain", "heavyrain", "lightrainshowers_day", "heavyrainshowers_night", "lightsnow", "snow", "heavysnowshowers_day", "sleet", "heavyrainandthunder", "lightssnowshowersandthunder_day"};
        int[] codes = {0, 1, 2, 3, 45, 61, 63, 65, 80, 82, 71, 73, 86, 66, 95, 95};
        for (int i = 0; i < names.length; i++) assertEquals(names[i], codes[i], Norway.code(names[i]));
        assertEquals("rain", Sources.sky(Norway.code("sleet")));
        assertEquals("snow", Sources.sky(Norway.code("lightsnow")));
    }

    private String sent = "";
    private boolean gone;
    private final List<String> asked = new ArrayList<>();
    private Forecasts.Page page(String url, String since) throws IOException {
        asked.add(url + " " + since);
        if (gone) throw new IOException("no signal");
        Forecasts.Page p = new Forecasts.Page();
        p.text = sent;
        p.changed = "Mon";
        return p;
    }

    @Test public void itAsksOnlyWhileSomeoneIsLookingAndNotTooOften() throws Exception {
        File folder = Files.createTempDirectory("sky").toFile();
        Forecasts awake = new Forecasts(folder, this::page, true, TOWNS), asleep = new Forecasts(folder, this::page, false, TOWNS);
        Instant now = Instant.parse("2026-12-28T10:00:00Z");
        try { asleep.forecast(LAT, LON, 1, 9, now); throw new AssertionError("asked for nobody"); } catch (IOException e) { assertEquals(0, asked.size()); }
        sent = met(now, "rain", 9, 1);
        awake.forecast(LAT, LON, 1, 9, now);
        assertEquals(1, asked.size());
        assertTrue(asked.get(0).contains("lat=53.80&lon=-1.55"));
        awake.forecast(LAT, LON, 1, 9, now.plusSeconds(1800));
        assertEquals("half an hour later it knows already", 1, asked.size());
        asleep.forecast(LAT, LON, 1, 9, now.plusSeconds(20 * 3600));
        assertEquals("and the widget has the whole night", 1, asked.size());
        gone = true;
        assertEquals("rain", Sources.sky(awake.forecast(LAT, LON, 1, 9, now.plusSeconds(7200)).getJSONObject("current").getInt("weather_code")));
        assertEquals(2, asked.size());
        assertTrue(asked.get(1).endsWith(" Mon"));
    }

    @Test public void aFortnightOfDaysMakesItRememberTheRain() throws Exception {
        File folder = Files.createTempDirectory("sky").toFile();
        Forecasts sky = new Forecasts(folder, this::page, true, TOWNS);
        Instant now = Instant.parse("2026-11-01T09:00:00Z");
        JSONObject f = null;
        for (int day = 0; day < 20; day++, now = now.plusSeconds(86_400)) {
            sent = met(now, day < 13 ? "clearsky_day" : "rain", 9, day < 13 ? 0 : 1);
            f = sky.forecast(LAT, LON, Spell.PAST, 7, now);
        }
        assertEquals(67, f.getJSONObject("daily").getJSONArray("time").length());
        Spell s = Spell.of(f.getJSONObject("daily"), Spell.PAST, "rain");
        assertEquals("long", s.kind);
        assertTrue("" + s.days, s.days == 7 || s.days == 6);
        assertEquals("a new town has nothing to remember yet", "", Spell.of(sky.forecast(LAT + 5, LON, Spell.PAST, 7, now).getJSONObject("daily"), Spell.PAST, "rain").kind);
    }

    @Test public void townsAreFoundWithoutAskingAnyone() throws Exception {
        assertEquals("Leeds", TOWNS.search("leeds", 6).getJSONObject(0).getString("name"));
        assertEquals("England", TOWNS.search("Leeds", 6).getJSONObject(0).getString("admin1"));
        assertEquals("the accents are for them to know", "São Paulo", TOWNS.search("sao paulo", 1).getJSONObject(0).getString("name"));
        assertEquals("Hebden Bridge", TOWNS.search("Hebden Br", 6).getJSONObject(0).getString("name"));
        assertEquals("US", TOWNS.search("London, Ohio", 1).getJSONObject(0).getString("country_code"));
        assertEquals("PCLI", TOWNS.search("Ireland", 1).getJSONObject(0).getString("feature_code"));
        assertTrue(TOWNS.search("Newcastle", 6).toString().contains("Newcastle upon Tyne"));
        assertEquals(0, TOWNS.search("zzzz", 6).length());
        assertEquals(0, TOWNS.search("--", 6).length());
        assertEquals("Asia/Kolkata", TOWNS.zone(28.6, 77.2).getId());
        assertEquals("+12:00", TOWNS.zone(-45, 180).getId().replace("-12:00", "+12:00"));
        assertFalse(TOWNS.zone(LAT, LON).getId().isEmpty());
    }
}
