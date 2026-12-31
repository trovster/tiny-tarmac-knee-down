import { BIKE, Bike, BIKES, COAST } from './Bike.ts'
import type { BikeDef, Ride } from './Bike.ts'
import { Driver } from './Driver.ts'
import { racingLine } from './Track.ts'
import type { Track } from './Track.ts'

export type Manners = 'polite' | 'pushy' | 'rude'
/** `power` is a rival's engine, and `pace` its speed in the corners, both as a share of what the player's bike can do. */
export const MANNERS: { id: Manners; name: string; power: number; pace: number; nerve: number; waits: number }[] = [
  { id: 'polite', name: 'Polite', power: 0.78, pace: 0.78, nerve: 0, waits: 0.2 },
  { id: 'pushy', name: 'Pushy', power: 0.905, pace: 0.905, nerve: 0.5, waits: 0.06 },
  { id: 'rude', name: 'Rude', power: 0.95, pace: 0.945, nerve: 1, waits: 0 },
]
/** The regulars, from the front of the grid to the back. */
export const RIVALS = [
  { name: 'Marjorie', bike: 0, colour: 0x8d5bd1, number: 21 }, { name: 'Tunde', bike: 3, colour: 0xf27fb2, number: 8 }, { name: 'Clive', bike: 1, colour: 0xf2ead8, number: 42 },
  { name: 'Priya', bike: 2, colour: 0xf08a2c, number: 13 }, { name: 'Baz', bike: 0, colour: 0x3f7fd0, number: 99 },
]
/** What a rival has instead when the player has picked the same. */
const SPARE = { colour: 0x5d6b7d, number: 1 }
const COUNTDOWN = 3.6

export class Racer {
  readonly name: string
  readonly colour: number
  readonly number: number
  readonly bike: Bike
  readonly driver: Driver
  /** Distance raced past the start line (m): negative on the grid. */
  distance = 0
  laps: number[] = []
  /** When it finished (s), or 0. */
  finish = 0
  /** For getting unstuck: the furthest it has been, and for how long it has got no further. */
  best = -Infinity; stalled = 0
  constructor(name: string, colour: number, number: number, bike: Bike, driver: Driver) { this.name = name; this.colour = colour; this.number = number; this.bike = bike; this.driver = driver }
}
export interface Options { manners: number; bike?: BikeDef; colour?: number; number?: number; /** The computer drives the player's bike as well: the title screen and the tests. */ auto?: boolean; laps?: number }

export class Race {
  readonly track: Track
  readonly racers: Racer[]
  readonly manners: number
  readonly laps: number
  readonly auto: boolean
  countdown = COUNTDOWN
  time = 0

  constructor(track: Track, { manners, bike = BIKES[0], colour: paint = bike.colour, number: own = bike.number, auto = false, laps }: Options) {
    this.track = track; this.manners = manners; this.auto = auto; this.laps = laps ?? track.def.laps
    const line = racingLine(track)
    const { power, pace, nerve } = MANNERS[manners]
    this.racers = [{ name: 'You', colour: paint, number: own, def: bike }, ...RIVALS.map(r => ({ name: r.name, colour: r.colour === paint ? SPARE.colour : r.colour, number: r.number === own ? SPARE.number : r.number, def: BIKES[r.bike] }))].map(({ name, colour, number, def }, i) => {
      const c = new Bike(track, def), driver = new Driver(c, line), racer = new Racer(name, colour, number, c, driver)
      if (i) { // the front of the grid is a little quicker than the back, which spreads them out
        const skill = 1.012 - 0.012 * (i - 1)
        c.power = power * skill; driver.pace = pace * skill; driver.nerve = nerve
      }
      const at = grid(i ? i - 1 : RIVALS.length)
      c.reset(at.s, at.d); racer.distance = at.s
      return racer
    })
  }
  get player() { return this.racers[0] }
  /** Which lap the player is on, from 1. */
  get lap() { return Math.min(this.laps, this.player.laps.length + 1) }
  get lapTime() { return this.time - this.player.laps.reduce((a, b) => a + b, 0) }
  get bestLap() { return this.player.laps.length ? Math.min(...this.player.laps) : 0 }
  /** Everyone in race order. */
  get order() { return [...this.racers].sort((a, b) => (a.finish || Infinity) - (b.finish || Infinity) || b.distance - a.distance) }
  get place() { return this.order.indexOf(this.player) + 1 }

  /** Puts a bike back in the middle of the road, pointing the right way. */
  recover(racer = this.player) {
    const { bike } = racer, busy = (d: number) => this.racers.some(r => r !== racer && Math.abs(this.track.gap(bike.s, r.bike.s)) < 4 && Math.abs(r.bike.d - d) < 1.6)
    bike.reset(bike.s, [0, -2, 2].find(d => !busy(d)) ?? 0)
    racer.stalled = 0
  }

  step(dt: number, input: Ride = COAST) {
    if (this.countdown > 0) { this.countdown = Math.max(0, this.countdown - dt); return }
    this.time += dt
    const bikes = this.racers.map(r => r.bike), { power, waits } = MANNERS[this.manners]
    this.racers.forEach((r, i) => {
      if (i && waits && !this.auto) { // a kind rival a long way ahead eases off
        const ahead = Math.max(0, Math.min(1, (r.distance - this.player.distance - 15) / 70))
        r.bike.power = power * (1.012 - 0.012 * (i - 1)) * (1 - waits * ahead)
      }
      const auto = i > 0 || this.auto || r.finish > 0, drive = auto ? r.driver.drive(dt, bikes) : input
      if (r.finish) { drive.throttle *= 0.5; drive.boost = 0 }
      this.air(r.bike, bikes, dt)
      const before = r.bike.s
      r.bike.step(dt, drive)
      this.count(r, before)
      if (!auto) return
      if (r.distance > r.best + 1) { r.best = r.distance; r.stalled = 0 } else if ((r.stalled += dt) > 2.5) this.recover(r)
    })
    this.bump()
  }
  private count(r: Racer, before: number) {
    r.distance += this.track.gap(before, r.bike.s)
    if (r.finish || r.distance < (r.laps.length + 1) * this.track.length) return
    r.laps.push(this.time - r.laps.reduce((a, b) => a + b, 0))
    if (r.laps.length >= this.laps) r.finish = this.time
  }
  /** Right behind another bike the air is thin, and it pulls you along. */
  private air(bike: Bike, bikes: Bike[], dt: number) {
    let tow = 0
    for (const o of bikes) {
      const gap = o === bike ? 0 : this.track.gap(bike.s, o.s)
      if (gap > BIKE.halfLength && !o.down && gap < BIKE.tow.reach && o.v > 20 && bike.v > 20) tow = Math.max(tow, Math.min(1, (BIKE.tow.reach - gap) / 11) * Math.max(0, 1 - Math.abs(o.d - bike.d) / 1.3))
    }
    bike.tow += (tow - bike.tow) * Math.min(1, dt * (tow > bike.tow ? 3 : 2))
  }
  /** Each bike is two circles, nose and tail. */
  private bump() {
    const end = BIKE.halfLength - BIKE.halfWidth, r = BIKE.halfWidth
    for (let i = 1; i < this.racers.length; i++) for (let j = 0; j < i; j++) {
      const a = this.racers[i].bike, b = this.racers[j].bike
      if (Math.abs(a.x - b.x) > 2.6 || Math.abs(a.z - b.z) > 2.6 || Math.abs(a.y - b.y) > 2 || a.ghost || b.ghost || a.down || b.down) continue
      let deep = 0, nx = 0, nz = 0
      for (const p of [-end, end]) for (const q of [-end, end]) {
        const dx = a.x + Math.sin(a.yaw) * p - b.x - Math.sin(b.yaw) * q, dz = a.z + Math.cos(a.yaw) * p - b.z - Math.cos(b.yaw) * q, gap = Math.hypot(dx, dz) || 1e-6
        if (2 * r - gap > deep) { deep = 2 * r - gap; nx = dx / gap; nz = dz / gap }
      }
      if (!deep) continue
      const before = [a.s, b.s], [ax, az] = a.velocity, [bx, bz] = b.velocity, closing = Math.max(0, (bx - ax) * nx + (bz - az) * nz) * 0.62
      const rear = this.track.gap(a.s, b.s) > 0 // a is behind
      a.knock(nx * deep / 2, nz * deep / 2, nx * closing, nz * closing, rear); b.knock(-nx * deep / 2, -nz * deep / 2, -nx * closing, -nz * closing, !rear)
      this.count(this.racers[i], before[0]); this.count(this.racers[j], before[1])
    }
  }
}
/** Threes, staggered, behind the line. Slot 0 is the front. */
export const grid = (slot: number) => ({ s: -3.4 - Math.floor(slot / 3) * 5.4 - (slot % 3) * 1.5, d: (slot % 3 - 1) * 3 })

/** Winning earns the star for that difficulty and every easier one. */
export const starsFor = (place: number, manners: number) => MANNERS.map((_, i) => place === 1 && i <= manners)
export const ordinal = (n: number) => n + (['', 'st', 'nd', 'rd'][n] ?? 'th')
