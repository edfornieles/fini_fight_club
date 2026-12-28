package boo.fini.widget;

import android.content.Context;
import android.content.pm.ApplicationInfo;
import java.io.IOException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Adds one to the day's totals when a widget is first put on the home screen, and if it is still there the next day and a week
 *  later. Nothing about the phone or the person is sent. The app's own totals, and the reasons, are in web/src/totals.ts. */
final class Totals {
    private Totals() {}

    /** Only a released app counts, so tests never reach the live totals. */
    static boolean on(Context c) { return (c.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) == 0; }

    /** What to count now, or null. The same rule as returns() in totals.ts. */
    static String due(JSONObject kept, long now, ZoneId zone) {
        JSONArray done = kept.optJSONArray("done");
        long at = kept.optLong("at"), days = ChronoUnit.DAYS.between(LocalDate.parse(kept.optString("day")), Instant.ofEpochMilli(now).atZone(zone).toLocalDate());
        if (!has(done, "widget") && days < 14) return "widget";
        if (days == 1 && now - at >= 6 * 3600_000L && !has(done, "widget_next_day")) return "widget_next_day";
        return days >= 7 && days <= 13 && !has(done, "widget_week_later") ? "widget_week_later" : null;
    }

    private static boolean has(JSONArray done, String what) {
        for (int i = 0; done != null && i < done.length(); i++) if (what.equals(done.optString(i))) return true;
        return false;
    }

    /** A widget is there. Not on the main thread: it uses the web. */
    static void widget(Context c, Store store) {
        if (!on(c) || !store.counted()) return;
        synchronized (Totals.class) {
            try {
                long now = System.currentTimeMillis();
                ZoneId zone = ZoneId.systemDefault();
                JSONObject kept = store.totals();
                if (!kept.has("day")) kept = new JSONObject().put("at", now).put("day", Instant.ofEpochMilli(now).atZone(zone).toLocalDate().toString()).put("done", new JSONArray());
                store.totals(kept); // the day stays right even if there is no signal until tomorrow
                for (String what; (what = due(kept, now, zone)) != null; ) {
                    String body = new JSONObject().put("what", what).put("platform", "android").put("day", kept.getString("day")).toString();
                    Web.send(BuildConfig.TOTALS_URL + "/rest/v1/rpc/app_count", body, "apikey", BuildConfig.TOTALS_KEY);
                    kept.getJSONArray("done").put(what);
                    store.totals(kept);
                }
            } catch (IOException | JSONException e) { /* no signal: the next look at the world tries again */ }
        }
    }
}
