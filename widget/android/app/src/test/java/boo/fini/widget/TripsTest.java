package boo.fini.widget;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import java.time.LocalDateTime;
import org.junit.Test;

public class TripsTest {
    private static final int MET = Trips.minute(LocalDateTime.of(2026, 12, 1, 13, 0));

    /** widget.test.ts checks the app against this same list: every 50 minutes for three days, unwrapping on the second. */
    @Test public void agreesWithTheApp() {
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < 87; i++) s.append(Trips.now(1077, MET + i * 50, MET, i > 40 ? MET / 1440 + 1 : 0).state);
        assertEquals("133333333333333333333333323333333333333330000000000000022333333333333333333333333332233", s.toString());
    }

    @Test public void theFirstOneIsSoon() {
        Trips t = Trips.now(1077, MET, MET, 0);
        assertEquals(MET + 10, t.leaves);
        assertEquals(Trips.AWAY, Trips.now(1077, MET + 11, MET, 0).state);
        assertEquals("13:30", Trips.clock(t.back));
        assertEquals(Trips.BACK, Trips.now(1077, MET + 30, MET, 0).state);
        assertEquals(Trips.HOME, Trips.now(1077, MET + 30, MET, MET / 1440).state);
    }

    @Test public void theFirstOneCanBeLate() {
        int late = Trips.minute(LocalDateTime.of(2026, 12, 1, 23, 10));
        assertEquals("23:20", Trips.clock(Trips.now(1077, late, late, 0).leaves));
        assertEquals(late / 1440 + 1, Trips.now(1077, late + 30, late + 30, 0).day); // no time left today
    }

    @Test public void noneBeforeYouMeetAndTheWidgetWakesForTheNext() {
        assertEquals(0, Trips.now(1077, MET, 0, 0).next(MET));
        for (int now = MET; now < MET + 5000; now += 37) {
            Trips t = Trips.now(1077, now, MET, 0);
            int wait = t.next(now);
            assertTrue(wait >= 0);
            if (t.state == Trips.AWAY) assertEquals(t.back - now, wait);
        }
    }
}
