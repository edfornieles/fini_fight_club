F="node widget/scripts/film.mjs"; mkdir -p shots; export SIZE=720x1280
c=${1%%-*}; l=los-angeles; [ $c = pa ] && l=paris
case $1 in
 *-day) $F film shots/$1.mp4 "where=$l&sky=clear&phase=day&fini=$([ $c = pa ] && echo 1077 || echo 1024)" 1 7;;
 *-golden) $F film shots/$1.mp4 "where=$l&sky=clear&phase=golden&fini=$([ $c = pa ] && echo 1207 || echo 1095)" 1 7;;
 *-night) $F film shots/$1.mp4 "where=$l&sky=clear&phase=evening&fini=1214" 1 7;;
 *-rain) $F film shots/$1.mp4 "where=$l&sky=rain&phase=dusk&fini=1068" 2 8;;
 *-cup) node .github/tmp/cup.mjs 1280 760 1207 1068 1095; for f in shots/cup-*; do mv $f shots/$c-${f#shots/}; done;;
esac
# Mon Dec 28 20:19:39 UTC 2026
