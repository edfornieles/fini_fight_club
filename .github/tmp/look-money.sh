rm -f widget/shots/*
F="node widget/scripts/film.mjs"
UP=90,92,91,95,94,97,99,98,101,100,103,104,102,105,107,106,109,108,110,112,111,121
OK=90,92,91,95,94,97,99,98,101,100,103,104,102,105,107,106,109,108,107,110,109,111
D=110,108,109,107,108,106,107,105,106,104,105,103,104,103,104,102,103,102,103,102,103
L=100,100.2,100.1,100.3,100.2,100.4,100.3,100.2,100.4,100.3,100.5,100.4,100.3,100.5,100.4,100.6,100.5,100.4,100.6,100.5,100.6,100.6
W=100,104,98,105,97,106,99,108,96,104,98,105,97,106,99,108,96,106,97,107,95,102
q() { echo "source=company&sky=&mood=$1&pose=$2&series=$3&phase=$4"; }
export SIZE=300x420
$F everyone widget/shots/all-tend.jpg "$(q sad down $D,101 day)" 6 &
$F everyone widget/shots/all-brace.jpg "$(q poorly bigdown $D,92 day)" 5.2 &
$F everyone widget/shots/all-bigup.jpg "$(q thrilled bigup $UP day)" 6 &
wait
$F everyone widget/shots/all-water.jpg "$(q happy up $OK morning)" 17.6 &
$F everyone widget/shots/all-inspect.jpg "$(q calm level $L first)" 4 &
$F everyone widget/shots/all-rebound.jpg "$(q happy rebound $D,97,95,99 golden)" 4.4 &
wait
export SIZE=330x560
$F stills widget/shots/s-bigup.jpg "$(q thrilled bigup $UP night)&fini=1077" 1 2.2 3.6 6 9 20 &
$F stills widget/shots/s-swing.jpg "$(q calm swing $W dusk)&fini=1068" 1 2 3 5 8 16 &
$F stills widget/shots/s-shut.jpg "$(q calm shut $OK evening)&fini=1046" 1 3 5 7 14 20 &
wait
