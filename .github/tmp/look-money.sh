rm -f widget/shots/*
sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
F="node widget/scripts/film.mjs"
UP=90,92,91,95,94,97,99,98,101,100,103,104,102,105,107,106,109,108,110,112,111,121
OK=90,92,91,95,94,97,99,98,101,100,103,104,102,105,107,106,109,108,107,110,109,111
D=110,108,109,107,108,106,107,105,106,104,105,103,104,103,104,102,103,102,103,102,103
L=100,100.2,100.1,100.3,100.2,100.4,100.3,100.2,100.4,100.3,100.5,100.4,100.3,100.5,100.4,100.6,100.5,100.4,100.6,100.5,100.6,100.6
W=100,104,98,105,97,106,99,108,96,104,98,105,97,106,99,108,96,106,97,107,95,102
q() { echo "source=company&sky=&mood=$1&pose=$2&series=$3&phase=$4"; }
export SIZE=540x960
$F film widget/shots/1-bigup.mp4 "$(q thrilled bigup $UP night)&fini=1077" 0.6 9 &
$F film widget/shots/2-up.mp4 "$(q happy up $OK morning)&fini=1052" 15.2 21 &
$F film widget/shots/3-level.mp4 "$(q calm level $L first)&fini=1207" 0.6 7.6 &
$F film widget/shots/4-down.mp4 "$(q sad down $D,101 day)&fini=1024" 0.6 9.4 &
wait
$F film widget/shots/5-bigdown.mp4 "$(q poorly bigdown $D,92 day)&fini=1095" 0.6 8.8 &
$F film widget/shots/6-rebound.mp4 "$(q happy rebound $D,97,95,99 golden)&fini=1214" 0.6 8.6 &
$F film widget/shots/7-swing.mp4 "$(q calm swing $W dusk)&fini=1068" 0.6 7.4 &
$F film widget/shots/8-shut.mp4 "$(q calm shut $OK evening)&fini=1034" 0.6 7.6 &
wait
