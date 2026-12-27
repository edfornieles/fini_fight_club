package boo.fini.widget;

import org.json.JSONException;
import org.json.JSONObject;

/**
 * How well one Fini is looked after. The widget and the app both go through here, so they always agree.
 * Nothing bad ever happens to a neglected Fini: it gets peckish, never ill.
 */
final class Care {
    static final int FULL = 5, HEARTS_PER_PACK = 40;
    private static final long HUNGER = 3 * 3600_000L, STROKE = 60_000L;

    int hearts;
    int full = 2;
    long fullAt, strokedAt;

    static Care from(JSONObject o) {
        Care c = new Care();
        if (o == null) return c;
        c.hearts = o.optInt("hearts");
        c.full = o.optInt("full", 2);
        c.fullAt = o.optLong("fullAt");
        c.strokedAt = o.optLong("strokedAt");
        return c;
    }

    JSONObject json() {
        try {
            return new JSONObject().put("hearts", hearts).put("full", full).put("fullAt", fullAt).put("strokedAt", strokedAt);
        } catch (JSONException e) {
            throw new IllegalStateException(e);
        }
    }

    /** A Fini gets one snack hungrier every three hours. */
    void settle(long now) {
        if (fullAt == 0 || fullAt > now) fullAt = now;
        long steps = (now - fullAt) / HUNGER;
        if (steps <= 0) return;
        full = (int) Math.max(0, full - steps);
        fullAt += steps * HUNGER;
    }

    /** Does one kind thing. Returns the hearts it earned, or -1 when the Fini is too full to eat. */
    int give(String kind, int amount, long now) {
        settle(now);
        int earned;
        switch (kind) {
            case "feed":
                if (full >= FULL) return -1;
                full++;
                earned = 2;
                break;
            case "play":
                earned = Math.max(0, Math.min(10, amount));
                break;
            default: // stroking is always welcome, but earns at most a heart a minute
                if (now - strokedAt < STROKE && now >= strokedAt) return 0;
                strokedAt = now;
                earned = 1;
        }
        hearts += earned;
        return earned;
    }
}
