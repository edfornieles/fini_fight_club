package boo.fini.widget;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** The favourite's daily outing. The same sums as trips.ts, so the widget and the app always agree. */
final class Trips {
    static final int HOME = 0, PACKING = 1, AWAY = 2, BACK = 3;
    private static final int DAY = 1440, SOON = 30, LAST = 21 * 60;
    /** How long it stands there holding the parcel before going back to its day. The app keeps the parcel until it is opened. */
    static final int SHOW = 180;

    final int state, leaves, back, day;

    private Trips(int state, int[] o) {
        this.state = state;
        day = o == null ? 0 : o[0];
        leaves = o == null ? 0 : o[1];
        back = o == null ? 0 : o[2];
    }

    static int minute(LocalDateTime t) { return (int) (t.toEpochSecond(ZoneOffset.UTC) / 60); }

    /** {day, leaves, back}, or null on a day with no outing. */
    private static int[] outing(int fini, int day, int met) {
        int from = met / DAY;
        if (met == 0 || day < from) return null;
        int leaves = day * DAY + 9 * 60 + Visits.mix(fini, day, 5) % 120, length = 90;
        if (day == from && met + SOON > leaves) { leaves = met + 10; length = 20; }
        return leaves + length > day * DAY + LAST ? null : new int[] {day, leaves, leaves + length};
    }

    static Trips now(int fini, int now, int met, int opened) {
        int day = now / DAY;
        int[] today = outing(fini, day, met);
        if (today != null && now >= today[1] && now < today[2]) return new Trips(AWAY, today);
        int[] last = today != null && now >= today[2] ? today : null;
        for (int d = day - 1; last == null && d >= day - 3; d--) last = outing(fini, d, met);
        if (last != null && last[0] > opened) return new Trips(BACK, last);
        if (today != null && now < today[1] && now >= today[1] - SOON) return new Trips(PACKING, today);
        return new Trips(HOME, today != null && now < today[1] ? today : outing(fini, day + 1, met));
    }

    /** Minutes until something changes, so the widget can be there to show it. 0 if nothing is coming up. */
    int next(int now) {
        for (int t : new int[] {leaves - SOON, leaves, back, back + SHOW}) if (leaves > 0 && t > now) return t - now;
        return 0;
    }

    /** Who looks after the place while it's out. */
    static int sitter(int fini, List<Integer> all, int day) {
        List<Integer> others = new ArrayList<>(all);
        others.remove((Integer) fini);
        return others.isEmpty() ? 0 : others.get(Visits.mix(fini, day, 6) % others.size());
    }

    static String clock(int minute) { return String.format(Locale.UK, "%d:%02d", minute % DAY / 60, minute % 60); }
}
