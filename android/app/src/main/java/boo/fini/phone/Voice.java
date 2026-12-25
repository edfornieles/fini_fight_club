package boo.fini.phone;

import android.content.Context;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import java.util.ArrayList;
import java.util.Locale;

/** Ears and mouth. Uses whatever speech service the phone has; only listens while asked to. */
final class Voice implements RecognitionListener {
    interface Ears {
        void hearing(String soFar);
        void heard(String said);
        /** Nothing usable. say is what to show, or null if silence is fine. */
        void missed(String say);
    }

    private final Context context;
    private final Ears ears;
    private final Handler main = new Handler(Looper.getMainLooper());
    private SpeechRecognizer recognizer;
    private TextToSpeech mouth;
    private boolean canSpeak, listening;
    private Runnable afterwards;
    private int line;

    Voice(Context context, Ears ears) {
        this.context = context;
        this.ears = ears;
        mouth = new TextToSpeech(context, status -> {
            canSpeak = status == TextToSpeech.SUCCESS;
            if (!canSpeak) return;
            mouth.setLanguage(Locale.UK);
            mouth.setPitch(1.7f);
            mouth.setSpeechRate(1.1f);
        });
        mouth.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { main.post(() -> finished(id)); }
            @Override public void onError(String id) { main.post(() -> finished(id)); }
        });
    }

    private void finished(String id) {
        if (!id.equals(String.valueOf(line)) || afterwards == null) return;
        Runnable next = afterwards;
        afterwards = null;
        next.run();
    }

    /** then runs once it has been said, or straight away if this phone has no voice. */
    void say(String words, Runnable then) {
        afterwards = then;
        String id = String.valueOf(++line);
        if (!canSpeak || mouth.speak(words, TextToSpeech.QUEUE_FLUSH, null, id) != TextToSpeech.SUCCESS) main.post(() -> finished(id));
    }

    void hush() { afterwards = null; line++; if (mouth != null) mouth.stop(); }

    void listen() {
        hush();
        if (!SpeechRecognizer.isRecognitionAvailable(context)) { ears.missed("This phone has no speech recognition, so I can't hear you."); return; }
        if (recognizer == null) {
            recognizer = SpeechRecognizer.createSpeechRecognizer(context);
            recognizer.setRecognitionListener(this);
        }
        if (listening) recognizer.cancel();
        listening = true;
        recognizer.startListening(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "en-GB")
            .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true));
    }

    /** They let go: work out what they said. */
    void enough() { if (listening) recognizer.stopListening(); }
    void stop() { hush(); if (listening) { recognizer.cancel(); listening = false; } }
    void close() { stop(); if (recognizer != null) recognizer.destroy(); recognizer = null; mouth.shutdown(); }

    private static String first(Bundle b) {
        ArrayList<String> all = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return all == null || all.isEmpty() ? "" : all.get(0).trim();
    }
    @Override public void onPartialResults(Bundle b) { String s = first(b); if (listening && !s.isEmpty()) ears.hearing(s); }
    @Override public void onResults(Bundle b) {
        if (!listening) return;
        listening = false;
        String s = first(b);
        if (s.isEmpty()) ears.missed("I didn't catch that."); else ears.heard(s);
    }
    @Override public void onError(int e) {
        if (!listening) return;
        listening = false;
        ears.missed(e == SpeechRecognizer.ERROR_NO_MATCH || e == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ? "I didn't catch that."
            : e == SpeechRecognizer.ERROR_NETWORK || e == SpeechRecognizer.ERROR_NETWORK_TIMEOUT ? "I need the internet to hear you on this phone."
            : e == SpeechRecognizer.ERROR_CLIENT ? null : "My ears aren't working. Try again?");
    }
    @Override public void onReadyForSpeech(Bundle b) { }
    @Override public void onBeginningOfSpeech() { }
    @Override public void onRmsChanged(float v) { }
    @Override public void onBufferReceived(byte[] b) { }
    @Override public void onEndOfSpeech() { }
    @Override public void onEvent(int i, Bundle b) { }
}
