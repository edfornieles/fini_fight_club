rm -f widget/shots/*
sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
F="node widget/scripts/film.mjs"
export SIZE=540x960
$F film widget/shots/fedup.mp4 "sky=rain&spell=long&fini=1024" 0.6 7 &
$F film widget/shots/atlast.mp4 "sky=clear&spell=rainbow&fini=1024" 0.6 9.6 &
$F film widget/shots/rouse.mp4 "sky=clear&phase=night&sleep=night&fini=1214" 0.6 11 &
wait
$F film widget/shots/morning.mp4 "sky=clear&phase=morning&sleep=morning&fini=1207" 0.6 18 &
$F film widget/shots/wilt.mp4 "sky=clear&spell=long&fini=1095" 0.6 7 &
$F film widget/shots/rainatlast.mp4 "sky=rain&spell=over&fini=1095" 0.6 9 &
wait
export SIZE=300x420
$F everyone widget/shots/all-rouse.jpg "sky=clear&phase=night&sleep=night" 5.3 &
$F everyone widget/shots/all-atlast.jpg "sky=clear&spell=rainbow" 4.4 &
$F everyone widget/shots/all-fedup.jpg "sky=rain&spell=long" 4 &
wait
$F everyone widget/shots/all-snow.jpg "sky=snow" 9.4 &
$F everyone widget/shots/all-wash.jpg "sky=clear&phase=morning&sleep=morning" 13 &
wait
