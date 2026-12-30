import { BIKE } from './Bike.ts'
import type { Bike, Ride } from './Bike.ts'
import { clamp, wrap } from './Track.ts'
import type { RacingLine } from './Track.ts'

const WIDE = BIKE.halfWidth * 2, LONG = BIKE.halfLength * 2
/** How the rivals ride: how far ahead they aim (m, and s), and how much of the grip and brakes they plan on. */
const STYLE = { reach: 3.5, look: 0.35, grip: 0.86, brakes: 0.66 }

/** The fastest round a curve of 1 / radius with this much grip. */
export const fastest = (grip: number, curve: number) => curve > 1e-4 ? Math.min(90, Math.sqrt(grip / curve)) : 90

/** Rides one bike round the racing line: brakes before the corners, pulls out to pass, and tucks in down the straights. */
export class Driver {
  readonly bike: Bike
  private line: RacingLine
  /** The fastest it should go at each point, so that there's always room to brake. */
  private limits: Float32Array
  /** 0 keeps out of the way, 1 doesn't move over for anyone. */
  nerve = 0.5
  /** Multiplies its speed in the corners. */
  pace = 1
  private aside = 0

  constructor(bike: Bike, line: RacingLine) {
    this.bike = bike; this.line = line
    const n = line.curve.length, { step } = line.track
    this.limits = line.curve.map(k => fastest(bike.grip * STYLE.grip, k))
    for (let i = 2 * n - 1; i >= 0; i--) this.limits[i % n] = Math.min(this.limits[i % n], Math.sqrt(this.limits[(i + 1) % n] ** 2 + 2 * BIKE.braking * STYLE.brakes * step))
  }
  /** The slowest it will have to be going within `ahead` metres. */
  private slowest(ahead: number) { let v = 90; for (let d = 0; d < ahead; d += 4) v = Math.min(v, this.limits[this.line.track.index(this.bike.s + d)]); return v }

  drive(dt: number, others: readonly Bike[]): Ride {
    const { bike, line } = this, { track } = line, aim = bike.s + STYLE.reach + Math.max(0, bike.v) * STYLE.look, { half } = track, room = half - BIKE.halfWidth
    const want = line.offset[track.index(aim)]
    let limit = this.limits[track.index(bike.s + bike.v * 0.06)] * this.pace, shift = 0
    // Pull out to pass a slower bike ahead, or anyone on the floor.
    for (const o of others) {
      if (o === bike || o.ghost > 0) continue
      const gap = track.gap(bike.s, o.s)
      if (gap <= 0 || gap > 8 + Math.max(0, bike.v - o.v) * 1.3 || o.v > bike.v + 2) continue
      if (Math.abs(o.d - (want + shift)) < WIDE + 0.4) {
        const side = o.d > 1.5 ? -1 : o.d < -1.5 ? 1 : bike.d >= o.d ? 1 : -1
        shift = clamp(o.d + side * (WIDE + 0.75), -room, room) - want
      }
      if (gap < LONG + 1.4 && Math.abs(o.d - bike.d) < WIDE - 0.1 && !o.down) limit = Math.min(limit, Math.max(5, o.v * (0.97 + this.nerve * 0.03)))
    }
    this.aside += clamp(shift - this.aside, -7 * dt, 7 * dt)
    let target = clamp(want + this.aside, -half, half)
    // Leave room for a bike alongside: a polite rider a lot, and a rude one an elbow.
    const space = WIDE + 0.6 - this.nerve * 0.45
    for (const o of others) if (o !== bike && !o.down && Math.abs(track.gap(bike.s, o.s)) < LONG + 0.3) target = o.d > bike.d ? Math.min(target, o.d - space) : Math.max(target, o.d + space)
    target = clamp(target, -half, half)

    // Lean just enough for a circle through the place it's aiming at.
    const p = track.beside(aim, target), dx = p.x - bike.x, dz = p.z - bike.z, bend = 2 * Math.sin(clamp(wrap(Math.atan2(dx, dz) - bike.yaw), -1.5, 1.5)) / Math.max(2, Math.hypot(dx, dz))
    const steer = clamp(-bend * Math.max(bike.v, 3) / Math.max(bike.turning, 0.2), -1, 1), lean = Math.abs(bike.lean)
    if (Math.abs(steer - bike.lean) > 0.5) limit *= 0.92 // still tipping it over, so it needs more room
    const over = bike.v - limit, clear = this.slowest(12 + bike.v * 0.75) > bike.v + 3
    return {
      steer, throttle: over < 0 ? clamp(0.35 - over * 0.5, 0, 1) : 0,
      brake: over > 1 && bike.wash < 0.45 ? clamp(over * 0.24, 0.15, 1) * clamp(1.5 - lean * 1.6, 0, 1) : 0,
      tuck: clear && over < -1.5 && Math.abs(steer) < 0.34 && lean < 0.34 && bike.v > 16 ? 1 : 0,
    }
  }
}
