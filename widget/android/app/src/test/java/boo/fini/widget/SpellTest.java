package boo.fini.widget;

import static org.junit.Assert.assertEquals;

import org.json.JSONArray;
import org.json.JSONObject;
import org.junit.Test;

public class SpellTest {
    /** One letter a day, oldest first, today last: s snow, r rain, c sun, o grey. */
    private static String spell(String days, String sky) throws Exception {
        JSONArray wet = new JSONArray(), snow = new JSONArray(), sun = new JSONArray(), light = new JSONArray();
        for (char d : days.toCharArray()) {
            wet.put(d == 'r' ? 6 : d == 's' ? 4 : 0.2);
            snow.put(d == 's' ? 5 : 0);
            sun.put(d == 'c' ? 30000 : 4000);
            light.put(36000);
        }
        Spell s = Spell.of(new JSONObject().put("precipitation_sum", wet).put("snowfall_sum", snow).put("sunshine_duration", sun).put("daylight_duration", light), days.length() - 1, sky);
        return s.kind + (s.days > 0 ? " " + s.days : "");
    }
    private static String times(String s, int n) { return new String(new char[n]).replace("\0", s); }

    @Test public void theFifthWetDayIsOneTooMany() throws Exception {
        String mixed = times("corco", 10);
        assertEquals("", spell(mixed + "rrrr", "rain"));
        assertEquals("long 5", spell(mixed + "rrrrr", "rain"));
        assertEquals("long 6", spell(mixed + "rrrrrr", "rain"));
    }

    @Test public void theDayItChangesIsAParty() throws Exception {
        String mixed = times("corco", 10);
        assertEquals("rainbow 6", spell(mixed + "rrrrrrc", "clear"));
        assertEquals("one grey day between doesn't spoil it", "rainbow 6", spell(mixed + "rrrrrroc", "clear"));
        assertEquals("a bright hour on a wet day isn't a change", "", spell(mixed + "rrrrrrr", "clear"));
        assertEquals("the day after is just a nice day", "", spell(mixed + "rrrrrrcc", "clear"));
        assertEquals("over 9", spell(mixed + "ccccccc" + "r", "rain"));
        assertEquals("over 21", spell(times("co", 15) + times("o", 20) + "c", "clear"));
    }

    @Test public void longMeansLongForThatTown() throws Exception {
        assertEquals("Dubai is never tired of the sun", "", spell(times("c", 60), "clear"));
        assertEquals("a wet town puts up with more", "", spell(times("rrrc", 14) + "rrrrrr", "rain"));
        assertEquals("over 59", spell(times("c", 59) + "r", "rain"));
        assertEquals("first", spell(times("orc", 18) + "s", "snow"));
        assertEquals("", spell(times("orc", 10) + "socs", "snow"));
    }

    @Test public void saysNothingWithoutEnoughToGoOn() throws Exception {
        assertEquals("", spell("rrrrrrr", "rain"));
        assertEquals("", Spell.of(new JSONObject(), 60, "rain").kind);
    }
}
