# Dominoes Caliente

**Hot tiles. Cool nerves.** A Latin-flavoured dominoes game for the browser:
six variants, a forty-level campaign through Havana, Florida and the city
at night, bosses every ten levels and El Gran Caliente waiting at level 40.
It has 2D and 3D boards, animated characters and film sequences, a different
song for every level, English and Swedish, and it plays on phones, tablets,
desktops and 4K TVs.

The server is a single hardened Go binary. Everything you see and hear
(characters, venues, tiles, music, sound effects) is generated in the
browser, so there are no image or audio assets.

<p align="center"><img src="docs/images/title.jpg" alt="Title screen in the Havana garden" width="900"></p>

| 3D board | 2D board |
|---|---|
| ![Level 1 in 3D: Pepito Ruiz behind the table in the Havana garden](docs/images/game-3d.jpg) | ![The same match switched to the 2D board](docs/images/game-2d.jpg) |
| ![Mexican Train against two opponents in the salsa club](docs/images/mexican-train-club.jpg) | ![All Fives with neon tiles on the rooftop over the city at night](docs/images/all-fives-city-night.jpg) |

| Boss intro | Megaboss |
|---|---|
| ![El Tiburón's boss intro](docs/images/boss-intro.jpg) | ![El Gran Caliente's entrance](docs/images/megaboss-intro.jpg) |

<p align="center"><img src="docs/images/characters.jpg" alt="The whole cast: 3 player characters and 40 opponents" width="900"></p>

| Campaign map | Venues |
|---|---|
| ![The road to El Gran Caliente: 40 levels in seven venues](docs/images/campaign-map-boss.jpg) | ![The seven venues](docs/images/venues.jpg) |

| Top 10 (Swedish) | Help (Swedish) | Settings (Swedish) |
|---|---|---|
| ![Topp 10](docs/images/top10-sv.jpg) | ![Hjälp och regler](docs/images/help-sv.jpg) | ![Inställningar](docs/images/settings-sv.jpg) |

| Phone | Phone game | Demo on a 4K screen |
|---|---|---|
| <img src="docs/images/phone-title.jpg" alt="Title on a phone" width="220"> | <img src="docs/images/phone-game.jpg" alt="A match on a phone" width="220"> | ![Demo mode at 3840×2160](docs/images/demo-4k.jpg) |

## Features

- **Six variants**: Draw, Block, All Fives (Muggins, with the spinner),
  Fives & Threes, Cuban double-nine (with capicúa) and Mexican Train
  (double-twelve), for 2-4 players.
- **Campaign**: 40 levels in 7 venues (Havana garden, Florida garden, Latino
  café, club, pub, small city, big city by night) with 40 different
  opponents. Bosses at 10, 20 and 30 and the megaboss at 40, each with a
  power. Every won level raises your **XP**, **stamina** (energy for the
  Hint, Peek, Swap and Fuego powers) and **strength** (bonus on every point).
  Three lives.
- **Six difficulties**: Super easy, Easy, Normal, Hard, Super hard and
  Insane. The opponents range from random play to tile counting and Monte
  Carlo search, and your score is multiplied by 0.5 to 3.
- **Characters**: 43 detailed SVG characters with breathing, blinking, eye
  movement, moods, speech with lip movement and gestures (thinking, placing,
  slamming, taunting, celebrating). Bosses have auras, smoke, sequins and
  flames.
- **Film sequences**: an intro, level intros, boss intros and defeats, the
  megaboss entrance, a finale with fireworks and credits, and game over.
  All can be skipped.
- **2D and 3D**: switch at any time with **V**. The 3D board (three.js) has
  bevelled glossy tiles, shadows and a camera you can drag.
- **Looks**: 8 tile styles, 6 table surfaces, 6 colour themes, a custom
  accent colour, text size, graphics quality and reduced motion.
- **Music and sound**: a generated Latin track for every level (son, salsa,
  mambo, bolero, cha-cha-chá, cumbia, merengue, rumba, bossa, Latin jazz …),
  boss and megaboss themes, and 23 synthesised sound effects.
- **Top 10** per difficulty and overall, kept by the server.
- **Demo mode**: starts from the menu or after a minute of inactivity.
- **Online help** with the rules of every variant, in **English and
  Swedish**, switched with the flags in the top right corner.
- **Controls**: mouse, touch, keyboard (every key can be remapped) and
  gamepad.
- **Responsive**: from phones in portrait to 4K TVs.
- **Hardened server**: Landlock, seccomp-bpf, capability dropping,
  no_new_privs, strict security headers, and systemd, SELinux and AppArmor
  profiles. See [docs/SECURITY.md](docs/SECURITY.md).
- **Arcade launcher**: plugs into
  [rom/arcadelauncher](https://github.com/rom/arcadelauncher). The launcher
  starts it and shows its hall of fame, and the game has an
  *Exit to arcade* entry in its menus.

## Quick start

Requirements: Go 1.24+, make. Node 18+ is only needed for the JS tests and
the screenshots.

```bash
make build
```

```bash
bin/dominoes -port 8080
```

Open <http://localhost:8080/>. Scores are stored in `./data`.

Every option can be set on the command line, in a JSON config file
(`-config configs/dominoes.json`) or with `DOMINOES_*` environment
variables. For example, to change the port:

```bash
bin/dominoes -port 9000
```

```bash
DOMINOES_PORT=9000 bin/dominoes
```

HTTPS with a self-signed certificate:

```bash
scripts/gen-selfsigned-cert.sh -o tls
```

```bash
bin/dominoes -port 8443 -tls-cert tls/cert.pem -tls-key tls/key.pem
```

For Let's Encrypt use `scripts/letsencrypt.sh`. To install as a hardened
systemd service use `sudo scripts/install.sh` (or `make install`).

## Documentation

- [docs/INSTALL.md](docs/INSTALL.md): building, every configuration option,
  changing the port, systemd, HTTPS (self-signed and Let's Encrypt), reverse
  proxy, SELinux/AppArmor, the Arcade launcher and the HTTP API.
- [docs/USAGE.md](docs/USAGE.md): playing, controls, powers, campaign and
  settings.
- [docs/DESIGN.md](docs/DESIGN.md): architecture, rules engine, AI,
  campaign, rendering, characters, audio and i18n.
- [docs/SECURITY.md](docs/SECURITY.md): threat model and hardening layers.

## Arcade launcher

Add [`deploy/arcade/arcade-entry.json`](deploy/arcade/arcade-entry.json) to
the launcher's `configs/arcade.json` and run its
`scripts/build-games.sh dominoes-caliente`. The launcher starts the game with
`-listen`, `-port`, `-data-dir` and `-trusted-proxies` and reads
`/api/scores?difficulty=all` for its hall of fame. Inside the launcher, the
menus offer *Exit to arcade*, and holding Esc also returns to the launcher.
See [docs/INSTALL.md](docs/INSTALL.md#arcade-launcher-integration).

## Layout

| Path | Contents |
|------|----------|
| `cmd/dominoes` | the server binary |
| `internal/config` | flags, config file and environment |
| `internal/server` | HTTP server, API, security headers, TLS |
| `internal/scores` | top-10 storage and validation |
| `internal/sandbox` | Landlock, seccomp, capabilities |
| `web/` | the browser client (embedded with `go:embed`) |
| `web/js/engine` | rules, AI and campaign (pure JS, tested with Node) |
| `web/js/render` | 2D and 3D boards, tile skins, table surfaces |
| `web/js/art` | characters, film sequences, venues |
| `web/js/audio` | music and sound synthesis |
| `web/i18n` | English and Swedish |
| `web/dev` | developer preview pages (not embedded) |
| `deploy/` | systemd, SELinux, AppArmor, nginx, arcade catalog entry |
| `scripts/` | certificates, install, screenshots |

## Tests

```bash
make test
```

This runs the Go tests with the race detector and the rules/AI tests with
Node. `make screenshots` regenerates the images above.

## Licence

GPL-3.0, see [LICENSE](LICENSE). three.js (MIT) is vendored in
`web/vendor/` with its licence.
