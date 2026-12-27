package boo.fini.widget;

import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.List;

/**
 * Your Finis drop in on each other. Who, when and how they get on is worked out from the clock and who they are,
 * so the widget and the app (visits.ts) always agree without telling each other anything.
 */
final class Visits {
    static final int FAMILY = 0, PALS = 1, RIVALS = 2, SHY = 3;
    private static final int HOURS = 2;

    /** Visiting time changes every two hours. */
    static int slot(LocalDateTime now) { return (int) (now.toEpochSecond(ZoneOffset.UTC) / 3600 / HOURS); }

    /** Who is visiting this Fini now, or 0. Nobody calls at night, and about one visiting time in three is quiet. */
    static int guest(int host, List<Integer> all, LocalDateTime now) {
        int hour = now.getHour(), slot = slot(now);
        if (hour < 8 || hour >= 22 || all.size() < 2 || mix(host, slot, 1) % 3 == 0) return 0;
        int from = mix(host, slot, 2) % all.size();
        return all.get(from) != host ? all.get(from) : all.get((from + 1) % all.size());
    }

    /** How two Finis get on. Always the same for the same two. */
    static int bond(int a, int b, boolean sameFamily) { return sameFamily ? FAMILY : 1 + mix(Math.min(a, b), Math.max(a, b), 3) % 3; }

    static int mix(int a, int b, int c) {
        int h = a * 73856093 ^ b * 19349663 ^ c * 83492791;
        h ^= h >>> 13;
        h *= 0x5bd1e995;
        return (h ^ h >>> 15) & 0x7fffffff;
    }

    private static final String[][] LINES = {
        {"%s came round. We have the same feet!", "%s is telling the story about the spoon again.", "Family lunch. %s ate my half."},
        {"%s is here! We're doing the dance.", "%s brought a stick. It's a really good stick.", "Me and %s are building a den."},
        {"%s says they're taller. It's the hat.", "%s is in my spot. My SPOT.", "We're having a staring contest. %s blinked."},
        {"%s is hiding behind me. Hello, %s.", "%s waved! Tiny wave. Huge news.", "%s doesn't say much. We're looking at a beetle."},
    };
    static String line(int bond, String guest, int slot) { return LINES[bond][slot % 3].replace("%s", guest); }

    /** The picture the visitor is in. */
    static String pose(int bond) { return bond == RIVALS ? "sulk" : bond == SHY ? "calm" : "love"; }
}
