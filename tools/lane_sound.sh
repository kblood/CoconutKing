#!/usr/bin/env bash
# Builds game/src/sound.blood alone and describes the sounds: tools/lane_sound.sh 0,1,2
set -e
cd "$(dirname "$0")/.."; ROOT="$PWD"; . tools/env.sh
L="$ROOT/.lanes/sound"; mkdir -p "$L/game/src" "$L/web"
cp workspace.blood "$L/"; cp -r pkg "$L/"; cp game/package.blood "$L/game/"; cp game/src/kit.blood game/src/sound.blood "$L/game/src/"
cat > "$L/game/src/main.blood" <<'M'
namespace game
@export("ck_sound") pub fn sound_out(id: u32, mut out: [f32], mut info: [u32]) {
    let s = sound_build(id)
    info[0] = s.len().to_u32()
    if s.len() <= out.len { for i in 0..s.len() { out[i] = s[i] } }
}
pub fn main() {}
M
cd "$L"; "$BLOOD" --all-errors build game.main -o web/game.wasm --target wasm32-unknown-unknown --emit cdylib </dev/null 2>&1 | head -60
[ "${PIPESTATUS[0]}" = 0 ] || { echo "BUILD FAILED"; exit 1; }
cd "$ROOT"; node tools/hear.mjs "$1" --wasm="$L/web/game.wasm"
