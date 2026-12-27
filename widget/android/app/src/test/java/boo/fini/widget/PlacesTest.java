package boo.fini.widget;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import org.json.JSONObject;
import org.junit.Test;

public class PlacesTest {
    private static JSONObject link(String config) throws Exception { return new JSONObject("{source:'weather',config:" + config + "}"); }
    private static final String TWO = "{value:'53.8,-1.5',label:'Leeds',towns:[{value:'53.8,-1.5',label:'Leeds'},{value:'35.7,139.7',label:'Tokyo'}]}";

    @Test public void goesRoundItsTowns() throws Exception {
        JSONObject leeds = link(TWO), tokyo = Places.in(leeds, Places.next(leeds));
        assertEquals("Tokyo", tokyo.getJSONObject("config").getString("label"));
        assertEquals("53.8,-1.5", Places.next(tokyo));
        assertEquals("the saved link is left alone", "Leeds", leeds.getJSONObject("config").getString("label"));
        assertEquals("a town taken off the list", "53.8,-1.5", Places.here(Places.in(leeds, "1,1")));
    }

    @Test public void oneTownOrNoneHasNowhereToGo() throws Exception {
        assertNull(Places.next(link("{value:'53.8,-1.5',label:'Leeds'}")));
        assertNull(Places.next(new JSONObject("{source:'football',config:{value:'1'}}")));
        assertEquals("", Places.here(new JSONObject("{source:'football',config:{value:'1'}}")));
    }

    @Test public void keepsTheTimeOfTheTown() throws Exception {
        LocalDateTime now = LocalDateTime.ofInstant(Instant.parse("2026-12-27T23:30:00Z"), ZoneId.systemDefault());
        JSONObject tokyo = Places.in(link(TWO), "35.7,139.7");
        assertEquals("by the sun", 8, Places.hour(now, tokyo, null));
        Reading r = new Reading();
        r.ahead = 32400L;
        assertEquals("by the forecast", 8, Places.hour(now, tokyo, Reading.from(r.json())));
        assertEquals(now.getHour(), Places.hour(now, new JSONObject("{source:'battery'}"), null));
    }
}
