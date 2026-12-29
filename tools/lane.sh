#!/usr/bin/env bash
# Builds one model file on its own, so a half-written file elsewhere cannot stop you, and draws the models you name.
# tools/lane.sh <name> <kinds> [look.mjs options]     e.g.  tools/lane.sh trees 1,2 --lod=0
# <name> is trees, plants, ruins, items or people. The picture goes to shots/<name>.png.
set -e
cd "$(dirname "$0")/.."; ROOT="$PWD"; N="$1"; K="$2"; shift 2
. tools/env.sh
L="$ROOT/.lanes/$N"; mkdir -p "$L/game/src" "$L/web"
cp workspace.blood "$L/"; cp -r pkg "$L/"; cp game/package.blood "$L/game/"
cp game/src/kit.blood game/src/kinds.blood "game/src/models_$N.blood" "$L/game/src/"; [ "$N" != people ] || cp game/src/rig.blood "$L/game/src/"
sed -e "s/build_model(kind, lod)/${N}_model(kind, lod)/" tools/lane_main.blood > "$L/game/src/main.blood"
cd "$L"
"$BLOOD" --all-errors build game.main -o "web/game.wasm" --target wasm32-unknown-unknown --emit cdylib </dev/null 2>&1 | head -60
[ "${PIPESTATUS[0]}" = 0 ] || { echo "BUILD FAILED"; exit 1; }
cd "$ROOT"; node tools/look.mjs "$K" --wasm="$L/web/game.wasm" --out="shots/$N.png" "$@"
