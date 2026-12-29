# Where things come from

Everything in `game/`, `web/` and `tools/` was made for this game. There are no third-party pictures, models, sounds, fonts or JavaScript libraries.

| Part | From | Licence |
|---|---|---|
| `pkg/bloodshot` | the `bloodshot` package that comes with Blood 0.0.25 (blood-lang.org) | MIT, `pkg/bloodshot/LICENSE` |
| `pkg/motion` | the `motion` package that comes with Blood 0.0.25 | MIT, `pkg/motion/LICENSE` |

One change was made: `motion.Value` is marked `@repr(C)` so that it can be part of the state the page owns.
