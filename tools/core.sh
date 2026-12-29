#!/usr/bin/env bash
# Builds the game in a private copy so half-written model files of others cannot stop it: tools/core.sh [files to leave out as stubs]
set -e
cd "$(dirname "$0")/.."; ROOT="$PWD"; . tools/env.sh
L="$ROOT/.lanes/core"; mkdir -p "$L/game/src" "$L/web"; cp workspace.blood "$L/"; cp -r pkg "$L/"; cp game/package.blood "$L/game/"
cp game/src/*.blood "$L/game/src/"
for N in $STUB; do [ "$N" = sound ] && { printf 'namespace game\npub fn sound_build(id: u32) -> Vec<f32> { [] }\n' > "$L/game/src/sound.blood"; continue; }
  printf 'namespace game\npub fn %s_model(kind: u32, lod: u32) -> Model { let m = Model {}; m.add(tube(vec(0.0, 0.0, 0.0), vec(0.0, 1.0, 0.0), 0.3, 0.2, 6), paint(0x66aa55, PLAIN)); m }\n' $N > "$L/game/src/models_$N.blood"; done
cd "$L"; "$BLOOD" --all-errors build game.main -o "$ROOT/web/game.wasm" --target wasm32-unknown-unknown --emit cdylib </dev/null 2>&1 | head -${LINES_MAX:-70}
exit ${PIPESTATUS[0]}
