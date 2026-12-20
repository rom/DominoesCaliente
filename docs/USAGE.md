# Playing Dominoes Caliente

Start the server (see [INSTALL.md](INSTALL.md)) and open it in a browser,
for example <http://localhost:8080/>. Phones, tablets, desktops and TVs are
all supported; use **Settings → Look → Full screen** or press **F** for full
screen. On a phone you can also "Add to home screen".

## Main menu

| Entry | What it does |
|-------|--------------|
| Continue campaign | resume the campaign where you left it (saved in the browser) |
| New campaign | choose a player, your name and a difficulty, then start at level 1 |
| Free play | one match with any variant, 1-3 opponents, any difficulty and venue |
| Top 10 | best campaign scores, overall and per difficulty |
| Settings | language, look, sound, keys |
| Help & rules | the rules of every variant, the campaign and the controls |
| Demo | watch the computer play; it also starts by itself after a minute on the title screen |
| Exit to arcade | only shown inside the Arcade launcher |

The flags in the top right corner of the title screen switch between
English (Union Jack) and Swedish (Swedish flag). The choice is saved for your
next visit.

## Playing a turn

1. Pick a tile in your hand: tap or click it, or use **← →**. Tiles that
   cannot be played are dimmed (Settings → Game → Highlight playable tiles).
2. Glowing ghost tiles show where it fits. Tap one, or use **↑ ↓** to choose
   and **Enter** to play. If there is only one spot, the tile goes there
   straight away (Settings → Game → Play automatically).
3. If nothing fits, the **Draw** or **Pass** button appears (keys **R**, **P**).

**V** switches between the 2D and 3D board, also in the middle of a match.
In 3D you can drag the table to look around; double-click resets the view.

## Caliente powers

Each match gives you energy (⚡) from your stamina.

| Power | Cost | Key | Effect |
|-------|------|-----|--------|
| 💡 Hint | 1 | H | selects the best tile and spot |
| 👁 Peek | 3 | 2 | shows the opponents' tiles for four seconds |
| 🔄 Swap | 2 | 3 | trades the selected tile for a random one from the boneyard |
| 🔥 Fuego | 4 | 4 | doubles the next points you score (not in Mexican Train) |

## Variants

The full rules are in the game (Help → Variants). In short:

- **Draw**: match an open end; draw from the boneyard when you cannot play.
- **Block**: the same without drawing; pass instead.
- **All Fives**: score the open ends whenever they add up to a multiple of 5;
  the first double is a spinner that opens four ways.
- **Fives & Threes**: multiples of 5 and of 3 both score (15 = 8 points).
- **Cuban**: double-nine set, 10 tiles each, no drawing, capicúa bonus.
- **Mexican Train**: double-twelve, your own train plus the public train,
  open trains and doubles that must be satisfied; lowest total wins.

## The campaign

Forty levels in seven venues, a boss at 10, 20 and 30 and El Gran Caliente
at 40. Every win raises your XP, stamina and strength; every loss costs one
of three lives. When the run ends (or you beat level 40) your score is sent
to the top 10. **Menu → End run & submit score** ends a run early.

Difficulties: Super easy, Easy, Normal, Hard, Super hard and Insane. They
change how well the opponents play and multiply your score (×0.5 to ×3).

## Controls

| Action | Keyboard (default) | Gamepad |
|--------|--------------------|---------|
| Previous / next tile | ← → or A D | D-pad / stick left-right |
| Previous / next spot | ↑ ↓ or W S | D-pad / stick up-down |
| Play | Enter, Space | A |
| Draw | R | B |
| Pass | P | X |
| Hint, Peek, Swap, Fuego | H, 2, 3, 4 | |
| 2D / 3D | V | Y |
| Menu / pause, back | Esc | Start |
| Help | F1, / | Select |
| Full screen | F | |

Every key can be changed in **Settings → Keys** (two keys per action). In
menus the arrow keys move between buttons and Enter chooses. Any key or tap
skips a film sequence and ends the demo.

## Settings

- **Language**: English or Swedish, chosen by flag (the same choice as the
  flags on the title screen).
- **Game**: default difficulty, game speed, move highlighting,
  auto-play, film sequences, reset, delete campaign progress.
- **Look**: 2D/3D, tile style (classic ivory, black onyx, Havana mahogany,
  coloured pips, neon nights, green marble, Cuban flag, antique bone), table
  (green/red/blue felt, oak, walnut, marble), theme (Caliente, Tropical,
  Havana noir, Neon, Classic, High contrast), accent colour, text size,
  graphics quality, reduced motion, full screen.
- **Sound**: music and effects volume, mute, the title of the current song.
- **Keys**: remap every action.

Settings are stored in the browser. The server operator can set the
defaults (language, difficulty, variant, view, theme, tile style, volumes,
demo delay) on the command line or in the config file.

## Inside the Arcade launcher

When the game runs inside [the Arcade launcher](https://github.com/rom/arcadelauncher),
the menus show **Exit to arcade**, holding **Esc** returns to the launcher,
the launcher's key and gamepad mapping applies, and finished campaign runs
appear in the launcher's hall of fame.
