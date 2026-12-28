package boo.fini.widget;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import java.time.ZoneOffset;
import org.json.JSONObject;
import org.junit.Test;

public class TotalsTest {
    private static final long EIGHT = 1798401600000L, HOUR = 3600_000L, DAY = 24 * HOUR; // 27 December 2026, 20:00

    private static String due(String done, long now) throws Exception {
        return Totals.due(new JSONObject("{at:" + EIGHT + ",day:'2026-12-27',done:[" + done + "]}"), now, ZoneOffset.UTC);
    }

    @Test public void countsAWidgetOnceThenIfItIsStillThere() throws Exception {
        assertEquals("widget", due("", EIGHT));
        assertNull(due("widget", EIGHT + HOUR));
        assertNull("still up past midnight", due("widget", EIGHT + 5 * HOUR));
        assertEquals("widget_next_day", due("widget", EIGHT + 12 * HOUR));
        assertNull(due("widget,widget_next_day", EIGHT + 13 * HOUR));
        assertNull(due("widget", EIGHT + 3 * DAY));
        assertEquals("widget_week_later", due("widget", EIGHT + 8 * DAY));
        assertNull(due("widget,widget_week_later", EIGHT + 9 * DAY));
        assertNull(due("widget", EIGHT + 30 * DAY));
    }

    @Test public void triesAgainAfterNoSignal() throws Exception {
        assertEquals("widget", due("", EIGHT + 2 * DAY));
        assertNull("too late to say", due("", EIGHT + 20 * DAY));
    }
}
