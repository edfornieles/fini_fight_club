adb root; sleep 3; adb wait-for-device
adb install -r widget/android/app/build/outputs/apk/debug/app-debug.apk
U=content://boo.fini.widget.stickers
{ adb shell content query --uri $U/metadata; adb shell content query --uri $U/stickers/finiboo_moments_1
for f in hi.webp what.webp tray.png; do adb exec-out content read --uri $U/stickers_asset/finiboo_moments_1/$f | cmp - widget/stickers/app/stickers/$f && echo same $f; done
adb shell content read --uri $U/stickers_asset/finiboo_moments_1/contents.json 2>&1 | head -3
adb shell dumpsys package boo.fini.widget | grep -iA3 "stickers"; adb logcat -d | grep -E "AndroidRuntime|FATAL" | head; } > look/phone.txt 2>&1
cat look/phone.txt
# run 1
