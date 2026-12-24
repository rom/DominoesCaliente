# Dominoes Caliente: design and architecture

Dominoes Caliente is a single static Go binary that serves a browser game.
Everything the player sees and hears (characters, venues, tiles, music and
sound effects) is generated in the browser at run time; there are no image or
audio asset files apart from a favicon.

```
 browser (phone, tablet, desktop, 4K TV, or a frame in the Arcade launcher)
 ┌──────────────────────────────────────────────────────────────────────┐
 │ index.html + css/main.css                                            │
 │ js/main.js ── boot, frame loop, keyboard / gamepad routing           │
 │   ├─ ui/screens.js   title, campaign map, free play, top 10,         │
 │   │                  settings, help, pause, results                  │
 │   ├─ game.js         one match: turns, human input, AI, powers, FX   │
 │   │    ├─ engine/rules.js     rules of all six variants (pure)       │
 │   │    ├─ engine/ai.js        six skill levels, Monte Carlo          │
 │   │    └─ engine/campaign.js  40 levels, bosses, XP / stamina / str. │
 │   ├─ render/board2d.js | board3d.js (three.js)  ← render/layout.js   │
 │   ├─ render/tileskins.js, surfaces.js   procedural textures          │
 │   ├─ art/characters.js, cinematics.js   SVG actors, film sequences   │
 │   ├─ art/scenes.js                      7 animated canvas venues     │
 │   ├─ audio/engine.js, music.js, sfx.js  Web Audio synthesis          │
 │   ├─ i18n.js + i18n/{en,sv}.json, settings.js, api.js, arcade.js     │
 └──────────────┬───────────────────────────────────────────────────────┘
                │ HTTP(S): GET /, /api/config, /api/scores; POST /api/scores
 ┌──────────────┴───────────────────────────────────────────────────────┐
 │ dominoes (Go)                                                        │
 │  cmd/dominoes        wiring, signals (TERM, HUP = reload TLS)        │
 │  internal/config     defaults < JSON file < DOMINOES_* env < flags   │
 │  internal/server     static files (go:embed), API, headers, gzip,    │
 │                      rate limit, client IP from trusted proxies, TLS │
 │  internal/scores     top 10 per difficulty + overall, atomic file    │
 │  internal/sandbox    no_new_privs, capabilities, Landlock, seccomp   │
 └──────────────────────────────────────────────────────────────────────┘
```

## Principles

- **The server is small and boring.** It serves files, keeps the top-10
  lists and checks scores for plausibility. All game logic runs in the
  browser, so the server has almost no attack surface and no per-player
  state. See [SECURITY.md](SECURITY.md).
- **No build step on the client.** Plain ES modules, loaded directly. The
  only third-party code is three.js (vendored, minified, MIT).
- **Deterministic core.** The rules engine is pure JavaScript without DOM
  access and with a seeded RNG, so the same code is used by the game, by
  the AI's simulations and by the Node unit tests.
- **Generated art.** Characters are layered SVG with a skeleton of groups
  that an animation loop drives; venues are layered Canvas 2D paintings
  cached per size; tiles are painted once per skin, value and size; music is
  scheduled note by note with the Web Audio API.
- **Works anywhere.** The root font size follows the viewport, so the same
  layout scales from a phone in portrait to a 4K television. Keyboard,
  mouse, touch and gamepad all drive the same logical actions.

## Rules engine (`web/js/engine/rules.js`)

A match is a plain object: players (hand, score, known voids, powers),
boneyard, board, turn, hand number and status. Moves are `{tile, end}`,
where `end` is `left/right/up/down` for line games or a train index for
Mexican Train.

| Variant | Set | Draw | Scoring |
|---------|-----|------|---------|
| `draw` | double-six | until playable | opponents' pips on domino |
| `block` | double-six | no | opponents' pips on domino |
| `all_fives` | double-six, spinner | until playable | open ends multiple of 5; domino: pips rounded to 5 |
| `fives_threes` | double-six | until playable | ends ÷5 + ends ÷3; domino: pips ÷5 |
| `cuban` | double-nine | no | opponents' pips, capicúa bonus 25 |
| `mexican_train` | double-twelve | one per turn | own pips count against you, lowest total wins |

The engine handles the opening (highest double on the first hand), blocked
hands (lightest hand wins), the spinner (four directions once both sides are
covered), Mexican Train's personal, public and open trains and doubles that
must be satisfied, extra turns (a boss power), tile swaps and point
multipliers (the player's strength, the Fuego power). Every function returns
a list of events (`play`, `score`, `draw`, `pass`, `trainOpen`, `again`,
`handOver`, `matchOver`) that the controller turns into animations.

`rules.test.mjs` plays hundreds of complete matches of every variant with
2-4 players and checks after every move that each tile exists exactly once.

## Computer players (`web/js/engine/ai.js`)

| Skill | Method |
|-------|--------|
| Super easy | a random legal tile |
| Easy | dump heavy tiles, lots of noise |
| Normal | heuristic: points scored, weight dumped, doubles, hand variety, playability, risk of giving away points |
| Hard | + tile counting: blocks numbers the next player is known to lack (from their passes and draws) and numbers that are nearly exhausted |
| Super hard | + one-ply look-ahead over sampled opponent hands |
| Insane | determinised Monte Carlo: deals the unseen tiles many times consistently with the known voids and plays every candidate to the end of the hand (time-boxed, ~150 ms) |

Bosses can get *perfect information* (they see your hand), extra turns
and tile swaps. Measured over simulated matches: Hard beats random play in
about 95 % of matches, Insane beats Hard in more than 90 %.

## Campaign (`web/js/engine/campaign.js`)

40 levels in seven venues (Havana garden, Florida garden, Latino café,
club, pub, small city, big city by night). Each level defines the variant
(a teaching order first, then a mix), the opponent (one roster character per
level), sometimes a second opponent, the target score and the AI skill. The
AI skill starts from the chosen difficulty and rises one notch every 13
levels and at bosses.

| Level | Boss | Power |
|-------|------|-------|
| 10 | El Tiburón | Shark Eyes: perfect information |
| 20 | La Reina de la Noche | Encore: an extra turn each hand |
| 30 | Don Humo | Smoke & Mirrors: perfect information, swaps his two worst tiles |
| 40 | El Gran Caliente (megaboss) | Inferno: all of it, plus 25 % more points |

Winning a level adds XP (rank), **stamina** (energy for powers in each
match: `2 + stamina / 2`, capped at 12) and **strength** (+1 % on every point
you score); bosses give more. The powers are Hint (1), Swap (2), Peek (3)
and Fuego (4, doubles your next points). Losing costs one of three lives.
The level score is `(match points + 50 × level + boss bonus) × difficulty
multiplier` (×0.5 … ×3). A run is stored in `localStorage` and submitted to
the top 10 when it ends.

## Rendering

`render/layout.js` turns a board into tile positions in world units (a tile
is 2 × 1). Line games snake: an arm runs until the edge of its region, turns
with a corner tile, steps one tile and runs back; the arms of a spinner use
the four quadrants so they never cross. The play area's width follows the
screen's aspect ratio, so a phone in portrait gets more, shorter rows.

Both renderers implement the same interface (`setBoard`, `setTargets`,
`hitTest`, `screenOf`, `setHands`, `setBoneyard`, `shake`, `frame`), so the
player can switch between 2D and 3D in the middle of a match (key **V**).

- **2D** draws a felt or wood mat with a lamp pool, tile images with soft
  shadows, flying tiles with an arc, a spin and a bounce, and pulsing ghost
  tiles at the legal spots.
- **3D** uses three.js: bevelled extruded tiles with clear-coat faces
  textured from the same tile images, a table sized to the line, a warm key
  light with shadows, a flickering lamp, an accent rim light, standing
  opponent hands and a boneyard stack. The camera frames the line, sways
  slightly and can be dragged; double-click resets it.

Behind the board, `art/scenes.js` paints the venue (parallax layers cached
per size, with animated elements such as water, fans, lights, traffic and
crowds, optionally pulsing with the music's beat), and the opponents sit
between the venue and the table.

## Characters and film sequences

`art/characters.js` exports the roster (3 player avatars, 36 regular
opponents, 3 bosses and the megaboss) with names, titles, biographies and
quotes in both languages. Each character is an SVG actor with a skeleton of
groups (torso, neck, head, arms, hands, eyes, lids, brows, mouth shapes)
driven by one shared animation ticker: breathing, blinking, eye saccades,
moods that blend, visemes for speech, and gestures (enter, think, place,
slam, draw, pass, taunt, win, lose, celebrate). Bosses add effects such as
shimmering sequins, smoke or flames and shake the screen on a slam.

`art/cinematics.js` plays the film sequences (intro, level intro, boss
intro, boss defeat, megaboss intro, finale with fireworks and credits,
game over) with letterboxing, camera moves, cuts, depth of field, subtitles
and particles. Every sequence can be skipped and can be switched off in
the settings.

## Audio

`audio/engine.js` owns one `AudioContext` with music and effects buses, a
generated-impulse reverb and a master compressor; it is created lazily and
unlocked on the first gesture. `audio/music.js` composes a different track
for each of the 40 levels from the level and the venue (son montuno, danzón,
bolero, cha-cha-chá, salsa, mambo, rumba, cumbia, merengue, Latin jazz,
Latin house …) plus menu, boss, megaboss, victory, defeat, demo and credits
themes, scheduled with a look-ahead clock and crossfaded. Intensity rises as
a match gets close. `audio/sfx.js` synthesises every sound effect.

## Internationalisation

UI strings live in `web/i18n/en.json` and `web/i18n/sv.json` (flat keys,
`{name}` placeholders, English fallback). Generated content (character
names and quotes, scene names, music titles) carries `{en, sv}` objects.
The language comes from the player's choice, then the browser's
languages, then the server's `default-language`, then English.

## Settings

Stored in `localStorage` (`dc.settings.v1`): language, 2D/3D, tile skin (8),
table surface (6), theme (6) and accent colour, text size, graphics quality,
game speed, move highlighting, auto-play, film sequences, reduced motion,
music and effect volumes, mute and the key bindings (two keys per action).
The server's command line or config file supplies the defaults.

## Server

See [INSTALL.md](INSTALL.md) for every option and [SECURITY.md](SECURITY.md)
for the hardening. Scores are kept in `<data-dir>/scores.json` (top 10 per
difficulty and overall), written atomically. A score is accepted only if it
is plausible for the level reached and the time played, from the same
origin, within the rate limit.

## Arcade launcher

The game fits [rom/arcadelauncher](https://github.com/rom/arcadelauncher)
as is: it takes `-listen`, `-port`, `-data-dir` and `-trusted-proxies`,
answers `/healthz`, serves its client from `/`, exposes
`/api/scores?difficulty=all` in the launcher's format and POSTs scores to
`/api/scores`, which the launcher's bridge detects as the end of a round.
Inside the launcher's frame the game shows **Exit to arcade** in its menus
(posting the bridge's `exit` message), and holding Esc also returns to the
launcher. `deploy/arcade/arcade-entry.json` is the catalog entry.

## Tests

- `go test ./...`: configuration, score validation and storage, HTTP
  handlers and headers, sandbox filter construction.
- `node --test web/js/engine/*.test.mjs`: complete matches of every variant and player
  count, scoring rules, openings, AI strength ordering.
- `scripts/screenshots.mjs`: drives the real game in headless Chromium and
  writes the README screenshots.
