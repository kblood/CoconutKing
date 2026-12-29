#!/usr/bin/env bash
# Builds web/game.wasm (about 6 to 25 seconds). OUT=<file> writes somewhere else.
cd "$(dirname "$0")/.." && . tools/env.sh
OUT="${OUT:-web/game.wasm}"
"$BLOOD" build game.main -o "$OUT" --target wasm32-unknown-unknown --emit cdylib </dev/null 2>&1 | head -${LINES_MAX:-60}
exit "${PIPESTATUS[0]}"
