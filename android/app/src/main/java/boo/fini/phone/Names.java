package boo.fini.phone;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/** Works out who was meant in "Sam Smith I'm running late". Never guesses: several matches come back as several. */
final class Names {
    final List<Integer> who = new ArrayList<>();
    String message = "";

    static String plain(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT)
            .replaceAll("['\u2019.]", "").replaceAll("[^\\p{L}\\p{N}]+", " ").trim();
    }

    /** The longest run of opening words that starts somebody's name. The rest is the message. */
    static Names find(String said, List<String> contacts) {
        Names out = new Names();
        String[] words = said.trim().split("\\s+");
        for (int n = Math.min(words.length, 5); n > 0 && out.who.isEmpty(); n--) {
            String name = plain(String.join(" ", java.util.Arrays.copyOf(words, n)));
            if (name.isEmpty()) continue;
            boolean exact = false;
            for (int i = 0; i < contacts.size(); i++) {
                String c = plain(contacts.get(i));
                if (c.equals(name)) { if (!exact) out.who.clear(); exact = true; out.who.add(i); }
                else if (!exact && c.startsWith(name + " ")) out.who.add(i);
            }
            if (!out.who.isEmpty()) {
                String m = String.join(" ", java.util.Arrays.copyOfRange(words, n, words.length));
                m = m.replaceFirst("(?i)^(?:that|saying|and say|to say)\\s+", "");
                out.message = m.isEmpty() ? "" : m.substring(0, 1).toUpperCase(Locale.ROOT) + m.substring(1);
            }
        }
        return out;
    }
}
