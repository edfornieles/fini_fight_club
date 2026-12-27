F="node widget/scripts/film.mjs"; mkdir -p shots
case $1 in
 cup) node .github/tmp/cup.mjs 1280 760 1207 1068 1095;;
 cup-phone) node .github/tmp/cup.mjs 390 844 1077 1024 1214;;
 phone) npm run widget:laptop | tail -1; node .github/tmp/phone.mjs;;
 kinds) for a in "new-york frost morning 1068" "los-angeles hot day 1095" "berlin wind day 1024" "seaside storm evening 1207" "mountains frost morning 1179" "shanghai fog evening 1214"; do set -- $a; SIZE=540x960 $F stills shots/kind-$1-$2.jpg "where=$1&sky=$2&phase=$3&fini=$4" 4 7; done;;
esac
