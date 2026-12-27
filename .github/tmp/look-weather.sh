rm -f widget/shots/*
sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
F="node widget/scripts/film.mjs"
export SIZE=300x420
$F everyone widget/shots/all-asleep.jpg "sky=clear&phase=night&sleep=night" 1.2 &
$F everyone widget/shots/all-sitting.jpg "sky=clear&phase=night&sleep=night" 5.2 &
export SIZE=540x960
$F film widget/shots/rouse.mp4 "sky=clear&phase=night&sleep=night&fini=1024" 0.4 12 &
wait
$F film widget/shots/nestle.mp4 "sky=clear&phase=night&sleep=night&fini=1214" 26 41 &
$F film widget/shots/morning.mp4 "sky=clear&phase=morning&sleep=morning&fini=1207" 0.4 19 &
wait
