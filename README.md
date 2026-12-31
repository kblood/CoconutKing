# The Coconut King

A cartoon treasure hunt in 3D for the browser. You wash ashore on a jungle island, throw coconuts back at the monkeys that throw them at you,
feed the hungry ones so they show you where treasure is buried, and bring three idols from three temples to the stone gate of the Coconut King.

The game is written in [Blood](https://blood-lang.org) and compiled to WebAssembly. **There are no picture, model, sound or music files**:
the island, every plant, ruin and creature, all sound effects and all music are computed when the page opens. The whole game is about 0.8 MB,
and 0.27 MB on the wire.

## Play

In the browser: https://www.dionysus.dk/bevy/coconutking/

From a copy of this repository:

    node tools/serve.mjs            # then open http://localhost:8123/

| | Keyboard and mouse | Gamepad |
|---|---|---|
| Move | W A S D | left stick |
| Look | mouse | right stick |
| Jump, let go of a liana | Space | A |
| Throw a coconut | left mouse button, F | X, right trigger |
| Use, dig, take, talk, grab | E, right mouse button | B |
| Map | M | Y |
| Pause | Esc | Start |

On a touch screen there is a stick and three buttons; drag anywhere else to look around.

## How it is made

- `game/src/`: the game in Blood. `terrain.blood` shapes the island, `place.blood` plants it, `models_*.blood` build the 83 models in three levels
  of detail, `hero`, `apes`, `nuts` and `temples` are the play, `rig.blood` moves the characters, `draw.blood` decides what is seen and sorts it
  into batches, `sound.blood` computes sounds and music. All state is one flat struct in memory that the page owns.
- `pkg/bloodshot`, `pkg/motion`: Blood's own 3D kit and spring animation, see `PROVENANCE.md`.
- `web/`: a small WebGL2 renderer without libraries (`gl.js`, `shaders.js`), interface, input and sound. `core.js` is the only file that knows the
  WebAssembly memory. Models are built by workers behind the loading screen.
- `tools/`: `build.sh` compiles, `play.mjs` lets a robot play the game from start to end without a browser, `follow.mjs`
  runs after every monkey to every treasure, `swing.mjs`
  checks that the lianas are forgiving, `shoot.mjs` takes pictures of the real page, `ui.mjs` clicks and types its way through it, `ci.mjs` runs
  those two on GitHub, `look.mjs` draws single models without a graphics card.

Four quality levels (high, medium, low, minimal) can be switched while playing. Without a choice the game picks one and lowers the resolution, then
the level, when the frame rate drops. Nothing is drawn while the game is paused or the tab is hidden.
