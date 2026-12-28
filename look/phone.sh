adb install -r widget/android/app/build/outputs/apk/debug/app-debug.apk
adb install -r look/standin/app/build/outputs/apk/debug/app-debug.apk
timeout 150 node look/ask.mjs
# run 3
