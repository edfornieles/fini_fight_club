F="node widget/scripts/film.mjs"; mkdir -p shots; export SIZE=720x1280
c=${1%%-*}; l=new-york; [ $c = sh ] && l=shanghai
case $1 in
 *-day) $F film shots/$1.mp4 "where=$l&sky=clear&phase=day&fini=$([ $c = sh ] && echo 1077 || echo 1024)" 1 7;;
 *-golden) $F film shots/$1.mp4 "where=$l&sky=clear&phase=golden&fini=$([ $c = sh ] && echo 1207 || echo 1095)" 1 7;;
 *-night) $F film shots/$1.mp4 "where=$l&sky=clear&phase=evening&fini=$([ $c = sh ] && echo 1068 || echo 1214)" 1 7;;
 *-snow) $F film shots/$1.mp4 "where=$l&sky=snow&phase=day&fini=1068" 6 12;;
 *-rain) $F film shots/$1.mp4 "where=$l&sky=rain&phase=dusk&fini=1214" 2 8;;
 *-cup) node .github/tmp/cup.mjs 1280 760 1207 1068 1095; for f in shots/cup-*; do mv $f shots/$c-${f#shots/}; done;;
esac
