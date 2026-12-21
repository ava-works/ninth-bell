# The Ninth Bell — 12 Chambers · 36 Locks · 9 Puzzle Types · 4 Modes

[![make.fun bounty](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/ava-works/ninth-bell/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/ava-works/ninth-bell/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)

An escape-room game in a clocktower of twelve themed chambers — the
Observatory, the Flooded Library, the Alchemist's Pantry, the Clockwork
Nursery, the Sunken Chapel, the Botanist's Glasshouse, the Cartographer's
Attic, the Ice Cellar, the Theatre Dressing Room, the Lighthouse Lamp Room,
the Conductor's Cabin, and the Ninth Bell itself.

Each chamber is one room in a single frame with a three-lock door. The first
lock's clue is hidden in plain sight in the room; the second needs a found
object; the third only reveals its clue once the second is open. Across the
tower there are 36 chained locks of 9 kinds — keypads, dials, symbol rings,
book orders, letter wheels, colour sequences, balances, clock hands, and
switch rows — plus an inventory of 24 findable objects, a keeper's journal
that records every clue, tiered hints that are offered only once the room
has stalled, synthesized sound (clicks with weight, lock clunks, bell
tolls), and 4 modes from Casual to Escape Artist.

Every run seed deals fresh answers to all 36 locks. Answers are generated
from the seed, encoded into clues found in the room, and proven solvable by
construction — the game verifies all 36 locks at boot and logs the result.

## Play

Serve `game/` with any static server and open `index.html` in a desktop
browser. No network requests, no build step, no libraries — canvas-drawn
rooms, DOM lock panels, WebAudio sound.

- Click the room to search it; click a lock to work it.
- Arrow keys move focus between objects, Enter examines, H asks for a hint,
  Esc closes a lock. Number keys work the keypad.

## Layout

- `game/index.html` — page shell and panels
- `game/src/themes.js` — the twelve chambers, their props, locks, and copy
- `game/src/puzzles.js` — seeded generation and solving for the 9 lock types
- `game/src/render.js` — procedural canvas art for every room
- `game/src/audio.js` — synthesized clicks, clunks, and bells
- `game/src/main.js` — state, interaction, inventory, journal, modes
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output and writes the dossier

MIT licensed. An entry in the make.fun escape room bounty:
https://make.fun/bounty/best-escape-room-game-20261221-1600
