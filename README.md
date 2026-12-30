![Tiny Tarmac: Knee Down. Little racing motorbikes leaning right over through a corner beside the sea, with a coral one in front.](public/assets/img/og-image.jpg)

# Tiny Tarmac: Knee Down

> **Lean on me.**

[![Play Tiny Tarmac: Knee Down](play-the-game.svg)](https://tiny-tarmac-knee-down.games.trovster.com)
<br>
[Find out more](https://games.trovster.com/tiny-tarmac/knee-down/)

Six motorbikes, six circuits, and a lot of leaning. Put a knee on the road and your nerve fills up. Tuck in down the straights and it's spent on going faster than you should.

One of the Tiny Tarmac **Two Wheels** games: racing on motorbikes, set in the same small world as [Tiny Tarmac](https://games.trovster.com/tiny-tarmac/).

## How to play

Start at the back, and finish in the top three to open the next track. A motorbike turns by leaning, and it takes a moment to lean, so start before the bend does.

- **Knee down:** lean right over at speed and your knee touches the road, which fills your nerve.
- **Tuck in:** lie flat on the tank to go faster for as long as your nerve lasts. You can't lean as far while you're down there, so sit up before the corner.
- **Brakes:** use them before the bend, while you're upright. Grab them when you're leaning and the front wheel starts to go. Let go in time and it comes back. Don't, and you fall off.
- **Falling off** costs a few seconds. You also do it by leaning on the grass, hitting a wall quickly, or running into the back of somebody.
- **Tow:** right behind another bike the air is thin, and it pulls you along. Pull out and pass.
- **Hills** slow you on the way up, and pay it back on the way down.

Choose a track and your rivals, then a bike. Each has its own colour and its own number, from 00 to 99. Drag the turntable to turn the bike round yourself.

| Track | | Laps |
| --- | --- | --- |
| 1. Seagull Point | Long, quick sweeps beside a beach, in the morning | 3 |
| 2. The Plughole | Up through golden hills, then straight down a corkscrew, at midday | 3 |
| 3. Dutch Courage | Windmills, tulips and a canal, in the rain | 3 |
| 4. Olive Hills | A figure of eight with a viaduct, through vineyards at sunset | 3 |
| 5. Mind the Sheep | A narrow road over an island, between stone walls, under grey skies | 2 |
| 6. After Hours | Round the harbour and through the city, at night | 3 |

Each track has three stars, for winning against three kinds of rival. A harder win earns the easier stars as well.

| Rivals | |
| --- | --- |
| **Polite** | Slower, and they wait for you if you fall behind |
| **Pushy** | Quicker, and they'll use a gap |
| **Rude** | Nearly as quick as you, and they'll make a gap |

| Bike | |
| --- | --- |
| **Suki** | A superbike with wings. Good at everything |
| **Norman** | A café racer from a shed. The quickest away |
| **Vera** | A scooter. The most grip and the quickest to lean, with the lowest top speed |
| **Enzo** | Italian. The fastest, but slow to leave and slow to lean |

| | Keyboard | Touch |
| --- | --- | --- |
| Lean | ← → or A D | Left thumb |
| Go | ↑ or W | Go |
| Brake | ↓ or S | Brake |
| Tuck in | Space | Tuck |
| Back to the middle of the road | R | ↻ |
| Pause / mute | P or Escape / M | Buttons |

It runs offline once it has loaded, and can be added to a phone's home screen.

## Development

```bash
npm install
npm run dev          # http://localhost:5173/
npm test             # the tracks, the riding, the rivals, the rules, and the brand files
npm run build
npm run artwork      # icons, logo, artwork, social card and launch images: see docs/artwork.md
node tests/play.mjs  # the computer races every track at every difficulty, and prints the times
```

`?track=5` starts a race straight away, with `&manners=3` to choose the rivals, and `?unlock` opens every track.

`src/game/Tracks.ts` has the tracks: a list of corners, each with a radius, and how high the road is on the way round. `Track.ts` turns those into a road, finds where it crosses itself, and works out the quickest line. `Bike.ts` is the riding, `Driver.ts` the rivals and `Race.ts` the rules, at a fixed 120 steps a second. None of those draw anything. `src/world/World.ts` builds the road, the barriers and the bridge, a few milliseconds at a time so that the menus stay smooth, with `Land.ts` for the ground, `Country.ts` for what stands on it and `Town.ts` for the city. `src/bikes.ts` makes the bikes and their riders, each from a handful of curves, and `Showroom.ts` draws the garage. Three.js, TypeScript and Vite; every model and sound is made in code.
