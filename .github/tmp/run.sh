F="node widget/scripts/film.mjs"; mkdir -p shots; export SIZE=720x1280
l=berlin
case $1 in
 *-day) $F film shots/$1.mp4 "where=$l&sky=clear&phase=day&fini=1207" 1 7;;
 *-golden) $F film shots/$1.mp4 "where=$l&sky=clear&phase=golden&fini=1024" 1 7;;
 *-night) $F film shots/$1.mp4 "where=$l&sky=clear&phase=evening&fini=1077" 1 7;;
 *-rain) $F film shots/$1.mp4 "where=$l&sky=rain&phase=dusk&fini=1068" 2 8;;
 *-snow) $F film shots/$1.mp4 "where=$l&sky=snow&phase=day&fini=1095" 6 12;;
 *-cup) node .github/tmp/cup.mjs 1280 760 1207 1068 1095; for f in shots/cup-*; do mv $f shots/be-${f#shots/}; done;;
esac
