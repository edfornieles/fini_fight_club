(while true; do echo "$(date +%T) $(ps -C qemu-system-x86_64-headless -o rss=,nlwp=,pcpu= | head -1) free $(free -m | awk '/Mem/{print $7}')"; sleep 5; done > /tmp/mem.txt) &
adb install -r /tmp/apk/app-debug.apk && node widget/scripts/phone.mjs widget/shots
