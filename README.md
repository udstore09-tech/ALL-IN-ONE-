# NEON REAPER — Stickman Slaughter

A neon-noir stickman slasher that runs entirely in the browser. One blade,
8 abilities, waves of monsters, and a colossal boss every fifth wave.
No build step, no dependencies, no external assets — pure canvas + WebAudio.

```
python3 -m http.server 8000 --bind 0.0.0.0     # or: npm start
# open http://localhost:8000
```

> Must be served over HTTP (ES modules won't load from `file://`).

## Controls

| Action | Keys | Notes |
| --- | --- | --- |
| Move | `A` / `D` or `←` / `→` | |
| Jump / Double jump | `W`, `Space`, `↑` | second jump flips |
| Blade combo | `J` or **left click** | 3-hit chain, chain into abilities |
| Shadow Dash | `Shift` or **right click** | i-frames, slices through enemies |
| Wave Slash | `K` | projectile; cuts enemy projectiles out of the air |
| Ground Slam | `I` (or `S` in mid-air) | leap + plunge shockwave |
| Void Whirlwind | `U` | spinning multi-hit, pulls enemies in |
| Void Grasp | `Q` | drags a whole cluster together, then detonates |
| Thousand Cuts | `E` | blink-flurry: 9 hits on the nearest target |
| **BLADE STORM** (ultimate) | `R` | needs a full storm meter: cinematic slow-mo flurry |
| Pause / Sound | `P` or `Esc` / `M` | |

On touch devices an on-screen stick, attack button and ability pad appear.

## Systems

- **Combat feel** — hitstop, trauma-based screen shake, slow-mo on wave clear
  and boss kills, input buffering so ability presses never get eaten mid-swing,
  dash-cancel out of attack recovery, juggle bounce on air hits.
- **Style meter** — ranks D → C → B → A → S → SS → SSS. Mixing ability types
  scores faster; taking a hit costs you.
- **Monsters**
  - *Ripper* — fast lunging crawler
  - *Crusher* — armoured brute, ground-slam telegraph, super armour
  - *Vile* — ranged acid spitter that leads your movement
  - *Shade* — flying wraith, dive-bombs, tails instead of legs
  - *Gore Titan* — boss: telegraphed smashes, wall-charge, minion summons,
    bullet barrage, and an enraged phase 2 below half health
- **Waves** — budget-based spawn director with burst groups, capped concurrent
  enemies, and a heal + energy top-up between waves.
- **Presentation** — parallax neon ruins, blood moon, drifting embers, wet-floor
  reflections, sword-trail ribbon, afterimage ghosts, crescent slash FX,
  damage numbers, screen-space vignette + scanlines, letterboxed cinematics.
- **Audio** — 100% synthesized: procedural SFX for every action and a
  lookahead-scheduled dark ambient score that intensifies with the wave count.

## Files

```
index.html          HUD, menus, ability bar, touch controls
css/style.css       self-hosted fonts, neon UI
js/main.js          boot + RAF loop
js/game.js          loop, waves, combat resolution, camera, HUD binding
js/player.js        the REAPER: state machine, combos, 8 abilities
js/enemies.js       Ripper / Crusher / Vile / Shade / Gore Titan
js/stickman.js      procedural skeleton, poses, neon renderer
js/background.js    parallax city, moon, fog, embers
js/fx.js            particles, slashes, rings, ghosts, decals, numbers
js/audio.js         synthesized SFX + adaptive music
js/input.js         keyboard / mouse / touch action mapping
js/util.js          math, easing, pooling, seeded RNG
assets/fonts/       Orbitron + Rajdhani (woff2)
tools/              headless test + render harness (dev only, not shipped)
```

## Dev harness

`tools/` holds a dependency-free DOM shim, a software canvas rasterizer and
the test scripts used to verify gameplay and art without a browser:

```
node tools/smoke.mjs      # boot, 15s simulated fight, boss, ult, death, restart
node tools/hittest.mjs    # per-ability damage verification
node tools/newabil.mjs    # void grasp / thousand cuts
node tools/wavetest.mjs   # wave-slash range + projectile slicing
node tools/shot.mjs       # renders PNG frames to tools/.render/
node tools/gallery.mjs    # character sheet; node tools/zoom.mjs for pose study
```

## Look

![combat](docs/screenshot-combat.png)
![blade storm](docs/screenshot-ultimate.png)
![gore titan](docs/screenshot-boss.png)

*(Frames captured from the real renderer via `tools/shot.mjs`.)*
