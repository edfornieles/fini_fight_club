package boo.fini.widget;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

public class CareTest {
    private static final long NOON = 1798372800000L, DAY = 24 * 3600_000L; // 27 December 2026

    @Test public void eatsWhatItLovesThenWhateverThereIsMostOf() throws Exception {
        JSONObject larder = new JSONObject("{day:'2026-12-27',treats:{berry:3,acorn:1,honey:1},loves:{'7':'honey'},fed:{}}");
        JSONArray done = new JSONArray();
        assertEquals("honey", Care.feed(larder, done, 7, NOON));
        assertEquals("berry", Care.feed(larder, done, 7, NOON));
        assertEquals("berry", Care.feed(larder, done, 7, NOON));
        assertNull("three a day", Care.feed(larder, done, 7, NOON));
        Care.feed(larder, done, 8, NOON);
        Care.feed(larder, done, 8, NOON);
        assertEquals(Care.NONE, Care.feed(larder, done, 8, NOON));
        assertEquals(5, done.length());
    }

    @Test public void yesterdaysMealsDontCount() throws Exception {
        JSONObject larder = new JSONObject("{day:'2026-12-27',treats:{berry:9},fed:{'7':3}}");
        JSONArray done = new JSONArray();
        assertNull(Care.feed(larder, done, 7, NOON));
        assertEquals("berry", Care.feed(larder, done, 7, NOON + DAY));
        assertEquals(Care.NONE, Care.feed(new JSONObject(), done, 7, NOON));
    }

    @Test public void onlyAFewPatsAreKept() throws Exception {
        JSONArray done = new JSONArray();
        for (int i = 0; i < 20; i++) Care.pat(done, 7, NOON);
        assertEquals(3, done.length());
        Care.pat(done, 7, NOON + DAY);
        assertEquals(4, done.length());
    }
}
