F="node widget/scripts/film.mjs"; mkdir -p shots; export SIZE=720x1280
case $1 in
 day) $F film shots/s-day.mp4 "where=london&sky=clear&phase=day&fini=1214" 1 7;;
 golden) $F film shots/s-golden.mp4 "where=london&sky=clear&phase=golden&fini=1068" 1 7;;
 rain) $F film shots/s-rain.mp4 "where=london&sky=rain&phase=dusk&fini=1207" 2 8;;
 night) $F film shots/s-night.mp4 "where=london&sky=clear&phase=evening&fini=1024" 1 7;;
 snow) $F film shots/s-snow.mp4 "where=london&sky=snow&phase=day&fini=1095" 6 12;;
 cup) node .github/tmp/cup.mjs 1280 760 1207 1068 1095;;
 cup-phone) node .github/tmp/cup.mjs 390 844 1077 1024 1214;;
esac
