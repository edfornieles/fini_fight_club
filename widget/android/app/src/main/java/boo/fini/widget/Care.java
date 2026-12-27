package boo.fini.widget;

import java.time.Instant;
import java.time.ZoneOffset;
import java.util.Iterator;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Pats and snacks on the home screen while the app is shut. The app has the real rules (src/world/home.ts) and leaves
 * a note of what's in the cupboard. What happens here waits in a list, and the app counts it when it next opens.
 */
final class Care {
    static final int FEEDS_A_DAY = 3;
    /** The cupboard is empty. */
    static final String NONE = "";

    private Care() {}

    /** Adds a snack to the list. Returns which treat it was, NONE when there are none left, or null when it's too full. */
    static String feed(JSONObject larder, JSONArray done, int fini, long now) throws JSONException {
        String day = day(now);
        JSONObject left = new JSONObject(), had = larder.optJSONObject("treats");
        for (Iterator<String> i = had == null ? java.util.Collections.<String>emptyIterator() : had.keys(); i.hasNext();) {
            String t = i.next();
            left.put(t, had.optInt(t));
        }
        JSONObject today = larder.optString("day").equals(day) ? larder.optJSONObject("fed") : null;
        int fed = today == null ? 0 : today.optInt(String.valueOf(fini));
        for (int i = 0; i < done.length(); i++) {
            JSONObject d = done.getJSONObject(i);
            if (!d.optString("do").equals("feed")) continue;
            String t = d.optString("treat");
            left.put(t, left.optInt(t) - 1);
            if (d.optInt("fini") == fini && day(d.optLong("at")).equals(day)) fed++;
        }
        JSONObject loves = larder.optJSONObject("loves");
        String best = loves == null ? "" : loves.optString(String.valueOf(fini)), treat = left.optInt(best) > 0 ? best : NONE;
        int most = 0;
        for (Iterator<String> i = left.keys(); treat.equals(NONE) && i.hasNext();) most = Math.max(most, left.optInt(i.next()));
        for (Iterator<String> i = left.keys(); treat.equals(NONE) && most > 0 && i.hasNext();) {
            String t = i.next();
            if (left.optInt(t) == most) treat = t;
        }
        if (treat.equals(NONE)) return NONE;
        if (fed >= FEEDS_A_DAY) return null;
        done.put(new JSONObject().put("do", "feed").put("fini", fini).put("treat", treat).put("at", now));
        return treat;
    }

    /** Always welcome, and only the first few in a day are worth telling the app about. */
    static void pat(JSONArray done, int fini, long now) throws JSONException {
        int n = 0;
        for (int i = 0; i < done.length(); i++) {
            JSONObject d = done.getJSONObject(i);
            if (d.optString("do").equals("cuddle") && d.optInt("fini") == fini && day(d.optLong("at")).equals(day(now))) n++;
        }
        if (n < FEEDS_A_DAY) done.put(new JSONObject().put("do", "cuddle").put("fini", fini).put("at", now));
    }

    /** The day turns at midnight UTC, the same as on fini.boo. */
    static String day(long at) { return Instant.ofEpochMilli(at).atZone(ZoneOffset.UTC).toLocalDate().toString(); }
}
