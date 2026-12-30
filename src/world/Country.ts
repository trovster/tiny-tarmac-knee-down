import { Group } from 'three'
import { TRAFFIC } from '../models'
import { Batch, shade } from '../Shapes'
import { AWNINGS, BLUE, clear, CORAL, FLAGS, GREEN, hedge, INK, IRON, palm, pine, puddle, RED, SKY, tree, WHITE, WOOD, WATER, YELLOW } from './Props'
import type { Kit, Spot } from './Props'
import { LAKE, shore } from './Land'

type Mover = (time: number) => void
const pair = (f: (side: number) => void) => { f(-1); f(1) }

/** Room for something `long` by `deep` beside the road, or undefined. `d` is from the barrier to its middle. */
function beside(kit: Kit, s: number, side: number, long: number, deep: number, d = deep / 2 + 5): Spot | undefined {
  const { track, land } = kit, p = track.beside(s, side * (track.edgeAt(s) + d)), yaw = p.yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2) // +z faces away from the road
  for (let u = -long / 2; u <= long / 2; u += 4) for (const v of [-deep / 2, 0, deep / 2]) if (!clear(kit, p.x + Math.cos(yaw) * u + Math.sin(yaw) * v, p.z - Math.sin(yaw) * u + Math.cos(yaw) * v)) return
  for (let u = -long / 2; u <= long / 2; u += 4) kit.taken.push([p.x + Math.cos(yaw) * u, p.z - Math.sin(yaw) * u, deep / 2 + 1])
  return { x: p.x, y: Math.max(p.y - 0.1, land.y(p.x, p.z)), z: p.z, yaw }
}
/** Rows of seats under a roof, full of people. */
function grandstand(kit: Kit, s: number, side: number, long: number, colour: number) {
  const { solid, rand, people } = kit, rows = 6, at = beside(kit, s, side, long, 8.5)
  if (!at) return false
  const b = solid.put(at, at.yaw), { x, y, z, yaw } = at
  for (let r = 0; r < rows; r++) {
    const v = -3.6 + r * 1.15, h = 0.5 + r * 0.62
    b.box(shade(0xb8b2a6, 0.86 + r * 0.03), long, h + 1.6, 1.17, { y: -1.6, z: v }).box(r % 2 ? colour : shade(colour, 0.86), long - 0.6, 0.16, 0.5, { y: h, z: v + 0.24 })
    for (let u = -long / 2 + 0.8; u < long / 2 - 0.6; u += 1) if (rand() < 0.72) people.push({ x: x + Math.cos(yaw) * u + Math.sin(yaw) * v, y: y + h, z: z - Math.sin(yaw) * u + Math.cos(yaw) * v, yaw: yaw + Math.PI })
  }
  b.box(0x8f9399, long, 6.4, 0.3, { y: -1, z: 3.6 })
  for (let u = -long / 2; u <= long / 2 + 0.1; u += long / 4) b.box(IRON, 0.22, 7, 0.22, { x: u, z: 3.4 }).box(IRON, 0.2, 0.24, 5.4, { x: u, y: 6.8, z: 1.2, rx: -0.1 })
  for (let i = 0, n = Math.round(long / 2); i < n; i++) b.box(i % 2 ? WHITE : colour, long / n, 0.12, 4.2, { x: (i + 0.5) * long / n - long / 2, y: 7.1, z: 1.9, rx: -0.1 }) // the back rows are in the shade
  for (const u of [-long / 2 + 0.3, 0, long / 2 - 0.3]) b.cylinder(0xe9e2d2, 0.06, 2.4, { x: u, y: 7, z: 3.4 }, 5).box(FLAGS[Math.abs(Math.round(u)) % FLAGS.length], 1.2, 0.7, 0.05, { x: u + 0.62, y: 8.6, z: 3.4 })
  return true
}
/** The pits: garages with their doors up, a lane, a wall, and everybody's spare wheels. */
function pits(kit: Kit, side: number) {
  const { solid, glass, rand, pick, track } = kit, at = beside(kit, 2, side, 58, 15, 13)
  if (!at) return false
  const b = solid.put(at, at.yaw), g = glass.put(at, at.yaw), n = 9, w = 6, teams = [SKY, RED, YELLOW, 0x37b78c, CORAL, BLUE, 0xf08a2c, 0x8d5bd1, WHITE]
  b.box(0x5b5c66, 60, 1.6, 7.4, { y: -1.52, z: -4.4 }).box(0xe4dfd2, 60, 0.02, 0.18, { y: 0.09, z: -1.6 }) // the lane
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * w
    b.box(0xe6e2d8, w, 4, 6, { x, y: -0.6, z: 4 }).box(teams[i], w, 0.8, 0.3, { x, y: 2.7, z: 0.95 }).box(0x23242b, w - 1.1, 2.6, 0.12, { x, y: 0.08, z: 0.98 })
    b.box(teams[i], 1.1, 1, 0.5, { x: x - 1.6, y: 0.08, z: 0.7 }).box(0xc9ced4, 0.9, 0.7, 0.5, { x: x + 1.7, y: 0.08, z: 0.7 })
    for (let k = 0; k < 2 + i % 2; k++) b.cylinder(0x24252b, 0.42, 0.36, { x: x + 0.4, y: 0.08 + k * 0.37, z: 0.1 }, 12).cylinder(teams[i], 0.2, 0.02, { x: x + 0.4, y: 0.45 + k * 0.37, z: 0.1 }, 10)
    b.box(0xffffff, 0.1, 0.02, 3, { x: x - 1.3, y: 0.09, z: -3 }).box(0xffffff, 0.1, 0.02, 3, { x: x + 1.3, y: 0.09, z: -3 })
    if (rand() < 0.6) { b.cylinder(teams[i], 0.24, 1, { x: x + 1.2, y: 0.08, z: -0.6 }, 7, 0.2).blob(teams[i], 0.24, { x: x + 1.2, y: 1.3, z: -0.6 }) } // a mechanic
    g.box(0x5f8a9c, w - 0.7, 1.5, 0.1, { x, y: 4.1, z: 1.5 })
  }
  b.box(0xf1eee6, n * w + 1, 2.4, 5.2, { y: 3.7, z: 4.2 }).box(0xc9c5bb, n * w + 2.4, 0.22, 7.6, { y: 6.1, z: 3.4 }).box(GREEN, n * w + 2.4, 0.5, 0.16, { y: 6, z: -0.4 })
  for (let i = 0; i < 26; i++) b.box(i % 2 ? INK : 0xffffff, 0.7, 0.24, 0.05, { x: (i - 12.5) * 0.7, y: 6.1, z: -0.5 })
  for (let i = 0; i < 10; i++) b.box(pick([0xb9bcbe, 0xd9d4c8, 0x9fa3a8]), 1.2 + rand(), 0.7, 1.2, { x: (i - 4.5) * 5.4, y: 6.32, z: 4.4 + rand() })
  b.box(0xe9e2d2, 58, 1.1, 0.3, { y: 0, z: -7.6 }).box(SKY, 58, 0.14, 0.4, { y: 1.1, z: -7.6 })
  for (let i = -3; i <= 3; i++) b.box(IRON, 1.8, 0.8, 0.7, { x: i * 8, y: 1.1, z: -7.2 }).box(teams[i + 4], 2.2, 0.1, 1.4, { x: i * 8, y: 2.9, z: -7.1 }).box(IRON, 0.1, 1.2, 0.1, { x: i * 8 - 0.9, y: 1.8, z: -6.8 }).box(IRON, 0.1, 1.2, 0.1, { x: i * 8 + 0.9, y: 1.8, z: -6.8 })
  void track
  return true
}
/** Along the start: the pits on one side, seats on the other. */
export function startLine(kit: Kit) {
  if (kit.track.def.place === 'isle') return // there's a pub instead
  const [ax, az, bx, bz] = kit.land.box, right = kit.track.beside(0, 30), inner = Math.hypot(right.x - (ax + bx) / 2, right.z - (az + bz) / 2) < Math.hypot(kit.track.beside(0, -30).x - (ax + bx) / 2, kit.track.beside(0, -30).z - (az + bz) / 2) ? 1 : -1
  if (!pits(kit, inner)) pits(kit, -inner)
  for (const s of [-34, 2, 38]) grandstand(kit, s, -inner, 32, s === 2 ? BLUE : RED)
}

/** Looks for level, empty ground, starting `wish` metres off the road at a share of the lap. */
function plot(kit: Kit, at: number, side: number, room: number, wish = room + 6): Spot | undefined {
  const { track, land } = kit
  for (let k = 0; k < 60; k++) for (const turn of [1, -1]) for (const flip of [side, -side]) {
    const s = at * track.length + k * turn * 9, p = track.beside(s, flip * (track.edgeAt(s) + wish))
    if (!clear(kit, p.x, p.z, room)) continue
    kit.taken.push([p.x, p.z, room + 1]); return { ...p, y: land.y(p.x, p.z), yaw: p.yaw + (flip > 0 ? -Math.PI / 2 : Math.PI / 2) } // +z faces away from the road here, too
  }
}
function marquee(kit: Kit, at: Spot, colour: number, w = 6, d = 5) {
  const b = kit.solid.put(at, at.yaw)
  pair(s => pair(t => { b.box(0xe9e2d2, 0.12, 2.4, 0.12, { x: s * w / 2, z: t * d / 2 }) }))
  for (let i = 0, n = 6; i < n; i++) b.box(i % 2 ? WHITE : colour, w / n, 0.7, d + 0.1, { x: (i + 0.5) * w / n - w / 2, y: 2.3 })
  b.taper(colour, w + 0.2, 1.8, d + 0.2, 0.6, 0.4, { y: 3 }).cylinder(0xe9e2d2, 0.05, 1.2, { y: 4.8 }, 5).box(YELLOW, 0.7, 0.4, 0.04, { x: 0.36, y: 5.5 })
  b.box(WOOD, w - 1.4, 0.9, 0.7, { z: -d / 2 + 0.6 }); for (let i = 0; i < 4; i++) b.blob(kit.pick([0xc77f45, 0x8fa24d, 0xd0a04a, RED]), 0.24, { x: (i - 1.5) * 0.9, y: 1.05, z: -d / 2 + 0.6 })
}
function parked(kit: Kit, at: Spot, across: number, rows: number) {
  const { solid, pick, rand, land } = kit, t = TRAFFIC[0]
  for (let r = 0; r < rows; r++) for (let i = 0; i < across; i++) {
    if (rand() < 0.2) continue
    const u = (i - (across - 1) / 2) * 3, v = (r - (rows - 1) / 2) * 6.4, x = at.x + Math.cos(at.yaw) * u + Math.sin(at.yaw) * v, z = at.z - Math.sin(at.yaw) * u + Math.cos(at.yaw) * v, b = solid.put({ x, z }, at.yaw + (rand() - 0.5) * 0.1 + (rand() < 0.5 ? Math.PI : 0), land.y(x, z))
    t.build(b, pick([...t.colours, RED, 0x3f62b8, WHITE])); pair(s => { for (const w of [-0.3, 0.3]) b.cylinder(INK, 0.42, 0.3, { x: s - 0.15, y: 0.42, z: w * t.length, rz: -Math.PI / 2 }, 9) })
  }
}
/** Goes over all the empty ground near the road, on a loose grid. */
function* scatter(kit: Kit, every: number, far: number, put: (x: number, z: number, gap: number) => void): Generator<void, void> {
  const { land, track, rand } = kit, [x0, z0, x1, z1] = land.box
  for (let z = z0 + every; z < z1 - every; z += every) { yield; for (let x = x0 + every; x < x1 - every; x += every) {
    const u = x + (rand() - 0.5) * every * 0.9, v = z + (rand() - 0.5) * every * 0.9, gap = track.distance(u, v) - track.edge
    if (gap > 5 && gap < far && clear(kit, u, v, 1.6, 3)) put(u, v, gap)
  } }
}

/** Whatever is round each of the tracks that isn't in town. Returns the parts that move. */
export function* country(kit: Kit, root: Group): Generator<void, Mover[]> {
  const { track, rand, pick, solid } = kit, { def } = track, movers: Mover[] = []
  // Seats at the three biggest stops.
  const stops = track.bends.map((b, i) => ({ b, run: track.lap(b.from - track.bends[(i + track.bends.length - 1) % track.bends.length].to) })).sort((a, b) => b.run / b.b.radius - a.run / a.b.radius).slice(0, 5)
  let seats = ['coast', 'dutch', 'villa'].includes(def.place) ? 0 : 9
  for (const { b } of stops) { if (seats > 3) break; for (const s of [b.from - 14, b.to + 18, b.from - 34]) if (grandstand(kit, s, -b.side, 22, pick([RED, BLUE, 0x37b78c, 0xf08a2c]))) { seats++; break } yield }
  yield* PLACES[def.place as keyof typeof PLACES](kit, root, movers)
  // A few things that every circuit has.
  for (let i = 0; i < 7; i++) { const p = plot(kit, 0.09 + i * 0.13, i % 2 ? 1 : -1, 3.6, 8); if (p) marquee(kit, p, pick(AWNINGS)); yield }
  for (let i = 0; i < 3; i++) { const p = plot(kit, 0.2 + i * 0.3, i % 2 ? 1 : -1, 10, 17); if (p) parked(kit, p, 6, 2); yield }
  for (let s = 30; s < track.length; s += 74) for (const side of [-1, 1]) { // marshals in orange, with a flag
    const p = track.beside(s, side * (track.edgeAt(s) + 2.6)); if (track.aloft(s) || track.distance(p.x, p.z) < track.edgeAt(s) + 1.5 || kit.taken.some(([x, z, r]) => Math.hypot(x - p.x, z - p.z) < r + 1) || rand() < 0.4) continue
    const b = solid.put(p, p.yaw + (side > 0 ? -Math.PI / 2 : Math.PI / 2))
    b.box(0xf08a2c, 1.9, 0.14, 1.7, { y: 2.3 }).box(WHITE, 1.6, 0.9, 1.3).box(0xd9d4c8, 0.1, 2.3, 0.1, { x: -0.8, z: 0.6 }).box(0xd9d4c8, 0.1, 2.3, 0.1, { x: 0.8, z: 0.6 }).cylinder(0xf08a2c, 0.3, 1.1, { x: 1.4, z: -0.4 }, 7, 0.24).blob(0xf0c9a4, 0.24, { x: 1.4, y: 1.3, z: -0.4 }).box(0xe9e2d2, 0.05, 1.4, 0.05, { x: 1.8, y: 0.8, z: -0.7, rx: -0.5 }).box(pick([YELLOW, 0x37b78c, BLUE]), 0.05, 0.6, 0.9, { x: 1.8, y: 1.7, z: -1.5 })
  }
  return movers
}

/** Open water, with light on it. */
function sea({ ground, rand, track }: Kit) {
  const lake = track.def.lake!, [lx, lz, rx, rz] = lake, g = ground.at(lx, lz), calm = rx < 200
  const oval = (k: number, n = 96): [number, number][] => Array.from({ length: n }, (_, i) => { const [x, z] = shore(lake, i / n * Math.PI * 2, k); return [x - lx, z - lz] })
  g.poly(shade(WATER, 1.12), oval(1.16), { y: LAKE }).poly(WATER, oval(0.99), { y: LAKE + 0.01 }).poly(shade(WATER, 0.9), oval(0.8), { y: LAKE + 0.02 })
  for (let i = 0; i < (calm ? 90 : 420); i++) { const x = (rand() * 2 - 1) * Math.min(rx, 330) * 0.94, z = calm ? (rand() * 2 - 1) * rz * 0.9 : (rand() ** 1.6 - 0.98) * rz; g.quad(shade(WATER, 1.3), 1.2 + rand() * (calm ? 1.6 : 4.4), 0.16, x, z, LAKE + 0.03) }
}
/** Tall, thin and dark: they come in rows, up to somebody's house. */
function cypress({ solid, leaves, rand, land }: Kit, x: number, z: number, h = 5.4 + rand() * 1.8) {
  const y = land.y(x, z) - 0.1, b = leaves.at(x, z, y), c = shade(0x3f5f42, 0.86 + rand() * 0.28)
  solid.at(x, z, y).cylinder(0x6b5140, 0.16, 0.9, {}, 6)
  b.blob(c, 0.82, { y: h * 0.34, sy: h * 0.36, ry: rand() * 6 }).blob(shade(c, 1.16), 0.6, { y: h * 0.62, sy: h * 0.44, ry: rand() * 6 })
}
function sheep(b: Batch, rand: () => number, mark: number) {
  const c = shade(WHITE, 0.92 + rand() * 0.1), eating = rand() < 0.55
  b.blob(c, 0.52, { y: 0.74, sz: 1.42, sy: 0.92 }).blob(shade(c, 1.04), 0.36, { y: 0.98, z: -0.34 }).blob(shade(c, 1.04), 0.36, { y: 0.98, z: 0.3 }).box(mark, 0.4, 0.04, 0.34, { y: 1.24, z: -0.28 })
  b.taper(INK, 0.3, 0.34, 0.5, 0.24, 0.4, { y: eating ? 0.22 : 0.82, z: 0.92, rx: eating ? 0.6 : 0 }); pair(s => { b.box(INK, 0.24, 0.07, 0.12, { x: s * 0.22, y: eating ? 0.5 : 1.06, z: 0.78 }); pair(t => { b.box(INK, 0.11, 0.42, 0.11, { x: s * 0.22, z: t * 0.42 }) }) })
}
/** Whitewashed, with a slate roof, and smaller inside than it looks. */
function cottage(kit: Kit, at: Spot, w = 9, wall = 0xf1eee6, roof = 0x5d6472) {
  const b = kit.solid.put(at, at.yaw), g = kit.glass.put(at, at.yaw), door = kit.pick([RED, 0x3f7f77, 0x4b6fa5, YELLOW])
  b.box(wall, w, 3, 5.4, { y: -0.4 }).gable(roof, wall, w + 0.5, 2.3, 6.2, { y: 2.6 }); pair(s => b.box(shade(wall, 0.86), 0.9, 1.7, 0.9, { x: s * (w / 2 - 0.5), y: 4.2 }).cylinder(0xa86f50, 0.17, 0.5, { x: s * (w / 2 - 0.5), y: 5.9 }, 7))
  for (const v of [0.3, 0.6, 0.88]) pair(s => b.box(shade(roof, 0.82), w + 0.5, 0.05, 0.08, { y: 2.6 + 2.3 * (1 - v) + 0.02, z: s * v * 3.1 }))
  b.box(door, 1, 2, 0.12, { z: -2.72 }).box(shade(wall, 0.8), 1.5, 0.12, 0.8, { z: -3 }); pair(s => { g.box(0x54707f, 1.2, 1.1, 0.1, { x: s * w * 0.27, y: 0.9, z: -2.72 }); b.box(0xffffff, 1.5, 0.14, 0.2, { x: s * w * 0.27, y: 0.74, z: -2.76 }); for (let i = 0; i < 4; i++) b.blob(kit.pick([RED, CORAL, YELLOW, 0xc58ad0]), 0.2, { x: s * w * 0.27 + (i - 1.5) * 0.34, y: 0.3, z: -3.1 }) })
}
/** Somebody has driven all night to be here. */
function camper(b: Batch, g: Batch, c: number) {
  b.box(c, 1.9, 0.75, 4.2, { y: 0.42 }).taper(WHITE, 1.88, 0.95, 4.16, 1.6, 3.7, { y: 1.17 }).box(shade(WHITE, 0.94), 1.4, 0.5, 2.4, { y: 2.12, z: -0.3 }).box(c, 1.42, 0.12, 2.42, { y: 2.6, z: -0.3 })
  g.box(0x54707f, 1.4, 0.5, 0.06, { y: 1.42, z: 1.98, rx: -0.22 }); pair(s => { g.box(0x54707f, 0.06, 0.46, 3, { x: s * 0.9, y: 1.42, z: -0.1 }); b.cylinder(0xfff2cf, 0.16, 0.05, { x: s * 0.62, y: 0.85, z: 2.08, rx: Math.PI / 2 }, 10); for (const z of [-1.3, 1.3]) b.cylinder(INK, 0.36, 0.26, { x: s * 0.86 + 0.13, y: 0.36, z, rz: Math.PI / 2 }, 10) })
  b.box(shade(c, 1.25), 1.7, 0.06, 2.6, { x: 1.8, y: 1.9, rz: -0.14 }); pair(s => b.box(0xe9e2d2, 0.05, 1.8, 0.05, { x: 2.6, z: s * 1.2 })); b.box(WOOD, 0.6, 0.5, 1, { x: 1.9, z: -0.2 })
}
/** A house at the end of a row of trees, with a tiled roof and a tower to look out of. */
function villa(kit: Kit, at: Spot) {
  const b = kit.solid.put(at, at.yaw), g = kit.glass.put(at, at.yaw), wall = 0xe8c79a, tile = 0xb5654a
  b.box(wall, 13, 6, 8, { y: -0.5 }).taper(tile, 14, 1.7, 9, 8, 0.4, { y: 5.5 }).box(shade(wall, 0.95), 5, 8.6, 5, { x: -6.5, y: -0.5, z: 1 }).taper(tile, 6, 1.5, 6, 0.4, 0.4, { x: -6.5, y: 8.1, z: 1 }).box(shade(wall, 0.92), 7, 3.4, 5, { x: 8.6, y: -0.5, z: 1 }).gable(tile, wall, 7.6, 1.3, 5.8, { x: 8.6, y: 2.9, z: 1 })
  for (const x of [-2.4, 0.4, 3.2, 5.4]) for (const y of [0.6, 3.4]) { g.box(0x54707f, 0.9, 1.4, 0.08, { x, y, z: -4.02 }); pair(s => b.box(0x5f7a52, 0.4, 1.5, 0.1, { x: x + s * 0.7, y: y - 0.05, z: -4.04 })) }
  for (const z of [-1.52]) g.box(0x54707f, 1.4, 1.4, 0.08, { x: -6.5, y: 6, z }); b.box(0x7a5438, 1.3, 2.3, 0.1, { x: -6.5, z: -1.54 })
  b.box(0xd9cbb0, 9, 0.12, 6, { x: 5, y: -0.02, z: -8 }).box(0x5fb4c4, 6.4, 0.1, 3.2, { x: 5, y: 0.04, z: -8 }); for (let i = 0; i < 3; i++) b.box(WHITE, 0.7, 0.3, 1.7, { x: 2.6 + i * 2.2, y: 0.1, z: -10.4 })
  for (const x of [-9.6, -4, 9.4]) b.taper(0xb5654a, 0.6, 0.7, 0.6, 0.9, 0.9, { x, z: -5 }).blob(0x5f7a44, 0.6, { x, y: 1.1, z: -5 }) // lemons, in pots
}
/** Four sails going round, for as long as there's any wind. */
function windmill(kit: Kit, root: Group, movers: Mover[], at: Spot, i: number) {
  const b = kit.solid.put(at, at.yaw), wall = [0x8f5f48, 0x5a7a5f, 0x7a6a58][i % 3], sails = new Batch(), h = 8.4
  b.cylinder(0xa8674c, 3.2, 2.2, { y: -0.4 }, 8, 3).cylinder(WHITE, 4, 0.2, { y: 2.3 }, 8).cylinder(wall, 2.7, h - 2.4, { y: 2.4 }, 8, 1.7).taper(0x4a4038, 3.4, 1.9, 4, 1.4, 3, { y: h }).box(0x4a4038, 0.3, 0.3, 2.4, { y: h + 0.8, z: -2.2 }).box(WHITE, 1, 1.9, 0.14, { y: -0.2, z: -3.02 })
  for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * Math.PI * 2; b.box(WHITE, 0.08, 0.9, 0.08, { x: Math.sin(a) * 3.8, y: 2.4, z: Math.cos(a) * 3.8 }) }
  pair(s => kit.glass.put(at, at.yaw).box(0x54707f, 0.7, 0.9, 0.1, { x: s * 1, y: 4.6, z: -2.2, rx: 0.12 }))
  for (let k = 0; k < 4; k++) { const rz = k * Math.PI / 2, c = Math.cos(rz), s = Math.sin(rz), on = (x: number, y: number) => ({ x: x * c - y * s, y: x * s + y * c, rz }); sails.box(0x5b4636, 0.18, 6.2, 0.16, on(0, 0)); for (let j = 0; j < 7; j++) sails.box(WHITE, 1.3, 0.1, 0.06, on(0.55, 1.3 + j * 0.78)); sails.box(k % 2 ? 0xd9573a : 0xf1e8d6, 0.95, 4.7, 0.05, on(0.66, 1.3)) }
  const m = sails.mesh(); m.position.set(at.x - Math.sin(at.yaw) * 3.5, at.y + h + 0.95, at.z - Math.cos(at.yaw) * 3.5); m.rotation.set(-0.12, at.yaw + Math.PI, 0, 'YXZ'); root.add(m)
  movers.push(t => { m.rotation.z = t * 0.7 + i })
}
/** White birds going round and round over something they've seen. */
function gulls(root: Group, movers: Mover[], count: number, x: number, z: number, wide: number, deep: number) {
  for (let i = 0; i < count; i++) {
    const b = new Batch(), wing = new Batch(); b.blob(0xffffff, 0.2, { sz: 2.2 }).box(YELLOW, 0.06, 0.06, 0.2, { z: 0.5 }); wing.box(0xf4f6f7, 0.8, 0.04, 0.32, { x: 0.45 }).box(0x5a6470, 0.3, 0.05, 0.22, { x: 0.95, z: -0.04 })
    const g = new Group(), l = wing.mesh(), r = l.clone(); r.rotation.y = Math.PI; g.add(b.mesh(), l, r); root.add(g)
    const cx = x + Math.sin(i * 2.4) * wide, cz = z + Math.cos(i * 1.7) * deep, q = 7 + i % 4 * 4, way = i % 2 ? 1 : -1
    movers.push(t => { const a = way * t * (0.3 + i % 3 * 0.06) + i; g.position.set(cx + Math.cos(a) * q, 6 + i % 5 + Math.sin(t * 0.7 + i), cz + Math.sin(a) * q); g.rotation.set(0, -a + (way > 0 ? 0 : Math.PI), way * -0.3, 'YXZ'); const f = Math.sin(t * 5 + i * 2) * 0.4 * Math.max(0, Math.sin(t * 0.8 + i)) + 0.12; l.rotation.z = f; r.rotation.z = f })
  }
}

const PLACES: Record<'coast' | 'canyon' | 'dutch' | 'villa' | 'isle', (kit: Kit, root: Group, movers: Mover[]) => Generator<void, void>> = {
  /** Beside the sea: huts, sails, a lighthouse, and gulls who've heard about the chips. */
  *coast(kit, root, movers) {
    const { solid, ground, glass, rand, pick, land, track } = kit, beach = 134
    sea(kit)
    const boat = (hull: number, sail: number) => { const b = new Batch(); b.prism(hull, [[1, -2.2], [1, 1], [0, 2.8], [-1, 1], [-1, -2.2]].map(([x, z]): [number, number] => [x, z]).reverse(), 0.7, {}, 1.1, WOOD).cylinder(0xe9e2d2, 0.07, 6, { y: 0.6, z: 0.4 }, 6); b.tri(sail, [0.02, 1.2, 0.3], [0.02, 6.3, 0.3], [0.5, 1.2, -2.2]).tri(sail, [0.02, 1.2, 0.3], [0.5, 1.2, -2.2], [0.02, 6.3, 0.3]).tri(0xffffff, [0, 1.2, 0.6], [0.2, 1, 2.6], [0, 5.4, 0.6]).tri(0xffffff, [0, 1.2, 0.6], [0, 5.4, 0.6], [0.2, 1, 2.6]); return b.mesh() }
    for (let i = 0; i < 14; i++) { // boats that go up and down the bay
      const m = boat(pick([0xe9e2d2, RED, BLUE, 0x37b78c]), pick([0xffffff, SKY, YELLOW, CORAL])), a0 = i * 0.9, x0 = -190 + i * 30, z0 = beach + 14 + i % 4 * 9, v = 0.03 + (i % 3) * 0.01
      root.add(m); movers.push(t => { const a = a0 + t * v; m.position.set(x0 + Math.cos(a) * 34, LAKE - 0.1 + Math.sin(t * 1.3 + i) * 0.05, z0 + Math.sin(a) * 6); m.rotation.set(0, Math.atan2(-Math.sin(a) * 34, Math.cos(a) * 6), Math.sin(t * 0.9 + i) * 0.08) })
    }
    for (let k = 0; k < 3; k++) { // surf, rolling in
      const b = new Batch(); for (let x = -280; x < 280; x += 5) b.box(0xffffff, 5.2, 0.12, 0.5 + rand() * 0.5, { x, z: Math.sin(x * 0.06 + k) * 1.4 }); const m = b.mesh(undefined, false); root.add(m)
      movers.push(t => { const u = (t * 0.09 + k / 3) % 1; m.position.set(0, LAKE - 0.16 + 0.12 * Math.sin(u * Math.PI), beach + 9 - u * 13) })
    }
    yield
    for (let i = 0; i < 34; i++) { // beach huts, in a row, facing the water
      const x = -176 + i * 3.4 + (i > 14 ? 92 : 0), z = 115.5, y = land.y(x, z); if (track.distance(x, z) < track.edge + 3) continue
      const b = solid.put({ x, z }, Math.PI / 2, y - 0.3), c = pick([RED, 0x4b8fc5, YELLOW, 0x37b78c, CORAL, 0x8d5bd1])
      for (let q = 0; q < 6; q++) b.box(q % 2 ? c : WHITE, 3, 2.4, 0.4, { z: (q - 2.5) * 0.4 }); b.gable(shade(c, 0.8), WHITE, 3.6, 1.1, 2.8, { y: 2.4 }).box(0xb98f60, 1.4, 0.3, 2.5, { x: -2.1 })
    }
    for (let i = 0; i < 90; i++) { // towels and parasols
      const x = -230 + rand() * 450, z = 119 + rand() * 9, b = solid.put({ x, z }, rand() * 6, land.y(x, z)), c = pick(FLAGS); b.box(c, 1, 0.05, 2)
      if (rand() < 0.5) b.cylinder(0xe9e2d2, 0.05, 2, { x: 1 }, 5).cone(pick([RED, YELLOW, SKY, CORAL]), 1.35, 0.5, { x: 1, y: 1.8 }, 8); if (rand() < 0.5) b.blob(pick([0xf0c9a4, 0xc98f62, 0x8a5a3c]), 0.24, { y: 0.2, z: 0.7 }).box(pick([RED, BLUE, YELLOW]), 0.5, 0.3, 0.9, { y: 0.04 })
    }
    yield
    const house = plot(kit, 0.24, -1, 5, 12)
    if (house) { const b = solid.put(house, house.yaw); b.cylinder(0xd9d4c8, 4, 0.6, { y: -0.3 }, 20); for (let i = 0; i < 7; i++) b.cylinder(i % 2 ? RED : 0xf6f3ec, 2.2 - i * 0.13, 1.7, { y: i * 1.7 }, 16, 2.07 - i * 0.13); b.cylinder(0x3a3f48, 1.9, 0.25, { y: 11.9 }, 16).cylinder(0x3a3f48, 1.3, 0.2, { y: 13.9 }, 14).cone(RED, 1.4, 1.3, { y: 14.1 }, 14).box(0xf1eee6, 5, 2.4, 3.6, { x: 4.6 }).gable(RED, 0xf1eee6, 5.6, 1.4, 4.4, { x: 4.6, y: 2.4 }); glass.put(house, house.yaw).cylinder(0xffd98a, 1, 1.8, { y: 12.1 }, 12) }
    for (const [at, c] of [[0.08, 0xf6b7c4], [0.6, 0x9fd8d0]] as const) { const p = plot(kit, at, 1, 3, 7); if (!p) continue; const b = solid.put(p, p.yaw + Math.PI / 2), g = glass.put(p, p.yaw + Math.PI / 2); b.box(c, 2, 1, 4.4, { y: 0.4 }).box(WHITE, 1.96, 1.1, 3, { y: 1.4, z: -0.6 }).box(c, 2.1, 0.12, 3.2, { y: 2.5, z: -0.6 }).cone(0xd2a25c, 0.36, 1, { y: 3.6, z: -0.6, rx: Math.PI }, 10).blob(WHITE, 0.42, { y: 3.8, z: -0.6 }); g.box(0x54707f, 1.7, 0.7, 0.08, { y: 1.4, z: 0.95, rx: -0.3 }).box(0x7fa9b4, 0.08, 0.7, 1.8, { x: 1, y: 1.6, z: -0.6 }); pair(s => { for (const z of [-1.4, 1.4]) b.cylinder(INK, 0.38, 0.26, { x: s * 0.9 + 0.13, y: 0.38, z, rz: Math.PI / 2 }, 10) }) } // ice cream
    gulls(root, movers, 18, 0, 104, 190, 22)
    yield* scatter(kit, 7, 62, (x, z, gap) => {
      const what = rand()
      if (what < 0.1) palm(kit, x, z)
      else if (what < 0.3 && gap > 7) pine(kit, x, z, 1.5 + rand() * 0.9, pick([0x5a7d5c, 0x4f7a62, 0x6b8a5c]))
      else if (what < 0.5) { const b = kit.leaves.at(x, z, land.y(x, z)), c = pick([0x7f9a62, 0x8fa66a, 0x6f8f66]); b.blob(c, 0.9, { sy: 0.7 }).blob(shade(c, 1.1), 0.7, { x: 0.9, z: 0.4, sy: 0.7 }).blob(shade(c, 0.9), 0.6, { x: -0.7, z: 0.6, sy: 0.7 }) }
      else if (what < 0.62) for (let i = 0; i < 9; i++) ground.at(x, z, land.y(x, z)).disc(pick([0xffffff, 0xf2b8c6, YELLOW]), 0.2, (rand() - 0.5) * 5, (rand() - 0.5) * 5, 0.08, 5)
      else if (what < 0.67) { const b = solid.put({ x, z }, rand() * 6, land.y(x, z)); b.box(pick([RED, SKY, YELLOW, CORAL]), 2.6, 0.06, 2).box(0xa3643c, 0.6, 0.4, 0.4, { x: 0.5 }) } // a picnic
    })
  },
  /** Golden hills, old oaks, and a very big doughnut. */
  *canyon(kit) {
    const { solid, glass, rand, pick, land } = kit
    const sign = plot(kit, 0.06, 1, 5, 9)
    if (sign) { // Donut, singular
      const b = solid.put(sign, sign.yaw), R = 3.2, up = 7.4
      b.box(0xf1eee6, 9, 3, 5, { z: 2, y: -0.3 }).box(CORAL, 9.6, 0.5, 5.6, { y: 2.7, z: 2 }).box(CORAL, 7, 0.12, 1.6, { y: 2.3, z: -1.2, rx: 0.12 }); glass.put(sign, sign.yaw).box(0x7fa9b4, 6.6, 1.3, 0.1, { y: 1, z: -0.52 })
      for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, x = Math.cos(a) * R, y = Math.sin(a) * R + up; b.blob(0xd2994f, 1.15, { x, y, z: 1.6 }).blob(0xf48fb0, 1.02, { x: x * 0.99, y: up + (y - up) * 0.99, z: 1.22 }); for (let k = 0; k < 3; k++) b.box(pick([0xffffff, YELLOW, SKY, 0x8fd19e]), 0.12, 0.42, 0.1, { x: x + (rand() - 0.5) * 1.1, y: y + (rand() - 0.5) * 1.1, z: 0.2 + rand() * 0.1, rz: rand() * 3 }) }
    }
    const water = plot(kit, 0.36, 1, 5, 12)
    if (water) { const b = solid.put(water, water.yaw); pair(s => pair(t => { b.cylinder(0x8d9196, 0.14, 8, { x: s * 1.6, z: t * 1.6 }, 6) })); b.box(0x8d9196, 3.4, 0.1, 0.1, { y: 4, z: 1.6 }).box(0x8d9196, 3.4, 0.1, 0.1, { y: 4, z: -1.6 }).cylinder(WHITE, 2.6, 3, { y: 8 }, 16).cylinder(0x3f8f86, 2.64, 0.6, { y: 9.2 }, 16).cone(0x8d9196, 2.8, 1.4, { y: 11 }, 16) }
    yield
    for (let i = 0; i < 9; i++) { // campers, wherever it's nearly flat
      const p = plot(kit, 0.04 + i * 0.105, i % 2 ? 1 : -1, 6, 11); if (!p) continue
      for (let k = 0; k < 3; k++) { const u = (k - 1) * 4.9, x = p.x + Math.cos(p.yaw) * u, z = p.z - Math.sin(p.yaw) * u, yaw = p.yaw + Math.PI + (rand() - 0.5) * 0.3; camper(solid.put({ x, z }, yaw, land.y(x, z)), glass.put({ x, z }, yaw, land.y(x, z)), pick([0x3f8f86, 0xf08a2c, 0x4b8fc5, RED, YELLOW, 0x8fa24d])) } yield
    }
    yield* scatter(kit, 6.6, 62, (x, z, gap) => {
      const what = rand(), b = solid.put({ x, z }, rand() * 6, land.y(x, z) - 0.1)
      if (what < 0.2 && gap > 6.5) { const c = pick([0x71824a, 0x66774a, 0x7d8c50]), h = 1.3 + rand() * 0.7; b.cylinder(0x5f4a38, 0.3, h * 1.6, { rz: 0.12 }, 7).cylinder(0x5f4a38, 0.18, 1.8, { y: h, rz: 0.8 }, 6).cylinder(0x5f4a38, 0.18, 1.8, { y: h, rz: -0.7 }, 6); const l = kit.leaves.at(x, z, land.y(x, z)); for (let i = 0; i < 7; i++) { const a = i * 0.9; l.blob(shade(c, 0.78 + rand() * 0.4), 1.1 + rand() * 0.4, { x: Math.cos(a) * 1.5, y: h * 2 + rand() * 0.6, z: Math.sin(a) * 1.5, sy: 0.62 }) } l.blob(shade(c, 1.15), 1.3, { y: h * 2 + 0.8, sy: 0.6 }) } // an oak
      else if (what < 0.3) b.blob(shade(0xb99a72, 0.85 + rand() * 0.3), 0.6 + rand() * 1.1, { y: 0.2, sy: 0.7, sx: 1.4 }).blob(0xa3835e, 0.6, { x: 1.2, z: 0.4 }).blob(0xc7ab84, 0.4, { x: -0.9, z: -0.7 })
      else if (what < 0.52) for (let i = 0; i < 6; i++) b.cone(shade(0xdcc476, 0.82 + rand() * 0.3), 0.16, 0.9, { x: rand() * 1.6, z: rand() * 1.6, rz: (rand() - 0.5) * 0.5 }, 4)
      else if (what < 0.62) { const c = pick([0x7f8a52, 0x8c9058]); b.blob(c, 0.7, { sy: 0.7 }).blob(shade(c, 1.12), 0.5, { x: 0.7, z: 0.3 }) }
      else if (what < 0.67) for (let i = 0; i < 9; i++) kit.ground.at(x, z, land.y(x, z)).disc(pick([0xf08a2c, 0xf5a03c]), 0.2, (rand() - 0.5) * 4, (rand() - 0.5) * 4, 0.1, 5) // poppies
    })
  },
  /** Flat, wet and orderly: windmills, a canal, and flowers in straight lines. */
  *dutch(kit, root, movers) {
    const { solid, ground, glass, rand, pick, land, track } = kit, [lx, lz, rx, rz] = track.def.lake!
    sea(kit)
    for (let i = 0; i < 5; i++) { const p = plot(kit, 0.07 + i * 0.19, i % 2 ? 1 : -1, 5.2, 12); if (p) windmill(kit, root, movers, p, i); yield }
    for (const [i, x0] of [-70, 34].entries()) { // barges
      const b = new Batch(), hull = i ? 0x7a3f4a : 0x2f5f74; b.prism(hull, [[1.9, -6], [1.9, 4], [0, 7], [-1.9, 4], [-1.9, -6]].map(([x, z]): [number, number] => [x, z]).reverse(), 1.1, {}, 1.05, 0x9a7550).box(WHITE, 2.8, 1.5, 3.6, { y: 1.1, z: -3.6 }).box(hull, 3.2, 0.16, 4, { y: 2.6, z: -3.6 }).box(shade(hull, 1.2), 3, 0.5, 5.4, { y: 1.1, z: 1.4 }); for (let k = 0; k < 10; k++) b.blob(pick([RED, YELLOW, 0xf08a2c, 0xe06a8d]), 0.32, { x: (k % 2 - 0.5) * 1.7, y: 1.75, z: -0.8 + k * 0.48 })
      const m = b.mesh(); root.add(m); movers.push(t => { const a = t * 0.05 + i * 2; m.position.set(lx + x0 + Math.sin(a) * 26, LAKE - 0.3, lz + (i ? 4 : -4)); m.rotation.y = (Math.cos(a) > 0 ? 1 : -1) * Math.PI / 2 })
    }
    for (let i = 0; i < 90; i++) { const [x, z] = shore(track.def.lake!, rand() * 6.28, 1.05), b = solid.at(x, z, land.y(x, z)); for (let j = 0; j < 5; j++) b.box(shade(0x8fa050, 0.8 + rand() * 0.4), 0.1, 1 + rand() * 0.7, 0.1, { x: rand() * 1.4, z: rand() * 1.4, rz: (rand() - 0.5) * 0.4 }) } // reeds
    for (const x of [-60, 48]) if (Math.abs(x - lx) < rx) { const b = solid.put({ x, z: lz }, 0, 0.1); b.box(0xb8543f, 3, 0.3, rz * 2 + 9, { y: 0.9 }); pair(s => { b.box(WHITE, 0.14, 0.9, rz * 2 + 9, { x: s * 1.45, y: 1.2 }).box(WHITE, 0.4, 5, 0.4, { x: s * 1.6, z: 3 }); b.box(WHITE, 0.3, 0.3, 10, { x: s * 1.6, y: 5, z: 0 }) }); b.box(WHITE, 3.4, 0.3, 0.3, { y: 5, z: 3 }) } // white bridges
    yield
    const tulips = [RED, YELLOW, 0xe06a8d, 0xf08a2c, 0x8d5bd1, 0xf3ead6]
    for (let i = 0; i < 9; i++) { // tulips
      const p = plot(kit, 0.02 + i * 0.11, i % 2 ? -1 : 1, 7, 11); if (!p) continue
      for (let r = 0; r < 8; r++) { const c = tulips[(r + i) % 6], v = (r - 3.5) * 1.5; for (let u = -6; u <= 6; u += 1.5) { const x = p.x + Math.cos(p.yaw) * u + Math.sin(p.yaw) * v, z = p.z - Math.sin(p.yaw) * u + Math.cos(p.yaw) * v, b = solid.put({ x, z }, p.yaw, land.y(x, z)); b.box(0x5f8a4c, 1.5, 0.24, 1); for (let k = 0; k < 4; k++) b.cone(shade(c, 0.88 + rand() * 0.24), 0.2, 0.36, { x: (k - 1.5) * 0.38, y: 0.5, z: (k % 2 - 0.5) * 0.5, rx: Math.PI }, 5) } }
      yield
    }
    for (const at of [0.16, 0.47, 0.83]) { const p = plot(kit, at, -1, 7, 13); if (!p) continue; const b = solid.put(p, p.yaw), g = glass.put(p, p.yaw); for (let k = -1; k <= 1; k++) { g.box(0x9fc4cc, 3.6, 2, 9, { x: k * 3.8 }).gable(0xb4d4da, 0x9fc4cc, 3.7, 1.1, 9, { x: k * 3.8, y: 2 }); for (let z = -4; z <= 4; z += 2) b.box(WHITE, 3.7, 0.08, 0.1, { x: k * 3.8, y: 2, z }) } } // greenhouses
    for (const at of [0.29, 0.56, 0.74, 0.96]) { const p = plot(kit, at, 1, 6, 11); if (!p) continue; for (let i = 0; i < 6; i++) { const a = i * 2.4, r = 1.5 + i * 0.6, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; cow(solid.put({ x, z }, rand() * 6, land.y(x, z)), pick([0x2c2d33, 0xf3ead6, 0x2c2d33]), 0) } yield }
    for (const at of [0.03, 0.4, 0.67]) { const p = plot(kit, at, -1, 5, 9); if (p) cottage(kit, p, 8, 0xa8674c, 0xc0603f) }
    for (let i = 0; i < 26; i++) { const p = plot(kit, i / 26, i % 2 ? 1 : -1, 1.2, 3.6); if (!p) continue; for (let k = 0; k < 4; k++) bicycle(solid.put({ x: p.x + Math.cos(p.yaw) * (k - 1.5) * 0.7, z: p.z - Math.sin(p.yaw) * (k - 1.5) * 0.7 }, p.yaw + 0.1, p.y), pick([INK, RED, BLUE, 0x37b78c, YELLOW])) } // half of Assen came by bicycle
    yield* scatter(kit, 7, 58, (x, z, gap) => {
      const what = rand(), y = land.y(x, z)
      if (what < 0.2 && gap > 7) tree(kit, x, z, 1.4 + rand(), pick([0x6f9058, 0x7f9a5a, 0x66884f]))
      else if (what < 0.32) { for (let i = 0; i < 4; i++) hedge(kit, x + i * 1.6, z, 1.7, 1, 1) }
      else if (what < 0.42) puddle(ground.at(x, z, y + 0.12), rand, 1 + rand() * 1.6, 0.8 + rand(), (u, v, up) => [u, up, v])
      else if (what < 0.5) { const b = solid.put({ x, z }, rand() * 6, y); b.box(0x8a5a3c, 1.2, 0.12, 0.8, { y: 0.5 }).box(0xf6d458, 0.9, 0.7, 0.9, { y: 0.62 }) } // cheese
    })
  },
  /** Rows of vines, rows of cypresses, and somebody's enormous house. */
  *villa(kit) {
    const { solid, glass, rand, pick, land } = kit
    for (const [at, side] of [[0.1, 1], [0.5, -1], [0.82, 1]] as const) { const p = plot(kit, at, side, 10, 19); if (!p) continue; villa(kit, p); for (let i = 0; i < 6; i++) pair(s => { const v = -7 - i * 2.6, x = p.x + Math.cos(p.yaw) * s * 13 + Math.sin(p.yaw) * (v + 12), z = p.z - Math.sin(p.yaw) * s * 13 + Math.cos(p.yaw) * (v + 12); if (clear({ ...kit, taken: [] }, x, z, 1)) cypress(kit, x, z) }); yield }
    const bell = plot(kit, 0.36, -1, 6, 13)
    if (bell) { const b = solid.put(bell, bell.yaw), g = glass.put(bell, bell.yaw); b.box(0xd9b98c, 7, 5, 11, { x: 2.6, y: -0.4, z: 1 }).gable(0xb5654a, 0xd9b98c, 11.8, 2.6, 8, { x: 2.6, y: 4.6, z: 1, ry: Math.PI / 2 }).box(0xcfae80, 3.2, 11, 3.2, { x: -3, y: -0.4, z: -2 }).taper(0xb5654a, 3.8, 2, 3.8, 0.2, 0.2, { x: -3, y: 13, z: -2 }).blob(YELLOW, 0.5, { x: -3, y: 11.8, z: -2 }); pair(s => pair(t => { b.box(0xcfae80, 0.6, 2.4, 0.6, { x: -3 + s * 1.3, y: 10.6, z: -2 + t * 1.3 }) })); g.cylinder(0x54707f, 0.9, 0.1, { x: 2.6, y: 4.6, z: -4.52, rx: -Math.PI / 2 }, 14) }
    for (let i = 0; i < 9; i++) { // vines
      const p = plot(kit, 0.03 + i * 0.108, i % 2 ? 1 : -1, 7.5, 12); if (!p) continue
      for (let r = 0; r < 6; r++) for (let u = -6.5; u <= 6.5; u += 1.3) { const v = (r - 2.5) * 2.3, x = p.x + Math.cos(p.yaw) * u + Math.sin(p.yaw) * v, z = p.z - Math.sin(p.yaw) * u + Math.cos(p.yaw) * v, y = land.y(x, z), b = solid.put({ x, z }, p.yaw, y); b.box(0x7a5f46, 0.1, 1.2, 0.1); kit.leaves.put({ x, z }, p.yaw, y).box(shade(pick([0x7a9048, 0x8a9a4c, 0x6f8644]), 0.9 + rand() * 0.2), 1.36, 0.7, 0.6, { y: 0.55 }); if (rand() < 0.5) b.blob(0x6a3f6e, 0.16, { x: 0.3, y: 0.6, z: -0.32 }) }
      yield
    }
    for (let i = 0; i < 12; i++) { const p = plot(kit, 0.05 + i * 0.082, i % 2 ? -1 : 1, 2.4, 6); if (p) for (let k = -2; k <= 2; k++) cypress(kit, p.x + Math.cos(p.yaw) * k * 1.9, p.z - Math.sin(p.yaw) * k * 1.9) } // in rows beside the road
    yield* scatter(kit, 6.6, 60, (x, z, gap) => {
      const what = rand(), y = land.y(x, z)
      if (what < 0.32) { const c = pick([0x93a07a, 0x86966c, 0x9dab84]); solid.at(x, z, y).cylinder(0x6b5a48, 0.24, 1.3, { rz: 0.2 }, 6).cylinder(0x6b5a48, 0.16, 1, { y: 0.8, rz: -0.6 }, 6); const l = kit.leaves.at(x, z, y); for (let i = 0; i < 5; i++) l.blob(shade(c, 0.82 + rand() * 0.36), 0.75 + rand() * 0.35, { x: Math.cos(i * 1.26) * 0.8, y: 1.7 + rand() * 0.6, z: Math.sin(i * 1.26) * 0.8, sy: 0.8 }) } // an olive
      else if (what < 0.42) cypress(kit, x, z)
      else if (what < 0.48 && gap > 6) solid.put({ x, z }, rand() * 6, y).cylinder(0xd9b45f, 0.95, 1.4, { x: 0.7, y: 0.95, rz: Math.PI / 2 }, 14).cylinder(0xc29a48, 0.6, 1.44, { x: 0.72, y: 0.95, rz: Math.PI / 2 }, 10)
      else if (what < 0.62) for (let i = 0; i < 12; i++) kit.ground.at(x, z, y).disc(pick([RED, 0xe0503a, 0xf6d458]), 0.17, (rand() - 0.5) * 6, (rand() - 0.5) * 6, 0.1, 5)
      else if (what < 0.68) { const b = solid.at(x, z, y); for (let i = 0; i < 7; i++) b.blob(shade(0x8d7ac0, 0.85 + rand() * 0.3), 0.34, { x: (i - 3) * 0.6, y: 0.25, sy: 1.2 }) } // lavender
    })
  },
  /** An ordinary road between ordinary walls, if you go slowly. */
  *isle(kit) {
    const { solid, rand, pick, land, track } = kit
    const pub = plot(kit, 0.02, 1, 6, 9) // where you'd want to be watching from
    if (pub) { cottage(kit, pub, 12, 0xf1eee6, 0x4a5260); const b = solid.put(pub, pub.yaw); b.box(0x3b4048, 0.16, 4, 0.16, { x: -4.6, z: -5 }).box(0x3b4048, 1.5, 0.12, 0.12, { x: -4, y: 3.9, z: -5 }).box(YELLOW, 1.2, 1.5, 0.12, { x: -3.8, y: 2.3, z: -5 }).blob(WHITE, 0.4, { x: -3.8, y: 3, z: -5.1, sz: 0.3 }).box(INK, 0.3, 0.3, 0.1, { x: -3.45, y: 2.95, z: -5.14 }); for (let i = 0; i < 3; i++) { const x = i * 2.6; b.box(WOOD, 1.7, 0.1, 0.8, { x, y: 0.85, z: -5.2 }).box(WOOD, 0.2, 0.85, 0.6, { x, z: -5.2 }); pair(s => b.box(WOOD, 1.7, 0.1, 0.34, { x, y: 0.5, z: -5.2 + s * 0.85 })); for (let k = 0; k < 3; k++) b.cylinder(k % 2 ? 0x2a1a12 : 0xd8953a, 0.09, 0.26, { x: x - 0.5 + k * 0.5, y: 0.95, z: -5.2 }, 8).cylinder(0xfff6e4, 0.09, 0.06, { x: x - 0.5 + k * 0.5, y: 1.21, z: -5.2 }, 8) } }
    for (let i = 0; i < 9; i++) { const p = plot(kit, 0.09 + i * 0.1, i % 2 ? 1 : -1, 5, 7.5); if (p) cottage(kit, p, 7 + rand() * 3, pick([0xf1eee6, 0xf1eee6, 0xe9d9b8, 0xd9c9d0])); yield }
    for (let i = 0; i < 26; i++) { // sheep, in fields with walls round them
      const p = plot(kit, 0.02 + i * 0.038, i % 2 ? 1 : -1, 6, 8.5); if (!p) continue
      const mark = pick([RED, BLUE, 0x37b78c]); for (let k = 0; k < 7; k++) { const a = k * 2.4, r = 1.2 + k * 0.62, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; sheep(solid.put({ x, z }, rand() * 6, land.y(x, z)), rand, mark) } yield
      for (const [u0, v0, u1, v1] of [[-6, 6, 6, 6], [6, -5, 6, 6], [-6, -5, -6, 6]]) for (let k = 0; k < 7; k++) { const t = (k + 0.5) / 7, u = u0 + (u1 - u0) * t, v = v0 + (v1 - v0) * t, x = p.x + Math.cos(p.yaw) * u + Math.sin(p.yaw) * v, z = p.z - Math.sin(p.yaw) * u + Math.cos(p.yaw) * v, long = Math.hypot(u1 - u0, v1 - v0) / 7 + 0.1; if (track.distance(x, z) > track.edge + 1.5) drystone(solid.put({ x, z }, p.yaw + (u0 === u1 ? 0 : Math.PI / 2), land.y(x, z) - 0.25), long, k + i) }
    }
    for (const at of [0.14, 0.52, 0.86]) { const p = plot(kit, at, 1, 1.2, 3); if (p) solid.put(p, p.yaw).box(RED, 1.05, 2.5, 1.05).box(0xf3ead6, 1.1, 0.26, 1.1, { y: 2.1 }).box(shade(RED, 1.1), 1.2, 0.16, 1.2, { y: 2.5 }).box(0x9fc4cc, 1.09, 1.5, 0.7, { y: 0.45 }) } // phone boxes
    for (let i = 0; i < 6; i++) { const p = plot(kit, 0.11 + i * 0.16, i % 2 ? -1 : 1, 1.4, 2.8); if (p) solid.put(p, p.yaw).box(IRON, 0.1, 2.4, 0.1).prism(RED, [[1.1, 0], [-0.55, 0.95], [-0.55, -0.95]], 0.08, { y: 2.6, rx: -Math.PI / 2 + 0.5, rz: Math.PI / 2 }).prism(0xffffff, [[0.76, 0], [-0.38, 0.65], [-0.38, -0.65]], 0.1, { y: 2.62, rx: -Math.PI / 2 + 0.5, rz: Math.PI / 2 }).blob(INK, 0.24, { y: 2.7, z: -0.12, sx: 1.4, sz: 0.3 }) } // mind them
    yield* scatter(kit, 6.8, 60, (x, z, gap) => {
      const what = rand(), y = land.y(x, z)
      if (what < 0.13 && gap > 6) tree(kit, x, z, 1.4 + rand() * 0.9, pick([0x66804c, 0x728a52, 0x5a7548]))
      else if (what < 0.38) { const b = kit.leaves.at(x, z, y), c = 0x6a7a42; for (let i = 0; i < 4; i++) b.blob(shade(c, 0.85 + rand() * 0.3), 0.6 + rand() * 0.3, { x: rand() * 2 - 1, z: rand() * 2 - 1, sy: 0.75 }); for (let i = 0; i < 9; i++) b.blob(0xf2c53c, 0.16, { x: rand() * 2.4 - 1.2, y: 0.4 + rand() * 0.4, z: rand() * 2.4 - 1.2 }, 0) } // gorse
      else if (what < 0.5) { const b = solid.at(x, z, y); for (let i = 0; i < 5; i++) b.blob(shade(0x9a6f9c, 0.8 + rand() * 0.35), 0.4, { x: rand() * 2, z: rand() * 2, sy: 0.6 }) } // heather
      else if (what < 0.58) solid.put({ x, z }, rand() * 6, y).blob(shade(0x9a9a94, 0.85 + rand() * 0.3), 0.6 + rand() * 0.8, { y: 0.15, sy: 0.7, sx: 1.3 })
      else if (what < 0.66 && gap > 5) sheep(solid.put({ x, z }, rand() * 6, y), rand, pick([RED, BLUE])) // got out
    })
  },
}
/** A length of wall with nothing holding it together but habit. */
export function drystone(b: Batch, long: number, k: number, h = 1, x = 0) {
  b.box(shade(0x8d8b82, 0.92 + (k * 7 % 5) * 0.035), 0.5, h, long, { x }); for (let i = 0; i < 4; i++) b.box(shade(0x9a988e, 0.8 + (k * 5 + i * 3) % 7 * 0.06), 0.56, 0.2, long * (0.24 + (k + i) % 3 * 0.08), { x, y: h * (0.08 + i % 3 * 0.3), z: ((k * 3 + i * 5) % 7 / 7 - 0.43) * long * 0.7 })
  for (let i = 0, n = Math.max(2, Math.round(long / 0.5)); i < n; i++) b.box(shade(0xa5a399, 0.86 + (k + i * 3) % 4 * 0.07), 0.44, 0.26, long / n * 0.8, { x, y: h - 0.02, z: (i + 0.5) * long / n - long / 2, rx: 0.16 })
}
function bicycle(b: Batch, c: number) {
  for (const z of [-0.5, 0.5]) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; b.box(INK, 0.05, 0.05, 0.22, { y: 0.33 + Math.sin(a) * 0.3, z: z + Math.cos(a) * 0.3, rx: -a + Math.PI / 2 }) }
  b.box(c, 0.05, 0.06, 0.66, { y: 0.62, z: 0.06, rx: -0.1 }).box(c, 0.05, 0.62, 0.06, { y: 0.28, z: -0.2, rx: -0.2 }).box(c, 0.05, 0.68, 0.06, { y: 0.3, z: 0.5, rx: -0.24 }).box(INK, 0.16, 0.07, 0.26, { y: 0.92, z: -0.3 }).box(INK, 0.56, 0.05, 0.06, { y: 0.98, z: 0.32 })
}
function cow(b: Batch, c: number, horns = 0.34) {
  const spot = c === 0xf3ead6 ? 0x2c2d33 : 0xf3ead6
  b.box(c, 0.9, 0.8, 1.8, { y: 0.7 }).box(shade(c, 0.9), 0.5, 0.5, 0.6, { y: 1.2, z: 1.15 }).box(shade(c, 0.7), 0.1, 0.7, 0.1, { y: 0.7, z: -0.95 }).box(spot, 0.5, 0.02, 0.7, { x: 0.12, y: 1.51, z: -0.2 }).box(spot, 0.92, 0.4, 0.5, { y: 0.9, z: 0.4 })
  pair(s => { pair(t => { b.box(shade(c, 0.75), 0.18, 0.75, 0.18, { x: s * 0.32, z: t * 0.66 }) }); if (horns) b.box(0xf3ead6, 0.1, horns, 0.1, { x: s * 0.3, y: 1.7, z: 1.1, rz: -s * 0.3 }) })
}
