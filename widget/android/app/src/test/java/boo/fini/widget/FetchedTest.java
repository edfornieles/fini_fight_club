package boo.fini.widget;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.io.File;
import java.io.InputStream;
import java.nio.file.Files;
import java.util.Collections;
import org.junit.Test;

public class FetchedTest {
    @Test public void onlyFinibooFilesMayBeFetched() {
        assertEquals("https://fini.boo/fini-assets/characters/1666.glb", Fetched.address("/characters/1666.glb"));
        assertEquals("https://fini.boo/characters/11818.glb", Fetched.address("/characters/11818.glb"));
        assertEquals("https://fini.boo/cards/7.webp", Fetched.address("/cards/7.webp"));
        for (String no : new String[] {"/characters/../x.glb", "/characters/1.glb/x", "/characters/123456.glb", "/characters/a.glb", "/cards/1.png", "/index.html", "//evil.com/cards/1.webp", "/cards/1.webp\n"})
            assertNull(no, Fetched.address(no));
    }

    @Test public void knowsAWholeFileFromHalfOneOrAWebPage() {
        byte[] model = {'g', 'l', 'T', 'F', 2, 0, 0, 0, 0, 1, 1, 0}, card = {'R', 'I', 'F', 'F', 100, 0, 0, 0, 'W', 'E', 'B', 'P'};
        assertTrue(Fetched.whole(model, 65792));
        assertFalse(Fetched.whole(model, 65791));
        assertTrue(Fetched.whole(card, 108));
        assertFalse(Fetched.whole(card, 100));
        assertFalse(Fetched.whole("<!doctype html>".getBytes(), 15));
        assertFalse(Fetched.whole(new byte[0], 0));
    }

    @Test public void oneAlreadyOnThePhoneNeedsNoSignal() throws Exception {
        File folder = Files.createTempDirectory("fini").toFile();
        byte[] body = {1, 2, 3};
        Files.write(new File(folder, "characters-42.glb").toPath(), body);
        Files.write(new File(folder, "characters-43.glb.part").toPath(), body);
        Fetched f = new Fetched(folder);
        byte[] got = new byte[3];
        try (InputStream in = f.open("/characters/42.glb")) { assertEquals(3, in.read(got)); assertEquals(-1, in.read()); }
        assertArrayEquals(body, got);
        assertEquals(Collections.singletonList(42), f.models());
    }
}
