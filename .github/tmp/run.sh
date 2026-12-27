F="node widget/scripts/film.mjs"; mkdir -p shots; export SIZE=720x1280
case $1 in
 golden) $F film shots/london-golden.mp4 "where=london&sky=clear&phase=golden&fini=1068" 1 10;;
 rain) $F film shots/london-rain.mp4 "where=london&sky=rain&phase=dusk&fini=1207" 2 10;;
 night) $F film shots/london-night.mp4 "where=london&sky=clear&phase=evening&fini=1024" 1 9;;
 snow) $F film shots/london-snow.mp4 "where=london&sky=snow&phase=day&fini=1095" 6 14;;
 wide) SIZE=1280x720 $F film shots/london-wide.mp4 "where=london&sky=clear&phase=day&fini=1214" 1 8;;
 cup) node .github/tmp/cup.mjs 1280 760 1207 1068 1095;;
 cup-phone) node .github/tmp/cup.mjs 390 844 1077 1024 1214;;
esac
# again
