package boo.fini.widget;

import android.content.Context;
import android.content.SharedPreferences;
import java.io.IOException;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The AI half of the chat. Off unless the app is built with the address of Fini's own server (see widget/README.md).
 * The key for the AI lives on that server, never in the app. Each phone gets an anonymous pass, which is what the daily limit counts.
 */
final class Chat {
    static boolean ready() { return !BuildConfig.CHAT_URL.isEmpty() && !BuildConfig.SUPABASE_URL.isEmpty(); }

    static String say(Context c, JSONObject message) throws IOException, JSONException {
        if (!ready()) throw new IOException("off");
        String answer = Web.send(BuildConfig.CHAT_URL, message.toString(), "Authorization", "Bearer " + pass(c));
        return new JSONObject(answer).getString("text");
    }

    private static synchronized String pass(Context c) throws IOException, JSONException {
        SharedPreferences p = c.getSharedPreferences("chat", Context.MODE_PRIVATE);
        if (p.getLong("until", 0) > System.currentTimeMillis() + 60_000) return p.getString("pass", "");
        String auth = BuildConfig.SUPABASE_URL + "/auth/v1/", renew = p.getString("renew", "");
        JSONObject got = null;
        if (!renew.isEmpty()) {
            try {
                got = new JSONObject(Web.send(auth + "token?grant_type=refresh_token", new JSONObject().put("refresh_token", renew).toString(), "apikey", BuildConfig.SUPABASE_ANON_KEY));
            } catch (IOException e) { /* too old: ask for a new one */ }
        }
        if (got == null) got = new JSONObject(Web.send(auth + "signup", "{}", "apikey", BuildConfig.SUPABASE_ANON_KEY));
        p.edit().putString("pass", got.getString("access_token")).putString("renew", got.getString("refresh_token"))
            .putLong("until", System.currentTimeMillis() + got.getLong("expires_in") * 1000).apply();
        return got.getString("access_token");
    }
}
