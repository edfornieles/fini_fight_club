package boo.fini.widget;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.time.Instant;
import org.junit.Test;

public class SunTest {
    /** London on 27 December: up at 8:06, down at 15:58. In June it is still light at half past eight. */
    @Test public void theLightFollowsTheRealSun() {
        String[][] day = {{"04:00", "night"}, {"08:10", "first"}, {"09:30", "morning"}, {"12:00", "day"}, {"15:30", "golden"}, {"16:20", "dusk"}, {"18:00", "evening"}, {"23:30", "night"}};
        for (String[] t : day) assertEquals(t[0], t[1], Sun.part(Instant.parse("2026-12-27T" + t[0] + ":00Z"), 51.5, -0.12));
        assertEquals("day", Sun.part(Instant.parse("2026-06-21T18:30:00Z"), 51.5, -0.12));
        assertEquals("the other side of the world", "night", Sun.part(Instant.parse("2026-12-27T14:30:00Z"), -33.9, 151.2));
    }

    @Test public void townsAreReadAsSaved() {
        assertArrayEquals(new double[] {53.8, -1.55}, Sun.town("53.8,-1.55"), 0);
        assertNull(Sun.town(""));
        assertNull(Sun.town("a,b"));
    }

    /** The same days as widget.test.ts has for the app. */
    @Test public void coloursAreHungUpAtTheDarkEndOfTheYear() {
        assertFalse(World.lightsUp(java.time.LocalDate.of(2026, 12, 17)));
        assertTrue(World.lightsUp(java.time.LocalDate.of(2026, 12, 18)));
        assertTrue(World.lightsUp(java.time.LocalDate.of(2027, 1, 5)));
        assertFalse(World.lightsUp(java.time.LocalDate.of(2027, 1, 6)));
    }
}
