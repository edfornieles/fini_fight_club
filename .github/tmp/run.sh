F="node widget/scripts/film.mjs"; mkdir -p shots
film(){ SIZE=540x960 $F film shots/$1.mp4 "$2" $3 $4; }
go(){ film $1 "where=$1&sky=$2&phase=$3&fini=$4" 2 7 & node .github/tmp/battle.mjs $1 $5 $6 $7 $8 $9 ${10} & wait; }
case $1 in
 london) go london rain evening 1207 dusk 1280 760 1077 1068 1052;;
 new-york) go new-york snow dusk 1068 golden 1280 760 1095 1207 1024;;
 shanghai) go shanghai clear night 1214 evening 1280 760 1214 1034 1046;;
 berlin) go berlin clear day 1024 day 1280 760 1046 1179 1068;;
 los-angeles) go los-angeles clear golden 1095 dusk 390 844 1207 1095 1034;;
 paris) go paris clear dusk 1046 morning 1280 760 1034 1095 1207;;
esac
