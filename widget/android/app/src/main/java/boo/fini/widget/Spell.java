package boo.fini.widget;

import org.json.JSONArray;
import org.json.JSONObject;

/** How long a town's weather has lasted, and whether that is long for that town. In Dubai nobody is tired of the sun. */
final class Spell {
    static final int PAST = 60, ENOUGH = 5;
    /** "" is an ordinary day. "long": more of the same than usual. "rainbow": sun after a long wet run. "over": something else new after a long run. "first": the first snow in months. */
    final String kind;
    /** How many days the run is, or was. */
    final int days;

    private Spell(String kind, int days) { this.kind = kind; this.days = days; }
    static final Spell NONE = new Spell("", 0);

    /** What a whole day counts as: 's' snow, 'r' wet, 'c' mostly sunny, 'o' none of them, '?' not known. A shower doesn't make a wet day. */
    private static char day(JSONObject daily, int i) {
        JSONArray wet = daily.optJSONArray("precipitation_sum"), snow = daily.optJSONArray("snowfall_sum"), sun = daily.optJSONArray("sunshine_duration"), light = daily.optJSONArray("daylight_duration");
        if (wet == null || snow == null || sun == null || light == null || i < 0 || wet.isNull(i)) return '?';
        if (snow.optDouble(i, 0) >= 1) return 's';
        if (wet.optDouble(i) >= 2) return 'r';
        return sun.optDouble(i, 0) >= 0.55 * light.optDouble(i, 86_400) ? 'c' : 'o';
    }

    /** `today` is where today is in the lists; `sky` is what it is doing this minute. */
    static Spell of(JSONObject daily, int today, String sky) {
        char now = sky.equals("rain") ? 'r' : sky.equals("snow") ? 's' : sky.equals("clear") ? 'c' : ' ';
        if (now == ' ' || today < 14 || day(daily, today) == '?') return NONE;
        StringBuilder past = new StringBuilder(); // yesterday first
        for (int i = today - 1; i >= 0 && day(daily, i) != '?'; i--) past.append(day(daily, i));
        if (past.length() < 14) return NONE;

        int same = run(past, now, 0);
        if (same > 0) return same + 1 >= tiring(past, now) ? new Spell("long", same + 1) : NONE;
        // Something new. A bright hour in the middle of a wet day isn't a change in the weather.
        char all = day(daily, today);
        if (now == 's') return past.indexOf("s") < 0 ? new Spell("first", 0) : NONE;
        if (now == 'c' && all != 'c' && all != 'o') return NONE;
        int gap = past.charAt(0) == 'o' ? 1 : 0; // one day of nothing much in between still counts
        if (now == 'c') {
            int wet = run(past, 'r', gap);
            if (wet >= tiring(past, 'r')) return new Spell("rainbow", wet);
            int dull = past.indexOf("c") < 0 ? past.length() : past.indexOf("c");
            double usual = past.length() / (1.0 + count(past, 'c'));
            return dull >= Math.min(20, Math.max(ENOUGH, 2.5 * usual)) ? new Spell("over", dull) : NONE;
        }
        int dry = past.indexOf("r") < 0 ? past.length() : past.indexOf("r");
        return run(past, 'c', gap) >= tiring(past, 'c') || dry >= Math.min(20, Math.max(10, 2.5 * past.length() / (1.0 + count(past, 'r')))) ? new Spell("over", dry) : NONE;
    }

    private static int run(CharSequence past, char kind, int from) {
        int n = 0;
        while (from + n < past.length() && past.charAt(from + n) == kind) n++;
        return n;
    }
    private static int count(CharSequence past, char kind) { return (int) past.chars().filter((c) -> c == kind).count(); }

    /** Days in a row that are too many there: at least five, and two and a half times what is usual. */
    private static double tiring(CharSequence past, char kind) {
        double share = count(past, kind) / (double) past.length();
        return share >= 1 ? Double.MAX_VALUE : Math.max(ENOUGH, 2.5 / (1 - share));
    }
}
