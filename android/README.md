# Finiboo phone

An Android home screen (Android 11 and up) where you hold your Finiboo and ask for things.

- **Music:** "play some Nina Simone", "pause", "next", "louder"
- **People:** "call Sam", "text Sam I'm late", "WhatsApp Sam I'm late"
- **Messages:** "what did they say?", "reply that I'm on my way" (needs message access, in the ••• menu)
- **Taxi:** "get me a taxi to Somerset House"
- **Phone:** "wake me at 8", "timer for 10 minutes", "torch", "open Maps"

Texts and replies are read back and only sent on a yes. WhatsApp and Uber open filled in, and you press the last button.
Sentences are understood on the phone. Turning your voice into words uses the phone's own speech service, which may use the internet.

## Install

GitHub builds it on every push to `fini-phone`: open the repo's **Actions** tab, the latest **Fini phone app** run, and download
**fini-phone** at the bottom. Unzip it, put `app-debug.apk` on the phone and open it. Each build is signed afresh, so remove the old
one before installing the next.

## A phone that is all Finiboo

For a spare phone. Finiboo becomes the permanent home screen, the lock screen goes, and the screen stays on while plugged in. No unlocking
needed. **Anyone who picks it up can call and text from it**, so keep your own accounts off it.

1. Wipe the phone. During setup, skip adding a Google account.
2. Turn on USB debugging, connect it to a computer with [adb](https://developer.android.com/tools/adb), and run:

       adb install app-debug.apk
       adb shell dpm set-device-owner boo.fini.phone/.Owner

3. Press home.

To undo it: •••, then **Stop this being a Finiboo phone**.
