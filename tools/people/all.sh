cd .; B=python3; mkdir -p log
cat <<L | xargs -P 3 -L 1 sh -c 'timeout 300 '$B' build.py "$@" > log/$1.txt 2>&1 && python3 fixao.py $1 >> log/$1.txt 2>&1 || echo FAIL $1' _
mLongUp m up down .52 stand
mShortUp m up down .80 stand
mLongHold m hold hold .52 stand
mLongDown m down down .52 stand
mShortDown m down down .80 stand
mLongFid m hold up .52 stand
mSitLap m lap lap .86 sit
mSitHold m hold hold .86 sit
mSitFid m hold up .86 sit
mSitUp m up lap .86 sit
fUp f up down .93 stand
fDown f down down .93 stand
fHold f hold hold .93 stand
fSitLap f lap lap .90 sit
fSitHold f hold hold .90 sit
L
echo done
