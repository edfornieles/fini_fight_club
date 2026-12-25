package boo.fini.phone;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.RemoteInput;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

/** If allowed, notices messages from any chat app so Fini can read them out and answer them.
 *  Only the latest is kept, only in memory. Its words are read aloud, never acted on. */
public final class Messages extends NotificationListenerService {
    static final class Message {
        final String from, text, key;
        private final PendingIntent send;
        private final RemoteInput[] inputs;
        Message(String from, String text, String key, PendingIntent send, RemoteInput[] inputs) { this.from = from; this.text = text; this.key = key; this.send = send; this.inputs = inputs; }

        boolean reply(Context c, String words) {
            Bundle typed = new Bundle();
            for (RemoteInput i : inputs) typed.putCharSequence(i.getResultKey(), words);
            Intent fill = new Intent();
            RemoteInput.addResultsToIntent(inputs, fill, typed);
            try { send.send(c, 0, fill); return true; } catch (PendingIntent.CanceledException e) { return false; }
        }
    }
    interface Watcher { void arrived(Message m); }

    static Message latest;
    static Watcher watcher;
    static boolean on;

    @Override public void onListenerConnected() { on = true; }
    @Override public void onListenerDisconnected() { on = false; latest = null; }

    @Override public void onNotificationPosted(StatusBarNotification posted) {
        Notification n = posted.getNotification();
        if (posted.getPackageName().equals(getPackageName()) || (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0 || n.actions == null) return;
        CharSequence from = n.extras.getCharSequence(Notification.EXTRA_TITLE), text = n.extras.getCharSequence(Notification.EXTRA_TEXT);
        if (from == null || text == null) return;
        for (Notification.Action a : n.actions) {
            RemoteInput[] in = a.getRemoteInputs();
            if (in == null || in.length == 0 || a.actionIntent == null) continue;
            Message m = new Message(from.toString(), text.toString(), posted.getKey(), a.actionIntent, in);
            new Handler(Looper.getMainLooper()).post(() -> { latest = m; if (watcher != null) watcher.arrived(m); });
            return;
        }
    }
    @Override public void onNotificationRemoved(StatusBarNotification gone) {
        new Handler(Looper.getMainLooper()).post(() -> { if (latest != null && latest.key.equals(gone.getKey())) latest = null; });
    }
}
