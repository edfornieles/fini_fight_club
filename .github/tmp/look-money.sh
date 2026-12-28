mkdir -p widget/shots; rm -f widget/shots/*
sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null 2>&1
F="node widget/scripts/film.mjs"
UP=90,92,91,95,94,97,99,98,101,100,103,104,102,105,107,106,109,108,110,112,111,121
OK=90,92,91,95,94,97,99,98,101,100,103,104,102,105,107,106,109,108,107,110,109,111
D=110,108,109,107,108,106,107,105,106,104,105,103,104,103,104,102,103,102,103,102,103
q() { echo "source=company&sky=&mood=$1&pose=$2&series=$3&phase=$4"; }
for g in garden-down-day garden-bigdown-day garden-bigup-day; do node widget/scripts/worlds.mjs $g; done
cp widget/web/public/worlds/garden-*.webp widget/.public/worlds/
export SIZE=540x960
$F film widget/shots/tears.mp4 "$(q poorly tears $D,92 day)&fini=1095&hand=paw&from=9.4" 0.6 16 &
$F film widget/shots/tears2.mp4 "$(q poorly tears $D,92 golden)&fini=1024&hand=head&from=9.4" 0.6 15 &
$F film widget/shots/up.mp4 "$(q thrilled bigup $UP morning)&fini=1052" 0.6 9 &
wait
SIZE=300x500 $F everyone widget/shots/all.jpg "$(q poorly tears $D,92 day)" 6.3 &
SIZE=405x720 WIDE=300 $F stills widget/shots/down.jpg "$(q sad down $D,101 day)&fini=1034" 1.5 8 14 &
wait
timeout 200 node .github/tmp/desk2.mjs
git checkout -- widget/web/public/worlds
