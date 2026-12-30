import { clamp, KERB, wrap } from './Track.ts'
import type { Track } from './Track.ts'

export interface Ride { steer: number; throttle: number; brake: number; tuck: number }
export const COAST: Ride = { steer: 0, throttle: 0, brake: 0, tuck: 0 }

/** What every bike shares. */
export const BIKE = {
  halfWidth: 0.5, halfLength: 1.2,
  top: 43, // m/s
  accel: 20, // m/s² from rest, falling to nothing at top speed
  braking: 31,
  paddle: 3, // backwards, with both feet
  corner: 27, // the most the tyres turn the bike, leant right over (m/s²)
  lean: 3.6, // how quickly it tips over: 1 is from upright to right over in a second
  steer: 2.6, // the most it turns when it's crawling (rad/s)
  hill: 7, // how much a slope pulls (m/s²)
  /** How far over it has to be for the knee to touch, as a share of right over, and the slowest that works (m/s). */
  knee: { lean: 0.74, speed: 11 },
  /**
   * Flat on the tank there's less wind: `top` and `push` are what that's worth by itself. A knee on the ground fills the rider's
   * nerve by `fill` a second, and tucking in spends it, for `brave` and `shove` instead. A full bar lasts `lasts` seconds.
   * Tucked in, it only leans `lean` as far.
   */
  tuck: { top: 1.05, push: 3, brave: 1.15, shove: 13, lasts: 2.6, fill: 0.36, lean: 0.4 },
  /** Braking while leaning: it's free up to `free`, then the front tyre lets go, in 1 / `rate` seconds or so. */
  wash: { free: 0.3, rate: 3.2, back: 2.2 },
  /** Falling off: how long it takes (s), and how long nobody can touch you afterwards. */
  fall: { time: 1.7, ghost: 1.8 },
  /** The hole in the air behind another bike: how long it is (m), and how much faster it makes you. */
  tow: { reach: 20, top: 0.07, push: 4 },
}
export type Model = 'suki' | 'norman' | 'vera' | 'enzo'
export interface BikeDef { id: Model; name: string; note: string; colour: number; number: number; top: number; accel: number; corner: number; lean: number; /** How high its engine sings. */ pitch: number }
/** A little better at one thing each, as a share of the standard bike. */
export const BIKES: BikeDef[] = [
  { id: 'suki', name: 'Suki', note: 'Has wings. Would rather not say why', colour: 0xff7a66, number: 46, top: 1, accel: 1, corner: 1, lean: 1, pitch: 1.35 },
  { id: 'norman', name: 'Norman', note: 'Marks his territory, mostly with oil', colour: 0x2f7d55, number: 7, top: 0.97, accel: 1.12, corner: 1, lean: 0.95, pitch: 0.62 },
  { id: 'vera', name: 'Vera', note: 'A scooter. Nobody has told her', colour: 0x5cc4ea, number: 50, top: 0.955, accel: 1.04, corner: 1.07, lean: 1.4, pitch: 1.6 },
  { id: 'enzo', name: 'Enzo', note: 'Fast, loud and never on time', colour: 0xd8352c, number: 1, top: 1.045, accel: 0.94, corner: 0.98, lean: 0.92, pitch: 0.85 },
]

/** What the garage has in stock. Each bike comes in one of these, and so do the leathers. */
export const PAINTS: [name: string, colour: number][] = [
  ['Sunburn', 0xff7a66], ['Post box', 0xd8352c], ['Marmalade', 0xf08a2c], ['Custard', 0xffc23d],
  ['Racing green', 0x2f7d55], ['Clear sky', 0x5cc4ea], ['Council blue', 0x3f7fd0], ['Plum', 0x8d5bd1],
]

/** Why somebody fell off. */
export type Oops = 'brakes' | 'grass' | 'wall' | 'bike'

/**
 * An arcade motorbike. Steering tips it over, which takes a moment, and leaning is what turns it: right over is as hard as the tyres
 * can go. They can't do that and brake as well.
 */
export class Bike {
  readonly track: Track
  readonly def: BikeDef
  x = 0; y = 0; z = 0
  /** How much the road climbs, for each metre along. */
  slope = 0
  /** The way it's going, which is also the way it points. */
  yaw = 0
  v = 0
  /** On the track: how far round (m) and how far right of the middle (m). */
  s = 0; d = 0
  /** Angle from the road's direction. */
  angle = 0
  curve = 0
  /** From -1, right over to the left, to 1. */
  lean = 0
  steer = 0; throttle = 0
  braking = false
  /** How far down behind the screen the rider is, 0 to 1. */
  tucked = 0
  /** Tucked in, and spending nerve on it. */
  brave = false
  /** The nerve, 0 to 1. */
  nerve = 0
  /** Which knee is on the ground: 1 right, -1 left, 0 neither. `scraped` is for how long, all told (s). */
  knee = 0; scraped = 0
  /** How close the front tyre is to letting go: it has gone at 1. */
  wash = 0
  /** How long until the rider is back on (s), and which side it went down on. */
  down = 0; side = 1
  falls = 0
  oops?: Oops
  /** How long until anybody can touch it again (s). */
  ghost = 0
  /** How deep it is in the hole behind another bike, 0 to 1. The race works this out. */
  tow = 0
  /** How hard the back tyre is sliding, 0 to 1. */
  slide = 0
  /** Which kerb it's on: 1 right, -1 left, 0 neither. */
  kerb = 0
  grass = false
  /** Hardest knock since the game last read it (m/s). */
  hit = 0
  /** Share of the standard power: how rivals are made slower. */
  power = 1

  constructor(track: Track, def: BikeDef) { this.track = track; this.def = def }

  reset(s: number, d: number) {
    const p = this.track.beside(s, d)
    Object.assign(this, { x: p.x, z: p.z, yaw: p.yaw, v: 0, lean: 0, steer: 0, throttle: 0, tucked: 0, brave: false, knee: 0, wash: 0, down: 0, slide: 0, hit: 0, tow: 0, braking: false, s: this.track.lap(s) })
    this.settle()
  }
  get top() { return BIKE.top * this.def.top * this.power }
  /** What the tyres can do, right over (m/s²). */
  get grip() { return BIKE.corner * this.def.corner * this.track.def.grip }
  get held() { return this.grip * (this.grass ? 0.6 : 1) }
  /** The most it can turn at this speed (rad/s), right over. */
  get turning() { const speed = Math.abs(this.v); return Math.min(this.held / Math.max(speed, 1), BIKE.steer * clamp(speed / 4, 0, 1)) }
  /** How much of the bike reaches out sideways across the road (m). */
  private get reach() { return Math.abs(Math.cos(this.angle)) * BIKE.halfWidth + Math.abs(Math.sin(this.angle)) * BIKE.halfLength }

  step(dt: number, { steer, throttle, brake, tuck }: Ride) {
    this.ghost = Math.max(0, this.ghost - dt)
    if (this.down > 0) { this.tumble(dt); return }
    this.steer = steer; this.throttle = throttle; this.braking = brake > 0 && this.v > 0.5
    const { tuck: T, wash: W } = BIKE, over = Math.abs(this.lean), speed = Math.abs(this.v)

    // Behind the screen, or not.
    this.tucked += clamp((tuck > 0 && speed > 9 && !brake ? 1 : 0) - this.tucked, -6 * dt, 6 * dt)
    this.brave = this.tucked > 0.6 && this.nerve > 0
    if (this.brave) this.nerve = Math.max(0, this.nerve - dt / T.lasts)

    // Brakes and throttle.
    const top = this.top * (1 + ((this.brave ? T.brave : T.top) - 1) * this.tucked) * (this.grass ? 0.6 : 1) * (1 + BIKE.tow.top * this.tow)
    if (brake > 0) this.v = this.v > 0.3 ? Math.max(0, this.v - BIKE.braking * brake * (1 - 0.4 * over) * dt) : Math.max(-BIKE.paddle, this.v - 5 * dt)
    else if (throttle > 0) {
      const left = Math.max(0, 1 - (Math.max(0, this.v) / top) ** 2)
      const push = BIKE.accel * this.def.accel * (0.55 + 0.45 * this.power) * throttle * left * 1.3 + (this.brave ? T.shove : T.push) * this.tucked * left * 1.4 + BIKE.tow.push * this.tow * left
      this.v += (this.v < 0 ? BIKE.braking : push) * dt
    } else this.v -= Math.sign(this.v) * Math.min(speed, 5 * dt)
    if (this.v > top) this.v = Math.max(top, this.v - (this.grass ? 22 : 8) * dt)
    if (this.v > 1) this.v -= BIKE.hill * this.slope * dt

    // Tipping it over. It comes up quicker than it goes down, it's slower at speed, and the brakes stand it up a bit.
    const want = steer * (1 - (1 - T.lean) * this.tucked) * (1 - 0.25 * brake), up = Math.abs(want) < over || want * this.lean < 0
    const rate = BIKE.lean * this.def.lean * (up ? 1.5 : 1) * (1.15 - 0.35 * Math.min(1, speed / BIKE.top))
    this.lean += clamp(want - this.lean, -rate * dt, rate * dt)
    this.yaw = wrap(this.yaw - this.lean * this.turning * Math.sign(this.v || 1) * dt)
    this.v -= this.v * over ** 2 * 0.05 * dt // leaning scrubs off a little

    // A tyre can lean or brake. Grass doesn't like leaning at all.
    const ask = speed < 8 ? 0 : brake > 0 ? Math.max(0, over - W.free) * brake * W.rate : this.grass && speed > 14 ? Math.max(0, over - 0.45) * 2.4 : 0
    this.wash = ask > 0 ? this.wash + ask / this.track.def.grip * dt : Math.max(0, this.wash - W.back * dt)
    this.slide = Math.max(this.wash, this.braking && speed > 22 && brake > 0.7 ? 0.35 : 0)

    // Knee down.
    const knee = over > BIKE.knee.lean && this.v > BIKE.knee.speed && !this.grass && this.tucked < 0.3
    this.knee = knee ? Math.sign(this.lean) : 0
    if (knee) { this.scraped += dt; this.nerve = Math.min(1, this.nerve + T.fill * dt) }

    this.move(dt)
    if (this.wash >= 1) this.fall(brake > 0 ? 'brakes' : 'grass')
  }
  private move(dt: number) {
    this.x += Math.sin(this.yaw) * this.v * dt; this.z += Math.cos(this.yaw) * this.v * dt
    this.settle()
    this.barrier(dt)
    const side = Math.sign(this.d) || 1, out = Math.abs(this.d) + 0.1 - this.track.half, kerb = this.track.kerb(this.s, side)
    this.kerb = out > 0 && out < KERB && kerb ? side : 0
    this.grass = out > (kerb ? KERB : 0.2)
  }
  /** Off it comes. Whoever was on it is fine. */
  fall(oops: Oops) {
    if (this.down > 0) return
    Object.assign(this, { down: BIKE.fall.time, side: Math.sign(this.lean) || 1, oops, tucked: 0, brave: false, knee: 0, braking: false, throttle: 0, nerve: this.nerve * 0.5, wash: 0, tow: 0 })
    this.falls++
  }
  /** Sliding along beside the bike, and then getting back on it, near enough where it stopped. */
  private tumble(dt: number) {
    this.down -= dt
    this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 19 * dt); this.slide = this.v > 4 ? 0.7 : 0
    this.move(dt)
    if (this.down > 0) return
    const room = this.track.half - 1
    this.reset(this.s, clamp(this.d, -room, room)); this.v = 5; this.ghost = BIKE.fall.ghost
  }

  /** Works out where on the track the bike is. */
  settle() {
    const at = this.track.locate(this.x, this.z, this.s)
    this.s = at.s; this.d = at.d; this.y = at.frame.y; this.slope = at.frame.slope; this.curve = at.frame.curve; this.angle = wrap(this.yaw - at.frame.yaw)
  }
  /** Keeps the whole bike inside the barriers. A graze costs little, and head-on you're off. */
  private barrier(dt: number) {
    const limit = this.track.edgeAt(this.s) - this.reach
    if (Math.abs(this.d) <= limit) return
    const side = Math.sign(this.d), road = wrap(this.yaw - this.angle), rx = -Math.cos(road), rz = Math.sin(road), over = Math.abs(this.d) - limit
    this.x -= rx * side * over; this.z -= rz * side * over; this.d = side * limit
    let vx = Math.sin(this.yaw) * this.v, vz = Math.cos(this.yaw) * this.v
    const into = (vx * rx + vz * rz) * side
    if (into > 0) {
      this.hit = Math.max(this.hit, into)
      vx -= rx * side * into * 1.2; vz -= rz * side * into * 1.2
      this.head(vx, vz)
      this.v *= 1 - Math.min(0.35, into * 0.02)
    }
    this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 12 * dt) // scraping along it
    if (into > 10 && !this.ghost) { this.fall('wall'); return }
    // Swing round towards the road.
    const along = Math.cos(this.angle) < 0 ? Math.PI : 0, turn = wrap(along - this.angle) * Math.min(1, 5 * dt)
    this.yaw = wrap(this.yaw + turn); this.angle = wrap(this.angle + turn)
  }
  /** Sets the speed and direction from a velocity, keeping backwards as backwards. */
  private head(vx: number, vz: number) {
    const back = vx * Math.sin(this.yaw) + vz * Math.cos(this.yaw) < 0 ? -1 : 1
    this.v = Math.hypot(vx, vz) * back
    if (Math.abs(this.v) > 0.5) this.yaw = Math.atan2(vx * back, vz * back)
  }
  get velocity(): [number, number] { return [Math.sin(this.yaw) * this.v, Math.cos(this.yaw) * this.v] }
  /** A bump from another bike: moved apart by (px, pz), and its velocity changed by (dx, dz). A hard one has you off, if it was `mine`: whoever was in front did nothing wrong. */
  knock(px: number, pz: number, dx: number, dz: number, mine: boolean) {
    const [vx, vz] = this.velocity, hard = Math.hypot(dx, dz)
    this.x += px; this.z += pz
    this.hit = Math.max(this.hit, hard)
    this.head(vx + dx, vz + dz)
    this.settle(); this.barrier(0)
    if (mine && hard > 7) this.fall('bike')
  }
}
