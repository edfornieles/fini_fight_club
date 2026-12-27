package boo.fini.widget;

import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Official warnings from the US National Weather Service, which are free for anyone to use. Nowhere else has them here yet.
 * A phone only looks every half hour, so this can be late or miss one. It repeats what the weather service says and never says that anyone is safe.
 */
final class Warning {
    /** "Tornado warning", and when it ends. */
    final String what;
    final Instant ends;

    private Warning(String what, Instant ends) { this.what = what; this.ends = ends; }

    boolean tornado() { return what.equals("Tornado warning"); }

    /** Where the service covers, roughly. Nobody else's town is sent to it. */
    static boolean covers(double lat, double lon) {
        return in(lat, lon, 24, 50, -125, -66) || in(lat, lon, 51, 72, -180, -129) || in(lat, lon, 18, 23, -161, -154) || in(lat, lon, 17, 19, -68, -64) || in(lat, lon, 13, 15.5, 144, 146);
    }
    private static boolean in(double lat, double lon, double s, double n, double w, double e) { return lat >= s && lat <= n && lon >= w && lon <= e; }

    static String url(double lat, double lon) { return String.format(Locale.ROOT, "https://api.weather.gov/alerts/active?point=%.4f,%.4f", lat, lon); }

    /** The most serious one going on now, or null. Watches, tests and things due later are left out. */
    static Warning worst(JSONObject alerts, Instant now) {
        JSONArray all = alerts.optJSONArray("features");
        Warning worst = null;
        int most = 0;
        for (int i = 0; all != null && i < all.length(); i++) {
            JSONObject p = all.optJSONObject(i) == null ? null : all.optJSONObject(i).optJSONObject("properties");
            if (p == null || !p.optString("status").equals("Actual") || p.optString("messageType").equals("Cancel")) continue;
            String event = p.optString("event");
            int bad = event.equals("Tornado Warning") ? 3 : p.optString("severity").equals("Extreme") ? 2 : p.optString("severity").equals("Severe") ? 1 : 0;
            Instant from = time(p, "onset"), ends = time(p, "ends");
            if (ends == null) ends = time(p, "expires");
            if (!event.endsWith(" Warning") || bad <= most || ends == null || !ends.isAfter(now) || (from != null && from.isAfter(now))) continue;
            most = bad;
            worst = new Warning(event.charAt(0) + event.substring(1).toLowerCase(Locale.ENGLISH), ends);
        }
        return worst;
    }

    private static Instant time(JSONObject p, String key) {
        try {
            return p.isNull(key) ? null : OffsetDateTime.parse(p.optString(key)).toInstant();
        } catch (DateTimeException e) {
            return null;
        }
    }

    /** "Until 18:45", on the clocks there. With the day, if that isn't today. */
    String until(Instant now, String zone) {
        ZoneId there;
        try { there = ZoneId.of(zone); } catch (DateTimeException e) { there = ZoneId.systemDefault(); }
        LocalDateTime end = LocalDateTime.ofInstant(ends, there);
        boolean today = end.toLocalDate().equals(LocalDateTime.ofInstant(now, there).toLocalDate());
        return "Until " + end.format(DateTimeFormatter.ofPattern(today ? "HH:mm" : "EEE HH:mm", Locale.ENGLISH));
    }
}
