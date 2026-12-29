[![Competition](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![Rank](https://make.fun/badge/best-curling-game-20261228-2125/Xcryptoid/best-curling-game-20261228-2125/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![Reward](https://make.fun/badge/best-curling-game-20261228-2125/Xcryptoid/best-curling-game-20261228-2125/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

# Lanternlight Curling Club

A complete, original curling game for the desktop browser, played under paper
lanterns on a mountain rink at night. You skip the amber **Amber Lanterns**
against **Mira**, skip of the teal **Teal Pines**, over a four-end match with
six stones per side per end. Everything is drawn with canvas code and every
sound is synthesised with WebAudio — the game runs fully offline from its own
static files, with no network requests, no libraries and no image or audio
assets.

Run it locally with `node serve.ts`, then open `http://localhost:8080`
(or just open `game/index.html` in a browser).

## How to play

- **Mouse** — aim. The dotted amber line is your broom: it previews the
  stone's curling path on empty ice (collisions are not previewed, so reading
  the house is still on you).
- **Hold mouse / SPACE, release** — charge weight and deliver. The weight
  meter is zoned GUARD / DRAW / TAKEOUT; the marker ping-pongs while held, so
  release timing is the skill.
- **Q / E** (or A / D) — choose in-turn (curls left) or out-turn (curls
  right). Curl grows as the stone slows, like real ice, so hold the broom off
  the line and let it bend in.
- **Hold mouse / SPACE while your stone slides** — sweep. Both sweepers jump
  in with a visible brush trail; sweeping cuts friction roughly in half and
  straightens the curl, but the sweep-heat meter drains, so it is not free
  power forever.
- **← / →** fine aim, **P** pause, **R** restart the match.

## Rules as implemented

- Four ends, six stones per team per end, teams alternate; the team with the
  **hammer** throws last. You hold the hammer in end 1.
- The end, hammer and score are on screen at all times, with a per-end
  scoreboard and stones-remaining tracker.
- End scoring is classic: the team with the stone closest to the button
  scores one point for every stone of theirs closer than the opponent's best.
  Counting stones glow gold on the scoring overlay. A blank end scores
  nothing and the hammer stays; otherwise the hammer passes to the team that
  did not score.
- A delivered stone that stops short of the far **hog line** without touching
  another stone is removed ("hogged"). Stones crossing the back line or side
  lines are out of play. Guards in front of the house are fully live — draw
  around them, freeze onto them, or take them out.
- Stone physics: friction, speed-dependent curl, equal-mass elastic
  collisions with a little energy loss, and sweeping that extends travel and
  straightens line.
- Mira reads the house and calls her shot out loud — draw, takeout, guard or
  freeze — then throws with human error scaled by the difficulty you pick on
  the title screen (Club Night / League / Championship). She sweeps her own
  stones when they look light. A gold SHOT flag marks the stone currently
  counting.

## Source layout

- `main.ts` — Node 22 entry point (standard library only): copies `game/` and
  `screenshots/` to `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes
  `dossier.json` via the vendored make.fun library.
- `serve.ts` — tiny static server for local play on port 8080.
- `vendor/makefun-game.ts` — vendored make.fun dossier library, unmodified.
- `game/index.html` — page shell; loads the ES modules below.
- `game/src/config.js` — sheet geometry, physics tuning, teams, difficulties,
  seeded RNG.
- `game/src/state.js` — match state: ends, hammer, turn order, end scoring.
- `game/src/physics.js` — delivery, friction/curl/sweep integration,
  collisions, hog-line and boundary rules, aim preview.
- `game/src/ai.js` — Mira's shot selection, called intent, error model and
  sweeping judgement.
- `game/src/render.js` — all canvas drawing: rink, ice, house, stones,
  sweepers, brush trail, HUD, title/scoring/final overlays.
- `game/src/audio.js` — synthesised WebAudio: ice rumble, granite clacks,
  brush swish, scoring chimes.
- `game/src/shots.js` — deterministic `?shot=cover|title|aim|score` scenes
  used for the screenshots in `screenshots/` (listed in `shots.json`).
- `game/src/main.js` — input, game loop, turn flow, sound wiring.

## Screenshots

`screenshots/1-cover.jpg` (mid-end, sweepers working), `2-title.jpg`,
`3-aim.jpg` (aiming a draw), `4-score.jpg` (end scored, counting stones
ringed in gold) — all real 1280×800 renders of the game code above.
