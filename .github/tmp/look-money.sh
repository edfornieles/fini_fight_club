mkdir -p widget/shots; rm -f widget/shots/*
sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
F="node widget/scripts/film.mjs"
UP=100,99,101,100,101,100.5,101.5,101,103,102.5,104.8,108.6
OK=100,99,101,100,101,100.5,101.5,101,103,102.5,103.4,104.6
D=100,99,101,100,100.5,101,102,101,103,102.4,104,102.65
B=100,99,101,100,100.5,101,102,101.4,103,102.4,104.5,95.9
q() { echo "source=company&sky=&mood=$1&pose=$2&series=$3&phase=$4&fini=1068"; }
timeout 200 node .github/tmp/desk2.mjs
export SIZE=540x960
$F film widget/shots/down.mp4 "$(q sad down $D day)" 0.6 10 &
$F film widget/shots/up.mp4 "$(q thrilled bigup $UP day)" 0.6 9 &
wait
export SIZE=640x860 WIDE=640
$F stills widget/shots/big.jpg "$(q thrilled bigup $UP day)" 4.6 9 &
$F stills widget/shots/dn.jpg "$(q sad down $D day)" 9 12 14 &
wait
$F stills widget/shots/tears.jpg "$(q poorly tears $B day)" 7 9 &
$F stills widget/shots/dusk.jpg "$(q happy up $OK golden)" 5 8 &
wait
git checkout -- widget/web/public/worlds
