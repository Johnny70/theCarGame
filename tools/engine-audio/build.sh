#!/bin/sh
# Renderar motorljuden till public/audio/engine/. Se README.md.
set -eu
HERE="$(cd "$(dirname "$0")" && pwd)"
WORK="$HERE/.work"
COMMIT=85f7c3b # engine-sim-versionen som ljuden är gjorda med
mkdir -p "$WORK/shim"

[ -d "$WORK/src" ] || git clone --recurse-submodules https://github.com/ange-yaghi/engine-sim "$WORK/src"
git -C "$WORK/src" checkout -q "$COMMIT"
git -C "$WORK/src" submodule update --init --recursive -q

sh "$HERE/make-tree.sh" "$WORK/src" "$WORK/tree"
# FlexLexer.h måste höra till den flex som genererar tolken.
cp "${FLEX_INCLUDE:-/usr/include}/FlexLexer.h" "$WORK/shim/"
cmake -S "$HERE" -B "$WORK/build" -DES_TREE="$WORK/tree" -DES_SHIM="$WORK/shim" -Wno-dev ${CMAKE_ARGS:-} >/dev/null
cmake --build "$WORK/build" -j "$(nproc)" >"$WORK/build.log" 2>&1 || { tail -20 "$WORK/build.log"; exit 1; }

export ES_GAIN=0.0006 # fast förstärkning, så att skillnaden med och utan gas bevaras
for engine in v10 v8; do
    out="$WORK/out/$engine"
    mkdir -p "$out"
    cp "$HERE/$engine.mr" "$WORK/src/assets/headless_$engine.mr"
    # F136-motorn (V8) stannar på tomgång utan lite gas.
    idle_throttle=0
    [ "$engine" = v8 ] && idle_throttle=0.02
    (cd "$WORK/src" && ES_IDLE_THROTTLE=$idle_throttle "$WORK/build/es-render" "assets/headless_$engine.mr" "$out/idle.wav" idle 10 4 >"$out/idle.log" 2>&1)
    for rpm in 1500 2500 3500 4500 5500 6500 7500 8500; do
        (cd "$WORK/src" && "$WORK/build/es-render" "assets/headless_$engine.mr" "$out/on-$rpm.wav" hold "$rpm" 1 3 3 >/dev/null 2>&1)
        (cd "$WORK/src" && "$WORK/build/es-render" "assets/headless_$engine.mr" "$out/off-$rpm.wav" hold "$rpm" 0 3 3 >/dev/null 2>&1)
    done
done
python3 -I "$HERE/loops.py" "$WORK/out" "$HERE/../../public/audio/engine"
