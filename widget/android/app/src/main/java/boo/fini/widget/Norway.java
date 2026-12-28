package boo.fini.widget;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.Iterator;
import java.util.TreeMap;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The forecast from MET Norway (api.met.no), which covers the world and may be used by anyone who gives credit.
 * It only looks ahead, so this phone keeps the hours that have gone by ("hours") and a line for each finished day ("days"),
 * and that is where "day 6 of rain" comes from. No Android classes in here, so all of it can be tested on a computer.
 */
final class Norway {
    private static final long HOUR = 3600;

    /** What is kept for a town, once a new forecast has come in. */
    static JSONObject merge(JSONObject old, JSONObject fresh, Instant now, double lat, double lon, ZoneId zone) throws JSONException {
        JSONArray series = fresh.getJSONObject("properties").getJSONArray("timeseries");
        if (series.length() == 0) throw new JSONException("an empty forecast");
        Instant first = Instant.parse(series.getJSONObject(0).getString("time"));
        LocalDate today = LocalDateTime.ofInstant(now, zone).toLocalDate();
        JSONObject days = old != null && old.optJSONObject("days") != null ? new JSONObject(old.getJSONObject("days").toString()) : new JSONObject();
        JSONArray hours = new JSONArray(), before = old == null ? null : old.optJSONArray("hours");
        if (before != null) {
            // Days that are over become one line each. A day we mostly missed isn't one we remember.
            Hours past = new Hours(before);
            for (LocalDate d = LocalDateTime.ofInstant(past.start(), zone).toLocalDate(); d.isBefore(today); d = d.plusDays(1)) {
                Day day = new Day(past, d, zone, lat, lon);
                if (day.known >= 18 && !(days.has(d.toString()) && day.known < 24)) days.put(d.toString(), new JSONArray().put(day.wet).put(day.snow).put(day.sun).put(day.light));
            }
            Instant keep = now.minusSeconds(50 * HOUR);
            for (int i = 0; i < before.length(); i++) {
                Instant t = Instant.parse(before.getJSONObject(i).getString("time"));
                // One before that is needed too, when it stands for six hours.
                if (t.isBefore(first) && !t.isBefore(keep)) hours.put(before.getJSONObject(i));
            }
        }
        for (Iterator<String> it = days.keys(); it.hasNext(); ) if (LocalDate.parse(it.next()).isBefore(today.minusDays(Spell.PAST))) it.remove();
        for (int i = 0; i < series.length(); i++) hours.put(series.getJSONObject(i));
        return new JSONObject().put("hours", hours).put("days", days);
    }

    /** Does it still say anything about this minute? */
    static boolean covers(JSONObject kept, Instant now) {
        JSONArray hours = kept.optJSONArray("hours");
        try { return hours != null && hours.length() > 1 && new Hours(hours).at(now) != null; } catch (JSONException e) { return false; }
    }

    /** The same shape as forecast.ts's Forecast: `past` days, then `ahead` of them beginning with today, in the town's own time. */
    static JSONObject forecast(JSONObject kept, Instant now, int past, int ahead, double lat, double lon, ZoneId zone) throws JSONException {
        Hours all = new Hours(kept.getJSONArray("hours"));
        Hour is = all.at(now);
        if (is == null) throw new JSONException("no forecast for now");
        JSONObject current = is.put(new JSONObject(), -1).put("time", LocalDateTime.ofInstant(now, zone).truncatedTo(ChronoUnit.MINUTES).toString());
        JSONObject hourly = new JSONObject(), daily = new JSONObject(), days = kept.optJSONObject("days");
        LocalDate today = LocalDateTime.ofInstant(now, zone).toLocalDate();
        for (int i = -past; i < ahead; i++) {
            LocalDate d = today.plusDays(i);
            Day day = new Day(all, d, zone, lat, lon);
            JSONArray line = days == null ? null : days.optJSONArray(d.toString());
            boolean told = i < 0 && line != null && day.known < 24; // only its line is left
            boolean any = day.known > 0;
            add(daily, "time", d.toString());
            add(daily, "weather_code", any ? day.code : null);
            add(daily, "temperature_2m_max", any ? day.high : null);
            add(daily, "temperature_2m_min", any ? day.low : null);
            // A past day we know half of would look drier than it was.
            boolean whole = i >= 0 ? any : day.known >= 18;
            add(daily, "precipitation_sum", told ? line.opt(0) : whole ? round(day.wet) : null);
            add(daily, "snowfall_sum", told ? line.opt(1) : whole ? round(day.snow) : null);
            add(daily, "sunshine_duration", told ? line.opt(2) : whole ? day.sun : null);
            add(daily, "daylight_duration", told ? line.opt(3) : whole ? day.light : null);
            add(daily, "precipitation_probability_max", day.chance < 0 ? null : day.chance);
            add(daily, "wind_speed_10m_max", any ? day.wind : null);
            add(daily, "wind_gusts_10m_max", any ? day.gust : null);
            add(daily, "uv_index_max", day.uv < 0 ? null : day.uv);
            add(daily, "sunrise", day.rise == null ? d + "T00:00" : day.rise);
            add(daily, "sunset", day.set == null ? d + "T" + (day.light > 0 ? "23:59" : "00:00") : day.set);
            if (past <= 2) for (int h = 0; h < 24; h++) { // the chat wants the hours too
                add(hourly, "time", d + (h < 10 ? "T0" : "T") + h + ":00");
                Hour x = day.hours[h];
                if (x != null) x.put(hourly, h); else for (String k : Hour.KEYS) add(hourly, k, null);
            }
        }
        return new JSONObject().put("timezone", zone.getId()).put("utc_offset_seconds", zone.getRules().getOffset(now).getTotalSeconds())
            .put("current", current).put("hourly", hourly).put("daily", daily);
    }

    private static void add(JSONObject o, String key, Object v) throws JSONException {
        JSONArray a = o.optJSONArray(key);
        if (a == null) o.put(key, a = new JSONArray());
        a.put(v == null ? JSONObject.NULL : v);
    }

    private static double round(double v) { return Math.round(v * 10) / 10d; }

    /** One hour, in the words and units forecast.ts uses. */
    private static final class Hour {
        static final String[] KEYS = {"temperature_2m", "apparent_temperature", "precipitation_probability", "precipitation", "snowfall", "weather_code", "cloud_cover", "visibility", "wind_speed_10m", "wind_gusts_10m", "wind_direction_10m", "relative_humidity_2m", "uv_index"};
        double temp, damp, cloud, wind, gust, from, wet, high = Double.NaN, low = Double.NaN;
        Double chance, uv;
        int code;
        boolean told; // whether the gusts are a forecast, or our guess

        /** Into lists of hours, or as the one now when `h` is below 0. */
        JSONObject put(JSONObject o, int h) throws JSONException {
            double vapour = damp / 100 * 6.105 * Math.exp(17.27 * temp / (237.7 + temp)), feels = temp + 0.33 * vapour - 0.7 * wind / 3.6 - 4; // the Australian formula
            Object[] v = {round(temp), round(feels), chance, round(wet), snow(), code, Math.round(cloud), code == 45 ? 500 : null, round(wind), round(gust), Math.round(from), Math.round(damp), uv};
            for (int i = 0; i < KEYS.length; i++) if (h >= 0) add(o, KEYS[i], v[i]); else o.put(KEYS[i], v[i] == null ? JSONObject.NULL : v[i]);
            if (h < 0) o.put("gusts_guessed", !told);
            return o;
        }
        /** Centimetres lying, from millimetres of water. */
        double snow() { return (code >= 71 && code <= 77) || code == 85 || code == 86 ? round(wet * 0.7) : 0; }
    }

    /** What it says about any hour, though further ahead it only speaks every six. */
    private static final class Hours {
        private final TreeMap<Instant, JSONObject> all = new TreeMap<>();

        Hours(JSONArray hours) throws JSONException {
            for (int i = 0; i < hours.length(); i++) all.put(Instant.parse(hours.getJSONObject(i).getString("time")), hours.getJSONObject(i).getJSONObject("data"));
        }

        Instant start() { return all.firstKey(); }

        Hour at(Instant t) {
            Instant a = all.floorKey(t), b = all.higherKey(t);
            if (a == null || b == null || ChronoUnit.HOURS.between(a, b) > 12) return null; // before it, after it, or in a gap we slept through
            JSONObject x = all.get(a).optJSONObject("instant"), y = all.get(b).optJSONObject("instant"), one = all.get(a).optJSONObject("next_1_hours"), six = all.get(a).optJSONObject("next_6_hours");
            x = x == null ? null : x.optJSONObject("details");
            y = y == null ? null : y.optJSONObject("details");
            JSONObject next = one != null ? one : six;
            if (x == null || y == null || next == null) return null;
            double way = (t.getEpochSecond() - a.getEpochSecond()) / (double) (b.getEpochSecond() - a.getEpochSecond());
            Hour h = new Hour();
            h.temp = between(x, y, "air_temperature", way);
            if (Double.isNaN(h.temp)) return null;
            h.damp = or(between(x, y, "relative_humidity", way), 70);
            h.cloud = or(between(x, y, "cloud_area_fraction", way), 50);
            h.wind = or(between(x, y, "wind_speed", way), 0) * 3.6;
            h.from = x.optDouble("wind_from_direction", 0);
            double gust = between(x, y, "wind_speed_of_gust", way);
            h.told = !Double.isNaN(gust);
            h.gust = Math.max(h.wind, h.told ? gust * 3.6 : h.wind * 1.5); // outside the Nordic countries it doesn't say
            if (x.has("ultraviolet_index_clear_sky")) h.uv = round(x.optDouble("ultraviolet_index_clear_sky") * (1 - 0.6 * h.cloud / 100));
            JSONObject d = next.optJSONObject("details"), s = next.optJSONObject("summary");
            if (d != null) {
                h.wet = d.optDouble("precipitation_amount", 0) / (one != null ? 1 : 6);
                if (d.has("probability_of_precipitation")) h.chance = (double) Math.round(d.optDouble("probability_of_precipitation"));
                if (one == null) { h.high = d.optDouble("air_temperature_max"); h.low = d.optDouble("air_temperature_min"); }
            }
            h.code = code(s == null ? "" : s.optString("symbol_code"));
            return h;
        }

        private static double between(JSONObject x, JSONObject y, String key, double way) {
            double a = x.optDouble(key), b = y.optDouble(key);
            return Double.isNaN(b) ? a : a + (b - a) * way;
        }
        private static double or(double v, double other) { return Double.isNaN(v) ? other : v; }
    }

    /** A day in the town, midnight to midnight, as far as it is known. */
    private static final class Day {
        final Hour[] hours = new Hour[24];
        int known, code;
        double high = -999, low = 999, wet, snow, wind, gust, chance = -1, uv = -1;
        /** Seconds of sunshine, and of daylight. */
        long sun, light;
        String rise, set;

        Day(Hours all, LocalDate date, ZoneId zone, double lat, double lon) {
            Instant from = date.atStartOfDay(zone).toInstant();
            boolean up = false;
            for (int m = 0; m < 1440; m++) {
                boolean now = Sun.height(from.plusSeconds(m * 60L), lat, lon) > -0.833;
                if (now) light += 60;
                if (now != up && m > 0) { if (now) rise = clock(date, m); else set = clock(date, m); }
                up = now;
            }
            for (int h = 0; h < 24; h++) {
                Hour x = hours[h] = all.at(from.plusSeconds(h * HOUR));
                if (x == null) continue;
                known++;
                code = Math.max(code, x.code);
                high = Math.max(high, Double.isNaN(x.high) ? x.temp : Math.max(x.temp, x.high));
                low = Math.min(low, Double.isNaN(x.low) ? x.temp : Math.min(x.temp, x.low));
                wet += x.wet;
                snow += x.snow();
                wind = Math.max(wind, round(x.wind));
                gust = Math.max(gust, round(x.gust));
                if (x.chance != null) chance = Math.max(chance, x.chance);
                if (x.uv != null) uv = Math.max(uv, x.uv);
                if (Sun.height(from.plusSeconds(h * HOUR + 1800), lat, lon) > 0) sun += Math.round(HOUR * (1 - x.cloud / 100));
            }
            high = round(high);
            low = round(low);
        }
        private static String clock(LocalDate d, int m) { return d + String.format(java.util.Locale.ROOT, "T%02d:%02d", m / 60, m % 60); }
    }

    /** Its names for the weather (api.met.no/weatherapi/weathericon), as the WMO numbers the rest of the app reads. */
    static int code(String symbol) {
        String s = symbol.replaceAll("_(day|night|polartwilight)$", "");
        if (s.contains("thunder")) return 95;
        boolean light = s.startsWith("light"), heavy = s.startsWith("heavy"), showers = s.contains("showers");
        if (s.contains("sleet")) return 66;
        if (s.contains("snow")) return showers ? heavy ? 86 : 85 : light ? 71 : heavy ? 75 : 73;
        if (s.contains("rain")) return showers ? light ? 80 : heavy ? 82 : 81 : light ? 61 : heavy ? 65 : 63;
        switch (s) {
            case "fog": return 45;
            case "cloudy": return 3;
            case "partlycloudy": return 2;
            case "fair": return 1;
            default: return 0;
        }
    }

    private Norway() {}
}
