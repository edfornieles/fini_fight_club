F="node widget/scripts/film.mjs"; mkdir -p shots
film(){ SIZE=540x960 $F film shots/$1.mp4 "$2" $3 $4; }
wide(){ SIZE=1280x720 $F stills shots/$1.jpg "$2" $3; }
case $1 in
 sea) film sea "where=seaside&sky=clear&phase=day&fini=1207" 2 8 & wide wide-sea "where=seaside&sky=clear&phase=golden&fini=1095" 3.5 & wait;;
 alps) film alps "where=mountains&sky=snow&phase=morning&fini=1068" 4 10 & wide wide-alps "where=mountains&sky=clear&phase=morning&fini=1179" 3.5 & wait;;
 town) film town "where=old-town&sky=rain&phase=evening&fini=1024" 2 8 & wide wide-town "where=old-town&sky=clear&phase=dusk&fini=1046" 3.5 & wait;;
 city) film city "where=big-city&sky=clear&phase=night&fini=1214" 2 8 & wide wide-city "where=big-city&sky=clear&phase=evening&fini=1034" 3.5 & wait;;
 fight1) node .github/tmp/battle.mjs old-town dusk 1280 760 1077 1068 1052; node .github/tmp/battle.mjs seaside day 390 844 1207 1095 1034;;
 fight2) node .github/tmp/battle.mjs mountains golden 1280 760 1095 1207 1024; node .github/tmp/battle.mjs big-city night 1280 760 1214 1034 1046;;
 day) mkdir -p d; i=0; for ph in first morning day golden dusk evening night; do i=$((i+1)); (SIZE=450x800 $F stills d/$i.jpg "where=seaside&sky=clear&phase=$ph&fini=1207" 3.5) & [ $((i%3)) = 0 ] && wait; done; wait; ffmpeg -loglevel error -y -i d/1.jpg -i d/2.jpg -i d/3.jpg -i d/4.jpg -i d/5.jpg -i d/6.jpg -i d/7.jpg -filter_complex hstack=7 -q:v 3 shots/day.jpg;;
esac
# again
