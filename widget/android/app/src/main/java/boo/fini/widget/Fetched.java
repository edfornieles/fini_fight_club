package boo.fini.widget;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Finiboos that are not packed inside the app: fetched from fini.boo the first time they are needed, then kept on the phone.
 *  The only thing the website is told is which one. Android may clear the folder when space is short, and then it is fetched again. */
final class Fetched {
    private static final Pattern MODEL = Pattern.compile("/characters/(\\d{1,5})\\.glb"), CARD = Pattern.compile("/cards/(\\d{1,5})\\.webp");
    private static final long MOST = 40_000_000;
    private static final ConcurrentHashMap<String, Object> BUSY = new ConcurrentHashMap<>();
    private final File folder;

    Fetched(File folder) { this.folder = folder; }

    /** Where a file lives on the website, or null for anything that may not be fetched. */
    static String address(String path) {
        Matcher m = MODEL.matcher(path);
        // New specials have numbers above the original ten thousand, and come with the website itself.
        if (m.matches()) return "https://fini.boo" + (m.group(1).length() > 4 ? "" : "/fini-assets") + path;
        m = CARD.matcher(path);
        return m.matches() ? "https://fini.boo/cards/" + m.group(1) + ".webp" : null;
    }

    /** Whether these first twelve bytes begin a whole model or picture of this many bytes. Both kinds say how long they are,
     *  so this also catches half a file, and a web page sent in place of one that is missing. */
    static boolean whole(byte[] b, long size) {
        if (b.length < 12) return false;
        String kind = new String(b, 0, 4, java.nio.charset.StandardCharsets.ISO_8859_1);
        if (kind.equals("glTF")) return number(b, 8) == size;
        return kind.equals("RIFF") && number(b, 4) + 8 == size;
    }

    private static long number(byte[] b, int at) {
        return (b[at] & 255L) | (b[at + 1] & 255L) << 8 | (b[at + 2] & 255L) << 16 | (b[at + 3] & 255L) << 24;
    }

    private File place(String path) { return new File(folder, path.substring(1).replace('/', '-')); }

    /** The models already here. */
    List<Integer> models() {
        List<Integer> out = new ArrayList<>();
        String[] names = folder.list();
        if (names != null) for (String n : names) if (n.matches("characters-\\d+\\.glb")) out.add(Integer.parseInt(n.replaceAll("\\D", "")));
        return out;
    }

    /** Fetches nothing until somebody reads it, so the page's other files don't wait in line behind a slow one. */
    InputStream open(String path) {
        return new InputStream() {
            private InputStream in;
            private InputStream in() throws IOException { return in != null ? in : (in = new FileInputStream(get(path))); }
            @Override public int read() throws IOException { return in().read(); }
            @Override public int read(byte[] b, int from, int n) throws IOException { return in().read(b, from, n); }
            @Override public void close() throws IOException { if (in != null) in.close(); }
        };
    }

    private File get(String path) throws IOException {
        File file = place(path);
        synchronized (BUSY.computeIfAbsent(path, (k) -> new Object())) { // asked for twice at once: the second waits for the first
            if (file.isFile()) return file;
            if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("no room");
            File part = new File(folder, file.getName() + ".part");
            try {
                download(address(path), part);
                if (!part.renameTo(file)) throw new IOException("could not keep it");
            } finally {
                part.delete();
            }
            return file;
        }
    }

    private static void download(String url, File to) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(8000);
        c.setReadTimeout(15000);
        c.setRequestProperty("User-Agent", Web.AGENT);
        try {
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode());
            byte[] buf = new byte[65536], first = new byte[12];
            long size = 0;
            try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(to)) {
                for (int n; (n = in.read(buf)) > 0; size += n) {
                    for (int i = 0; i < n && size + i < 12; i++) first[(int) size + i] = buf[i];
                    if (size + n > MOST) throw new IOException("too big");
                    out.write(buf, 0, n);
                }
            }
            if (!whole(first, size)) throw new IOException("not a whole Finiboo");
        } finally {
            c.disconnect();
        }
    }
}
