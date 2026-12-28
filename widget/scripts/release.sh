#!/bin/sh
# Opens the release version on an emulated phone and waits for its first question. It stops there: answering would count one more person.
# `sh widget/scripts/release.sh app-release.apk <folder for pictures>`
adb uninstall boo.fini.widget > /dev/null 2>&1
adb logcat -c
adb install "$1" || exit 1
adb shell am start -W -n boo.fini.widget/.MainActivity
for i in $(seq 40); do
  sleep 4
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
  if adb shell cat /sdcard/ui.xml 2>/dev/null | grep -q "14 or over"; then
    adb exec-out screencap -p > "$2/release.png"
    if adb logcat -d | grep -A 12 "FATAL EXCEPTION" | grep "boo.fini"; then exit 1; fi
    echo "ok   the release version opens"
    exit 0
  fi
done
adb exec-out screencap -p > "$2/release.png"
adb logcat -d | grep -E "FATAL|boo.fini|chromium" | tail -40
echo "FAIL the release version never asked its first question"
exit 1
