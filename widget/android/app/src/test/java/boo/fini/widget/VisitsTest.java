package boo.fini.widget;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import java.time.LocalDateTime;
import java.util.Arrays;
import java.util.List;
import org.junit.Test;

public class VisitsTest {
    static final List<Integer> ALL = Arrays.asList(1077, 1068, 1046, 10, 1095);

    /** widget.test.ts checks the app against this same list. */
    @Test public void agreesWithTheApp() {
        StringBuilder s = new StringBuilder();
        for (int day = 1; day <= 3; day++) for (int hour = 0; hour < 24; hour += 3) s.append(Visits.guest(1077, ALL, LocalDateTime.of(2026, 12, day, hour, 30))).append(' ');
        assertEquals("0 0 0 0 0 10 1068 1095 0 0 0 1068 0 10 1095 0 0 0 0 10 1068 1068 10 10", s.toString().trim());
        assertEquals("3 3 3 2 0", Visits.bond(1077, 1068, false) + " " + Visits.bond(1068, 1077, false) + " " + Visits.bond(10, 1095, false) + " " + Visits.bond(1046, 1077, false) + " " + Visits.bond(10, 1095, true));
    }

    @Test public void nobodyVisitsThemselvesOrAtNight() {
        for (int i = 0; i < 2000; i++) {
            LocalDateTime t = LocalDateTime.of(2026, 1, 1, 0, 0).plusHours(i);
            int g = Visits.guest(10, ALL, t);
            assertTrue(g != 10);
            if (t.getHour() >= 22 || t.getHour() < 8) assertEquals(0, g);
        }
        assertEquals(0, Visits.guest(10, Arrays.asList(10), LocalDateTime.of(2026, 1, 1, 12, 0)));
    }
}
