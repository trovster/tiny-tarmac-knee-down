import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, Group, LatheGeometry, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, MeshPhongMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ELBOW, facing, FOOT, HAND, HEAD, HIP, joints, KNEE, Ragdoll, SHOULDER } from './Ragdoll'
import { roundel } from './roundel'
import { Batch, flat, shade } from './Shapes'
import type { Colour, Place } from './Shapes'
import { BIKE } from './game/Bike'
import type { Bike, BikeDef, Model } from './game/Bike'

const DARK = 0x26272d, BLACK = 0x15161a, CHROME = 0xd3d8dd, STEEL = 0x8f959d, CREAM = 0xf3ead6, WHITE = 0xffffff, SMOKE = 0x223240, LEATHER = 0x6b4630, CARBON = 0x2a2b31, GOLD = 0xd8a13a
const BODY = 0xffffff // in the painted parts, white is whatever colour the bike is
/** How far over right over is (radians). */
const OVER = 0.98

type V = [x: number, y: number, z: number]
type Keys = number | [at: number, value: number][]
type Line = (at: number) => number
const pair = (f: (side: number) => void) => { f(-1); f(1) }
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const steps = (a: number, b: number, n: number) => Array.from({ length: n + 1 }, (_, i) => mix(a, b, i / n))
/** A smooth line through some points that never overshoots them. */
function line(keys: Keys): Line {
  if (typeof keys === 'number') return () => keys
  const n = keys.length, d = keys.slice(1).map(([x, y], i) => (y - keys[i][1]) / (x - keys[i][0]))
  const m = keys.map((_, i) => i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]))
  return at => {
    if (at <= keys[0][0]) return keys[0][1]
    if (at >= keys[n - 1][0]) return keys[n - 1][1]
    const i = keys.findIndex(([x]) => x > at) - 1, w = keys[i + 1][0] - keys[i][0], t = (at - keys[i][0]) / w, u = 1 - t
    return keys[i][1] * (1 + 2 * t) * u * u + m[i] * w * t * u * u + keys[i + 1][1] * t * t * (3 - 2 * t) - m[i + 1] * w * t * t * u
  }
}

/** One slice of a simple shape: where its middle is, half its width and height, and how square it is. */
interface Slice { z: number; x?: number; y: number; w: number; h: number; p?: number }

/** Everything that goes into a bike, sorted by what it is made of. */
class Kit {
  /** Painted, matt, shiny, and see-through. */
  paint = new Batch(); trim = new Batch(); shine = new Batch(); glass = new Batch()
  head = new Batch(); tail = new Batch()
  badges: { p: number[]; uv: number[] } = { p: [], uv: [] }

  /** A smooth shape through some slices, closed at both ends. `both` makes one on each side of the bike. */
  loft(b: Batch, colour: Colour, slices: Slice[], both = false, n = 22) {
    const keys = (f: (s: Slice) => number) => line(slices.map(s => [s.z, f(s)])), x = keys(s => s.x ?? 0), y = keys(s => s.y), w = keys(s => s.w), h = keys(s => s.h), p = keys(s => s.p ?? 2)
    const z0 = slices[0].z, z1 = slices[slices.length - 1].z, count = Math.max(6, Math.ceil((z1 - z0) / 0.045))
    const rings = steps(z0, z1, count).map(z => Array.from({ length: n }, (_, i): V => { const a = i / n * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), e = 2 / p(z); return [x(z) + Math.sign(c) * Math.abs(c) ** e * w(z), y(z) + Math.sign(s) * Math.abs(s) ** e * h(z), z] }))
    const middle = (r: V[]): V => [r.reduce((t, q) => t + q[0], 0) / n, r.reduce((t, q) => t + q[1], 0) / n, r[0][2]], out: number[] = [], tri = (q: V, r: V, s: V) => { out.push(...q, ...r, ...s); if (both) out.push(-q[0], q[1], q[2], -s[0], s[1], s[2], -r[0], r[1], r[2]) }
    const a = middle(rings[0]), c = middle(rings[count])
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(a, rings[0][j], rings[0][i]); tri(c, rings[count][i], rings[count][j]); for (let k = 0; k < count; k++) { tri(rings[k][i], rings[k][j], rings[k + 1][j]); tri(rings[k][i], rings[k + 1][j], rings[k + 1][i]) } }
    b.add(solid(out), colour); return this
  }
  /** A flat plate standing up along the bike, on both sides, through [z, y] corners. */
  plate(b: Batch, colour: Colour, x: number, thick: number, corners: [number, number][]) {
    const out: number[] = [], n = corners.length, area = corners.reduce((t, [z, y], i) => { const [u, v] = corners[(i + 1) % n]; return t + z * v - u * y }, 0), c = area < 0 ? corners : [...corners].reverse()
    for (const s of [-1, 1]) {
      const at = ([z, y]: [number, number], o: number): V => [s * x + o * thick / 2, y, z]
      for (let i = 1; i < n - 1; i++) { out.push(...at(c[0], 1), ...at(c[i], 1), ...at(c[i + 1], 1)); out.push(...at(c[0], -1), ...at(c[i + 1], -1), ...at(c[i], -1)) }
      for (let i = 0; i < n; i++) { const p = c[i], q = c[(i + 1) % n]; out.push(...at(p, 1), ...at(p, -1), ...at(q, -1), ...at(p, 1), ...at(q, -1), ...at(q, 1)) }
    }
    b.add(solid(out), colour); return this
  }
  /** A bent pipe through some points. */
  pipe(b: Batch, colour: Colour, path: V[], r: number) { b.add(new TubeGeometry(new CatmullRomCurve3(path.map(p => new Vector3(...p))), path.length * 7, r, 10), colour); return this }
  /** A box with soft edges. Its `y` is the middle, unlike Batch's boxes. */
  soft(b: Batch, colour: Colour, w: number, h: number, d: number, place: Place = {}, r = Math.min(w, h, d) * 0.32) { b.add(new RoundedBoxGeometry(w, h, d, 2, r), colour, place); return this }
  ring(b: Batch, colour: Colour, r: number, thick: number, place: Place = {}) { b.add(new TorusGeometry(r, thick, 8, 22), colour, place); return this }
  ball(b: Batch, colour: Colour, r: number, place: Place = {}) { b.add(new SphereGeometry(r, 18, 12), colour, place); return this }
  rod(a: V, b: V, r: number, to = this.shine, colour: Colour = CHROME) {
    const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], flat = Math.hypot(x, z)
    to.add(new CylinderGeometry(r, r, Math.hypot(flat, y), 8).translate(0, Math.hypot(flat, y) / 2, 0), colour, { x: a[0], y: a[1], z: a[2], ry: Math.atan2(x, z), rx: Math.atan2(flat, y) }); return this
  }
  /** A white circle for the number, on a plate of its own that faces `n`, with `up` at the top. */
  plaque(at: V, n: V, up: V, r: number) {
    const c = new Vector3(...at), N = new Vector3(...n).normalize(), R = new Vector3(...up).cross(N).normalize(), U = N.clone().cross(R), { p, uv } = this.badges
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.push(...c.clone().addScaledVector(R, a * r).addScaledVector(U, b * r).addScaledVector(N, 0.006).toArray()); uv.push((a + 1) / 2, (b + 1) / 2) }
    const back = c.clone().addScaledVector(N, -0.03).toArray() as V
    return this.rod(back, at, r * 1.12, this.paint, BODY)
  }
  /** Both forks of an axle, or a swinging arm. */
  legs(from: V, to: V, r: number, b = this.shine, colour: Colour = CHROME) { pair(s => this.rod([s * from[0], from[1], from[2]], [s * to[0], to[1], to[2]], r, b, colour)); return this }
}
const solid = (p: number[]) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); return g }

/** The wheels, how far back and forward they are, and where the rider goes: `hip` and `bar` and `peg`, and how far forward they lean when they're sitting up. */
interface Stance { back: number; front: number; rear: [r: number, w: number]; fore: [r: number, w: number]; kind: 'cast' | 'wire' | 'plain'; colour: number; hip: [y: number, z: number]; bar: V; peg: V; sit: number; flat: number; exhaust: V }
const STANCES: Record<Model, Stance> = {
  suki: { back: -0.8, front: 0.82, rear: [0.37, 0.24], fore: [0.36, 0.16], kind: 'cast', colour: 0x34353d, hip: [1.02, -0.4], bar: [0.31, 0.96, 0.44], peg: [0.19, 0.44, -0.26], sit: 0.72, flat: 1.3, exhaust: [-0.21, 0.36, -0.62] },
  norman: { back: -0.8, front: 0.84, rear: [0.38, 0.15], fore: [0.38, 0.13], kind: 'wire', colour: CHROME, hip: [0.96, -0.42], bar: [0.33, 0.95, 0.44], peg: [0.2, 0.42, -0.24], sit: 0.62, flat: 1.3, exhaust: [-0.2, 0.33, -1.0] },
  vera: { back: -0.66, front: 0.76, rear: [0.27, 0.17], fore: [0.27, 0.15], kind: 'plain', colour: CREAM, hip: [0.94, -0.38], bar: [0.32, 1.06, 0.4], peg: [0.15, 0.36, 0.2], sit: 0.34, flat: 1.12, exhaust: [-0.24, 0.24, -0.84] },
  enzo: { back: -0.78, front: 0.82, rear: [0.37, 0.24], fore: [0.36, 0.16], kind: 'cast', colour: GOLD, hip: [1.03, -0.42], bar: [0.3, 0.95, 0.44], peg: [0.19, 0.45, -0.28], sit: 0.76, flat: 1.32, exhaust: [-0.09, 1.02, -1.06] },
}

/** Each is built in two parts: the bike, and what turns with the handlebars, measured from the front axle. */
const BODIES: Record<Model, (k: Kit, f: Kit) => void> = {
  /** This year's: all wings, and a face like an insult. */
  suki(k, f) {
    k.loft(k.paint, BODY, [{ z: 0.08, y: 0.96, w: 0.19, h: 0.1, p: 2.6 }, { z: 0.4, y: 0.93, w: 0.25, h: 0.18, p: 2.8 }, { z: 0.72, y: 0.9, w: 0.19, h: 0.13, p: 2.6 }, { z: 0.98, y: 0.86, w: 0.07, h: 0.045 }]) // the nose
    k.loft(k.paint, BODY, [{ z: -0.42, y: 0.32, w: 0.09, h: 0.07, p: 3 }, { z: -0.1, y: 0.4, w: 0.2, h: 0.17, p: 3 }, { z: 0.22, y: 0.55, w: 0.235, h: 0.29, p: 3 }, { z: 0.46, y: 0.7, w: 0.21, h: 0.2, p: 3 }]) // the belly
    k.loft(k.paint, BODY, [{ z: -0.24, y: 0.94, w: 0.09, h: 0.07 }, { z: -0.04, y: 1.0, w: 0.18, h: 0.13, p: 2.4 }, { z: 0.2, y: 1.01, w: 0.19, h: 0.13, p: 2.4 }, { z: 0.36, y: 0.97, w: 0.12, h: 0.08 }]) // the tank
    k.loft(k.paint, BODY, [{ z: -1.08, y: 1.16, w: 0.03, h: 0.02 }, { z: -0.84, y: 1.1, w: 0.12, h: 0.055, p: 2.6 }, { z: -0.6, y: 1.0, w: 0.15, h: 0.07, p: 2.6 }, { z: -0.22, y: 0.9, w: 0.12, h: 0.07 }]) // the tail
    k.soft(k.trim, BLACK, 0.26, 0.06, 0.4, { y: 1.0, z: -0.42, rx: 0.12 }, 0.028).soft(k.trim, BLACK, 0.2, 0.12, 0.05, { y: 1.12, z: -0.68, rx: -0.4 }, 0.02)
    // An engine, mostly behind plastic, and the frame round it.
    k.soft(k.trim, 0x3a3b43, 0.32, 0.34, 0.42, { y: 0.55, z: -0.12 }, 0.04).soft(k.trim, 0x5b6068, 0.38, 0.2, 0.2, { y: 0.5, z: -0.24 }, 0.05).legs([0.15, 0.9, 0.36], [0.17, 0.56, -0.34], 0.045, k.trim, 0x4a4b54).legs([0.15, 0.52, -0.34], [0.13, 0.37, -0.8], 0.042, k.trim, 0x5b5d68).legs([0.1, 0.92, -0.24], [0.08, 1.02, -0.7], 0.022, k.trim, CARBON)
    k.pipe(k.shine, 0x9a8672, [[0, 0.34, 0.14], [-0.1, 0.27, -0.16], [-0.18, 0.3, -0.4]], 0.045).pipe(k.shine, 0x8f959d, [[-0.18, 0.3, -0.36], [-0.21, 0.35, -0.52], [-0.21, 0.36, -0.62]], 0.062)
    pair(s => { // wings, vents and stripes
      k.soft(k.paint, BODY, 0.2, 0.018, 0.13, { x: s * 0.29, y: 0.86, z: 0.68, rz: s * -0.28, rx: 0.2 }, 0.008).soft(k.paint, BODY, 0.016, 0.13, 0.13, { x: s * 0.385, y: 0.89, z: 0.68, rx: 0.2 }, 0.007).soft(k.paint, BODY, 0.16, 0.016, 0.1, { x: s * 0.29, y: 0.73, z: 0.6, rz: s * -0.15, rx: 0.2 }, 0.007)
      for (let i = 0; i < 3; i++) k.soft(k.trim, BLACK, 0.02, 0.022, 0.15, { x: s * 0.234, y: 0.6 - i * 0.05, z: 0.18 - i * 0.05, rx: 0.5 }, 0.008)
      k.soft(k.head, WHITE, 0.09, 0.022, 0.03, { x: s * 0.075, y: 0.89, z: 0.93, ry: s * 0.5, rz: s * 0.35 }, 0.01).soft(k.trim, BLACK, 0.1, 0.05, 0.03, { x: s * 0.085, y: 0.875, z: 0.905, ry: s * 0.5, rz: s * 0.35 }, 0.012)
      k.soft(k.shine, WHITE, 0.012, 0.045, 0.4, { x: s * 0.236, y: 0.72, z: 0.32, rx: 0.3 }, 0.005)
      k.rod([s * 0.13, 0.46, -0.26], [s * 0.27, 0.43, -0.26], 0.016, k.trim, STEEL)
    })
    k.loft(k.glass, SMOKE, [{ z: 0.28, y: 1.06, w: 0.15, h: 0.13 }, { z: 0.5, y: 1.05, w: 0.15, h: 0.11 }, { z: 0.72, y: 0.99, w: 0.1, h: 0.05 }, { z: 0.82, y: 0.95, w: 0.05, h: 0.02 }]).soft(k.tail, WHITE, 0.12, 0.025, 0.03, { y: 1.13, z: -1.0 }, 0.01)
    k.plaque([0, 0.985, 0.86], [0, 1, 0.75], [0, 0.7, -1], 0.075); pair(s => k.plaque([s * 0.246, 0.52, 0.2], [s, 0.05, 0], [0, 1, 0], 0.115))
    f.legs([0.12, 0, 0], [0.1, 0.62, -0.33], 0.034, f.shine, GOLD).legs([0.12, 0.02, -0.02], [0.12, 0.2, -0.12], 0.042, f.trim, DARK).loft(f.paint, BODY, [{ z: -0.32, y: 0.24, w: 0.09, h: 0.03 }, { z: -0.12, y: 0.385, w: 0.1, h: 0.022, p: 3 }, { z: 0.1, y: 0.39, w: 0.095, h: 0.02, p: 3 }, { z: 0.3, y: 0.27, w: 0.05, h: 0.015 }])
    pair(s => f.rod([s * 0.1, 0.6, -0.34], [s * 0.34, 0.59, -0.39], 0.018, f.trim, BLACK).rod([s * 0.22, 0.59, -0.37], [s * 0.35, 0.59, -0.39], 0.026, f.trim, 0x3a3b43).soft(f.shine, STEEL, 0.05, 0.12, 0.08, { x: s * 0.12, y: 0.13, z: -0.17 }, 0.02))
  },
  /** Built in a shed, for getting from one café to the next. */
  norman(k, f) {
    k.loft(k.paint, BODY, [{ z: -0.24, y: 0.89, w: 0.08, h: 0.06 }, { z: -0.08, y: 0.93, w: 0.15, h: 0.12, p: 2.4 }, { z: 0.2, y: 0.96, w: 0.18, h: 0.13, p: 2.4 }, { z: 0.4, y: 0.96, w: 0.11, h: 0.08 }]) // a long, round tank
    k.loft(k.paint, BODY, [{ z: -1.04, y: 1.0, w: 0.05, h: 0.05 }, { z: -0.94, y: 1.01, w: 0.13, h: 0.09 }, { z: -0.78, y: 0.96, w: 0.15, h: 0.08 }, { z: -0.66, y: 0.92, w: 0.14, h: 0.05 }]).soft(k.trim, LEATHER, 0.27, 0.08, 0.5, { y: 0.92, z: -0.46 }, 0.038)
    for (let i = 0; i < 4; i++) k.soft(k.trim, shade(LEATHER, 0.7), 0.275, 0.02, 0.012, { y: 0.956, z: -0.3 - i * 0.1 }, 0.004)
    pair(s => { k.soft(k.shine, CREAM, 0.01, 0.12, 0.34, { x: s * 0.176, y: 0.95, z: 0.14 }, 0.004); k.shine.add(new CylinderGeometry(0.045, 0.045, 0.012, 16), GOLD, { x: s * 0.184, y: 0.96, z: 0.16, rz: Math.PI / 2 }) })
    k.shine.add(new CylinderGeometry(0.038, 0.042, 0.03, 16), CHROME, { y: 1.09, z: 0.14 })
    // One big cylinder, with fins, and a gearbox like a pie.
    k.soft(k.shine, 0x9aa0a8, 0.2, 0.3, 0.3, { y: 0.44, z: 0.06 }, 0.08); for (let i = 0; i < 8; i++) k.soft(k.trim, i % 2 ? 0x8d9299 : 0xa7acb3, 0.27 - Math.abs(i - 4) * 0.006, 0.018, 0.27, { y: 0.58 + i * 0.034, z: 0.12 - i * 0.004 }, 0.008)
    k.soft(k.shine, STEEL, 0.17, 0.08, 0.2, { y: 0.86, z: 0.09 }, 0.03); pair(s => k.shine.add(new CylinderGeometry(0.13, 0.14, 0.04, 24), CHROME, { x: s * 0.13, y: 0.43, z: 0.05, rz: s * -Math.PI / 2 }).add(new CylinderGeometry(0.1, 0.12, 0.05, 24), 0xb9bec5, { x: s * 0.12, y: 0.45, z: -0.22, rz: s * -Math.PI / 2 }))
    k.rod([-0.15, 0.5, 0.05], [-0.13, 0.84, 0.12], 0.016).shine.add(new CylinderGeometry(0.03, 0.05, 0.12, 14), CHROME, { x: 0.02, y: 0.78, z: -0.14, rx: 1.3 })
    k.pipe(k.shine, CHROME, [[-0.06, 0.8, 0.22], [-0.12, 0.74, 0.34], [-0.17, 0.5, 0.32], [-0.19, 0.32, 0.1], [-0.2, 0.3, -0.4]], 0.032); k.shine.add(new CylinderGeometry(0.066, 0.034, 0.62, 16), CHROME, { x: -0.2, y: 0.32, z: -0.7, rx: -Math.PI / 2 + 0.06 }); k.trim.add(new CylinderGeometry(0.055, 0.055, 0.02, 14), BLACK, { x: -0.2, y: 0.338, z: -1.01, rx: Math.PI / 2 })
    k.legs([0.07, 0.92, 0.38], [0.1, 0.3, 0.24], 0.024, k.trim, BLACK).legs([0.1, 0.3, 0.24], [0.13, 0.3, -0.34], 0.022, k.trim, BLACK).legs([0.12, 0.88, -0.26], [0.13, 0.32, -0.32], 0.022, k.trim, BLACK).legs([0.13, 0.36, -0.3], [0.11, 0.38, -0.8], 0.028, k.trim, BLACK).legs([0.1, 0.88, -0.24], [0.1, 0.92, -0.92], 0.02, k.trim, BLACK)
    pair(s => { k.rod([s * 0.15, 0.4, -0.76], [s * 0.13, 0.86, -0.64], 0.022).rod([s * 0.135, 0.8, -0.655], [s * 0.147, 0.5, -0.735], 0.036, k.trim, BLACK); for (let i = 0; i < 5; i++) k.ring(k.shine, CHROME, 0.034, 0.008, { x: s * (0.137 + i * 0.0025), y: 0.76 - i * 0.055, z: -0.665 - i * 0.015, rx: Math.PI / 2 }); k.rod([s * 0.13, 0.42, -0.24], [s * 0.28, 0.41, -0.24], 0.016, k.trim, BLACK) })
    k.loft(k.shine, CHROME, [{ z: -1.18, y: 0.6, w: 0.075, h: 0.01 }, { z: -1.05, y: 0.75, w: 0.085, h: 0.014, p: 3 }, { z: -0.8, y: 0.82, w: 0.085, h: 0.014, p: 3 }, { z: -0.6, y: 0.79, w: 0.08, h: 0.012 }]).soft(k.tail, WHITE, 0.07, 0.06, 0.05, { y: 0.95, z: -1.05 }, 0.02) // the mudguard
    pair(s => k.plaque([s * 0.19, 0.72, -0.4], [s, 0, 0], [0, 1, 0], 0.14)); k.plaque([0, 1.06, -0.84], [0, 1, -0.25], [0, 0.2, 1], 0.085)
    f.legs([0.1, 0, 0], [0.09, 0.66, -0.38], 0.026).legs([0.1, 0.02, -0.01], [0.1, 0.3, -0.17], 0.036, f.shine, 0xb9bec5).legs([0.095, 0.34, -0.19], [0.09, 0.56, -0.32], 0.036, f.trim, BLACK)
    f.loft(f.shine, CHROME, [{ z: -0.4, y: 0.16, w: 0.06, h: 0.012 }, { z: -0.18, y: 0.37, w: 0.075, h: 0.014, p: 3 }, { z: 0.06, y: 0.42, w: 0.075, h: 0.014, p: 3 }, { z: 0.22, y: 0.37, w: 0.05, h: 0.01 }])
    pair(s => f.rod([0, 0.62, -0.38], [s * 0.2, 0.58, -0.34], 0.015).rod([s * 0.2, 0.58, -0.34], [s * 0.38, 0.56, -0.42], 0.015).rod([s * 0.25, 0.575, -0.36], [s * 0.38, 0.56, -0.42], 0.024, f.trim, BLACK).rod([s * 0.3, 0.57, -0.38], [s * 0.36, 0.72, -0.4], 0.008).ring(f.shine, CHROME, 0.05, 0.012, { x: s * 0.37, y: 0.75, z: -0.4 }).ball(f.shine, 0x9db4be, 0.045, { x: s * 0.37, y: 0.75, z: -0.4, sz: 0.3 }))
    f.plaque([0, 0.58, -0.15], [0, 0.35, 1], [0, 1, -0.35], 0.15).loft(f.glass, SMOKE, [{ z: -0.34, y: 0.76, w: 0.17, h: 0.09 }, { z: -0.24, y: 0.72, w: 0.14, h: 0.06 }, { z: -0.18, y: 0.68, w: 0.06, h: 0.02 }]) // where the headlight was
  },
  /** Ten horses, one for each time she's been told she can't. */
  vera(k, f) {
    pair(s => k.loft(k.paint, BODY, [{ z: -0.98, x: s * 0.1, y: 0.5, w: 0.06, h: 0.06 }, { z: -0.82, x: s * 0.13, y: 0.54, w: 0.13, h: 0.18, p: 2.3 }, { z: -0.52, x: s * 0.145, y: 0.55, w: 0.16, h: 0.21, p: 2.4 }, { z: -0.24, x: s * 0.13, y: 0.55, w: 0.12, h: 0.17, p: 2.4 }, { z: -0.12, x: s * 0.1, y: 0.54, w: 0.05, h: 0.08 }])) // hips
    k.loft(k.paint, BODY, [{ z: -1.0, y: 0.6, w: 0.07, h: 0.1 }, { z: -0.86, y: 0.66, w: 0.14, h: 0.17, p: 3 }, { z: -0.3, y: 0.66, w: 0.15, h: 0.2, p: 3 }, { z: -0.14, y: 0.6, w: 0.12, h: 0.22, p: 3 }]).soft(k.trim, 0x7a4a34, 0.27, 0.1, 0.62, { y: 0.89, z: -0.48 }, 0.045).soft(k.shine, CREAM, 0.275, 0.02, 0.63, { y: 0.855, z: -0.48 }, 0.008)
    k.soft(k.paint, BODY, 0.36, 0.05, 0.5, { y: 0.31, z: 0.12 }, 0.02); for (let i = -2; i <= 2; i++) k.soft(k.trim, BLACK, 0.024, 0.014, 0.42, { x: i * 0.065, y: 0.34, z: 0.12 }, 0.005)
    // The shield: it curves back round the shins.
    const out: number[] = [], at = (u: number, v: number, o: number): V => { const w = 0.3 - 0.1 * v ** 2 + 0.03 * Math.sin(v * 3); return [u * w, 0.32 + v * 0.62, 0.42 + v * 0.03 - u * u * 0.1 - (1 - v) ** 3 * 0.08 + o] }
    for (let i = 0; i < 12; i++) for (let j = 0; j < 10; j++) for (const o of [0, -0.03]) { const u = i / 6 - 1, n = (i + 1) / 6 - 1, v = j / 10, m = (j + 1) / 10, q = [at(u, v, o), at(n, v, o), at(n, m, o), at(u, m, o)]; for (const t of o ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) out.push(...q[t]) }
    k.paint.add(solid(out), BODY); k.pipe(k.shine, CHROME, [...steps(0, 1, 6).map((v): V => at(-1, v, -0.015)), ...steps(-0.6, 0.6, 4).map((u): V => at(u, 1, -0.015)), ...steps(1, 0, 6).map((v): V => at(1, v, -0.015))], 0.014)
    k.loft(k.paint, BODY, [{ z: 0.4, y: 0.72, w: 0.05, h: 0.2 }, { z: 0.47, y: 0.72, w: 0.045, h: 0.17 }, { z: 0.52, y: 0.66, w: 0.02, h: 0.1 }]).soft(k.shine, CREAM, 0.05, 0.02, 0.02, { y: 0.8, z: 0.51 }, 0.008)
    pair(s => { k.soft(k.shine, CREAM, 0.012, 0.06, 0.52, { x: s * 0.305, y: 0.56, z: -0.52 }, 0.005); for (let i = 0; i < 4; i++) k.soft(k.trim, BLACK, 0.02, 0.02, 0.1, { x: s * 0.288, y: 0.46 - i * 0.035, z: -0.72 + i * 0.01 }, 0.007) })
    k.legs([0.1, 0.4, -0.3], [0.11, 0.27, -0.66], 0.03, k.trim, DARK).soft(k.trim, 0x6e737b, 0.16, 0.2, 0.3, { x: 0.05, y: 0.32, z: -0.52 }, 0.05).pipe(k.shine, STEEL, [[-0.1, 0.3, -0.4], [-0.2, 0.25, -0.5], [-0.24, 0.24, -0.6]], 0.024); k.shine.add(new CylinderGeometry(0.05, 0.05, 0.28, 14), CHROME, { x: -0.24, y: 0.24, z: -0.72, rx: Math.PI / 2 })
    k.rod([-0.16, 0.86, -0.82], [-0.16, 1.0, -0.98], 0.012).rod([0.16, 0.86, -0.82], [0.16, 1.0, -0.98], 0.012).rod([-0.16, 1.0, -0.98], [0.16, 1.0, -0.98], 0.012) // the rack, and a spare, because it's that sort of evening
    k.trim.add(new TorusGeometry(0.17, 0.06, 10, 24), 0x1d1e23, { y: 0.82, z: -1.06, rx: 0.12 }); k.shine.add(new CylinderGeometry(0.125, 0.125, 0.05, 24), CREAM, { y: 0.82, z: -1.06, rx: Math.PI / 2 + 0.12 }); k.soft(k.tail, WHITE, 0.1, 0.06, 0.05, { y: 0.58, z: -1.03 }, 0.02)
    pair(s => k.plaque([s * 0.31, 0.62, -0.5], [s, 0.12, 0], [0, 1, 0], 0.11)); k.plaque([0.0, 0.83, -1.115], [0, 0.12, -1], [0, 1, 0], 0.1)
    f.legs([0.09, 0, 0], [0.05, 0.46, -0.24], 0.024, f.trim, DARK).loft(f.paint, BODY, [{ z: -0.26, y: 0.2, w: 0.1, h: 0.05 }, { z: -0.12, y: 0.31, w: 0.12, h: 0.06, p: 2.6 }, { z: 0.08, y: 0.32, w: 0.12, h: 0.05, p: 2.6 }, { z: 0.26, y: 0.23, w: 0.07, h: 0.04 }])
    f.rod([0, 0.4, -0.22], [0, 0.78, -0.36], 0.04, f.paint, BODY).loft(f.paint, BODY, [{ z: -0.46, y: 0.81, w: 0.08, h: 0.06 }, { z: -0.36, y: 0.82, w: 0.12, h: 0.09 }, { z: -0.25, y: 0.82, w: 0.1, h: 0.095 }]).ring(f.shine, CHROME, 0.09, 0.014, { y: 0.82, z: -0.24 }); f.head.add(new SphereGeometry(0.086, 18, 10), WHITE, { y: 0.82, z: -0.245, sz: 0.4 })
    pair(s => { f.rod([s * 0.06, 0.81, -0.36], [s * 0.37, 0.79, -0.4], 0.024, f.paint, BODY).rod([s * 0.25, 0.798, -0.385], [s * 0.38, 0.79, -0.4], 0.03, f.trim, CREAM); for (const [o, h] of [[0.2, 0.26], [0.27, 0.36]]) f.rod([s * o, 0.8, -0.38], [s * (o + 0.05), 0.8 + h, -0.42], 0.007).ring(f.shine, CHROME, 0.048, 0.01, { x: s * (o + 0.055), y: 0.84 + h, z: -0.42 }).ball(f.shine, 0x9db4be, 0.044, { x: s * (o + 0.055), y: 0.84 + h, z: -0.42, sz: 0.3 }) }) // four mirrors, for looking at herself
  },
  /** Beautiful, and usually at the garage. */
  enzo(k, f) {
    k.loft(k.paint, BODY, [{ z: 0.12, y: 0.95, w: 0.18, h: 0.1, p: 2.4 }, { z: 0.42, y: 0.92, w: 0.235, h: 0.18, p: 2.3 }, { z: 0.72, y: 0.9, w: 0.2, h: 0.14, p: 2.2 }, { z: 0.94, y: 0.87, w: 0.1, h: 0.07 }])
    k.loft(k.paint, BODY, [{ z: -0.36, y: 0.32, w: 0.06, h: 0.06 }, { z: -0.12, y: 0.37, w: 0.17, h: 0.13, p: 2.6 }, { z: 0.22, y: 0.47, w: 0.21, h: 0.22, p: 2.6 }, { z: 0.46, y: 0.66, w: 0.2, h: 0.2, p: 2.6 }])
    k.loft(k.paint, BODY, [{ z: -0.28, y: 0.95, w: 0.09, h: 0.07 }, { z: -0.08, y: 1.01, w: 0.17, h: 0.13 }, { z: 0.2, y: 1.02, w: 0.2, h: 0.13 }, { z: 0.38, y: 0.97, w: 0.12, h: 0.07 }])
    k.loft(k.paint, BODY, [{ z: -1.04, y: 1.1, w: 0.12, h: 0.05, p: 3 }, { z: -0.8, y: 1.07, w: 0.155, h: 0.085, p: 3 }, { z: -0.5, y: 0.98, w: 0.15, h: 0.08, p: 2.6 }, { z: -0.24, y: 0.91, w: 0.11, h: 0.06 }]).soft(k.trim, BLACK, 0.27, 0.06, 0.42, { y: 1.02, z: -0.46, rx: 0.14 }, 0.028)
    // Two pipes under the seat, and everything else on show.
    pair(s => { k.shine.add(new CylinderGeometry(0.055, 0.055, 0.34, 18), STEEL, { x: s * 0.09, y: 1.02, z: -0.9, rx: Math.PI / 2 }); k.trim.add(new CylinderGeometry(0.042, 0.042, 0.02, 16), BLACK, { x: s * 0.09, y: 1.02, z: -1.07, rx: Math.PI / 2 }) })
    k.pipe(k.shine, 0xa88f74, [[-0.1, 0.42, 0.2], [-0.16, 0.34, 0], [-0.17, 0.42, -0.3], [-0.13, 0.7, -0.44], [-0.09, 0.96, -0.62], [-0.09, 1.02, -0.78]], 0.032).pipe(k.shine, 0xa88f74, [[0.1, 0.66, -0.16], [0.14, 0.72, -0.34], [0.1, 0.94, -0.56], [0.09, 1.02, -0.78]], 0.032)
    for (const [a, b] of [[[0.14, 0.92, 0.34], [0.16, 0.7, 0.06]], [[0.16, 0.7, 0.06], [0.14, 0.92, -0.14]], [[0.14, 0.92, -0.14], [0.16, 0.62, -0.32]], [[0.14, 0.92, 0.34], [0.14, 0.92, -0.14]], [[0.16, 0.7, 0.06], [0.16, 0.62, -0.32]], [[0.14, 0.92, -0.14], [0.1, 0.98, -0.62]]] as [V, V][]) k.legs(a, b, 0.018, k.paint, BODY)
    k.soft(k.trim, 0x6e737b, 0.26, 0.24, 0.34, { y: 0.48, z: -0.14 }, 0.06); for (let i = 0; i < 6; i++) k.soft(k.trim, 0x8d9299, 0.22, 0.016, 0.2, { y: 0.62 + i * 0.032, z: -0.12 - i * 0.012, rx: -0.3 }, 0.006)
    k.shine.add(new CylinderGeometry(0.085, 0.085, 0.03, 20), GOLD, { x: -0.16, y: 0.5, z: -0.2, rz: Math.PI / 2 }); for (let i = 0; i < 6; i++) k.ball(k.trim, BLACK, 0.014, { x: -0.178, y: 0.5 + Math.sin(i * 1.047) * 0.055, z: -0.2 + Math.cos(i * 1.047) * 0.055 })
    k.rod([0.14, 0.52, -0.32], [0.14, 0.37, -0.78], 0.055, k.trim, 0x9aa0a8).rod([0.14, 0.62, -0.42], [0.14, 0.38, -0.74], 0.022, k.trim, 0x9aa0a8) // an arm on one side only
    pair(s => { k.head.add(new SphereGeometry(0.052, 16, 10), WHITE, { x: s * 0.085, y: 0.88, z: 0.915, sz: 0.5 }); k.ring(k.trim, BLACK, 0.055, 0.014, { x: s * 0.085, y: 0.88, z: 0.918 }); k.soft(k.shine, WHITE, 0.01, 0.05, 0.5, { x: s * 0.213, y: 0.5, z: 0.16, rx: -0.3 }, 0.004); for (let i = 0; i < 4; i++) k.soft(k.trim, BLACK, 0.02, 0.02, 0.12, { x: s * 0.232, y: 0.86 - i * 0.04, z: 0.4 + i * 0.015, rx: 0.25 }, 0.007); k.rod([s * 0.13, 0.47, -0.28], [s * 0.27, 0.44, -0.28], 0.016, k.trim, STEEL).rod([s * 0.2, 0.97, 0.62], [s * 0.34, 1.05, 0.54], 0.012, k.trim, BLACK).soft(k.paint, BODY, 0.1, 0.055, 0.05, { x: s * 0.36, y: 1.06, z: 0.53 }, 0.02) })
    k.loft(k.glass, SMOKE, [{ z: 0.3, y: 1.06, w: 0.14, h: 0.12 }, { z: 0.52, y: 1.04, w: 0.14, h: 0.1 }, { z: 0.72, y: 0.99, w: 0.1, h: 0.05 }, { z: 0.82, y: 0.96, w: 0.05, h: 0.02 }]).soft(k.tail, WHITE, 0.2, 0.03, 0.03, { y: 1.13, z: -1.05 }, 0.012)
    pair(s => k.plaque([s * 0.172, 1.05, -0.74], [s, 0.1, 0], [0, 1, 0], 0.09)); k.plaque([0, 1.0, 0.86], [0, 1, 0.62], [0, 0.62, -1], 0.07)
    f.legs([0.12, 0, 0], [0.1, 0.62, -0.34], 0.034, f.shine, GOLD).legs([0.12, 0.02, -0.02], [0.12, 0.22, -0.13], 0.042, f.trim, 0x3a3b43).loft(f.paint, BODY, [{ z: -0.3, y: 0.26, w: 0.09, h: 0.03 }, { z: -0.1, y: 0.39, w: 0.1, h: 0.022, p: 3 }, { z: 0.12, y: 0.385, w: 0.09, h: 0.02, p: 3 }, { z: 0.26, y: 0.3, w: 0.05, h: 0.014 }])
    pair(s => f.rod([s * 0.1, 0.59, -0.34], [s * 0.34, 0.58, -0.39], 0.018, f.trim, BLACK).rod([s * 0.22, 0.585, -0.365], [s * 0.35, 0.58, -0.39], 0.026, f.trim, 0x3a3b43).soft(f.shine, GOLD, 0.05, 0.12, 0.08, { x: s * 0.12, y: 0.13, z: -0.17 }, 0.02))
  },
}

/** Round black rubber, a middle for each bike, and brake discs. */
function wheel([R, w]: [number, number], { kind, colour }: Stance, discs: boolean) {
  const b = new Batch(), lay = { rz: Math.PI / 2 }, h = w / 2, rim = R * (kind === 'wire' ? 0.8 : kind === 'plain' ? 0.6 : 0.74)
  const spin = (c: Colour, p: [r: number, x: number][]) => b.add(new LatheGeometry(p.map(([r, x]) => new Vector2(r, x)), 36), c, lay)
  spin(0x1d1e23, [[rim, -h * 0.7], ...steps(-1, 1, 10).map((t): [number, number] => [R - (R - rim) * 0.72 * Math.abs(t) ** 2.4, t * h]), [rim, h * 0.7]])
  if (kind !== 'wire') for (const t of [-0.45, 0.45]) spin(0x101114, [[R - (R - rim) * 0.1 + 0.002, t * h - 0.006], [R - (R - rim) * 0.1 + 0.002, t * h + 0.006]])
  spin(colour, [[rim - 0.035, -h * 0.62], [rim + 0.008, -h * 0.72], [rim + 0.008, h * 0.72], [rim - 0.035, h * 0.62], [rim - 0.045, 0], [rim - 0.035, -h * 0.62]])
  b.add(new CylinderGeometry(R * 0.13, R * 0.13, w * 0.9, 14), shade(colour, 0.8), lay)
  if (kind === 'cast') for (let i = 0; i < 5; i++) for (const o of [-0.16, 0.16]) b.box(colour, w * 0.3, rim - 0.02, 0.032, { rx: i / 5 * Math.PI * 2 + o })
  else if (kind === 'wire') for (let i = 0; i < 32; i++) b.box(colour, 0.008, rim - 0.02, 0.008, { x: (i % 2 ? 1 : -1) * h * 0.55, rx: i / 32 * Math.PI * 2, rz: (i % 2 ? 0.12 : -0.12) })
  else { b.add(new CylinderGeometry(rim, rim, 0.05, 28), colour, lay); for (let i = 0; i < 5; i++) pair(s => { b.add(new CylinderGeometry(0.016, 0.016, 0.02, 8), DARK, { x: s * 0.03, y: Math.sin(i * 1.257) * rim * 0.55, z: Math.cos(i * 1.257) * rim * 0.55, rz: Math.PI / 2 }) }) }
  if (kind === 'cast') pair(s => { if (discs || s > 0) { spin(0xa9afb6, [[R * 0.3, s * h * 0.95 - 0.004], [R * 0.54, s * h * 0.95 - 0.004], [R * 0.54, s * h * 0.95 + 0.004], [R * 0.3, s * h * 0.95 + 0.004], [R * 0.3, s * h * 0.95 - 0.004]]); for (let i = 0; i < 12; i++) b.box(0x5b6068, 0.012, 0.03, 0.012, { x: s * h * 0.95, y: Math.sin(i * 0.5236) * R * 0.44 - 0.015, z: Math.cos(i * 0.5236) * R * 0.44 }) } })
  if (kind === 'wire') b.add(new CylinderGeometry(R * 0.3, R * 0.3, 0.05, 24), 0xb9bec5, { x: h * 0.4, rz: Math.PI / 2 })
  return toCreasedNormals(b.geometry(), 0.7)
}

interface Part { paint: BufferGeometry; trim: BufferGeometry; shine: BufferGeometry; glass: BufferGeometry; head: BufferGeometry; tail: BufferGeometry; badges: BufferGeometry }
interface Built { bike: Part; bars: Part; rear: BufferGeometry; fore: BufferGeometry; flames: BufferGeometry }
const smooth = (b: Batch) => toCreasedNormals(b.geometry(), 0.62)
function finish(k: Kit): Part {
  const badges = solid(k.badges.p); badges.setAttribute('uv', new BufferAttribute(new Float32Array(k.badges.uv), 2)); badges.computeVertexNormals()
  return { paint: smooth(k.paint), trim: smooth(k.trim), shine: smooth(k.shine), glass: smooth(k.glass), head: k.head.geometry(), tail: k.tail.geometry(), badges }
}
const built = new Map<Model, Built>() // each bike is only made once; its colour and number are added when it's drawn
function build(id: Model) {
  let c = built.get(id)
  if (!c) {
    const k = new Kit(), f = new Kit(), s = STANCES[id], [x, y, z] = s.exhaust, r = 0.045, b = new Batch()
    BODIES[id](k, f)
    for (const u of id === 'enzo' ? [x, -x] : [x]) b.cone(0xfff0b0, r, r * 8, { x: u, y, z, rx: -Math.PI / 2 }, 9).cone(0xff8a3c, r * 1.5, r * 5, { x: u, y, z, rx: -Math.PI / 2 }, 9)
    built.set(id, c = { bike: finish(k), bars: finish(f), rear: wheel(s.rear, s, false), fore: wheel(s.fore, s, true), flames: b.geometry() })
  }
  return c
}

// The rider: leathers in the bike's own colour, with a leg and an arm for each side that bend wherever they need to.
const THIGH = 0.42, SHIN = 0.45, ARM = 0.31
let people: Record<'hips' | 'chest' | 'thigh' | 'shin' | 'upper' | 'fore', BufferGeometry> & { helmet: Part; boot: BufferGeometry; glove: BufferGeometry } | undefined
/** Limbs go up from their joint. White takes the bike's colour, and black stays black. */
function person() {
  if (people) return people
  const limb = (l: number, a: number, b: number, more?: (k: Kit) => void, colour: Colour = BODY) => { const k = new Kit(); k.ball(k.paint, colour, a).ball(k.paint, colour, b, { y: l }); k.paint.add(new CylinderGeometry(b, a, l, 14, 1, true).translate(0, l / 2, 0), colour); more?.(k); return smooth(k.paint) }
  const h = new Kit(); h.ball(h.shine, CREAM, 0.165, { sz: 1.12, sy: 1.05 }).soft(h.shine, CREAM, 0.2, 0.12, 0.14, { y: -0.08, z: 0.1 }, 0.05); h.shine.add(new SphereGeometry(0.17, 18, 8, Math.PI * 0.14, Math.PI * 0.72, Math.PI * 0.36, Math.PI * 0.2), BLACK, { sz: 1.14, sy: 1.05 })
  h.paint.add(new SphereGeometry(0.1685, 8, 18, Math.PI * 0.4, Math.PI * 0.2, 0, Math.PI * 0.36), BODY, { sz: 1.13, sy: 1.05 }).add(new SphereGeometry(0.1685, 8, 18, Math.PI * 1.35, Math.PI * 0.3, 0, Math.PI * 0.72), BODY, { sz: 1.13, sy: 1.05 })
  const boot = new Kit(); boot.soft(boot.trim, BLACK, 0.095, 0.09, 0.25, { y: -0.01, z: 0.05 }, 0.035).soft(boot.trim, 0x3a3b43, 0.105, 0.03, 0.12, { y: 0.02, z: 0.08 }, 0.012)
  const glove = new Kit(); glove.soft(glove.trim, 0x2b2c33, 0.09, 0.075, 0.1, {}, 0.03)
  return people = {
    hips: limb(0.1, 0.155, 0.15), chest: limb(0.44, 0.145, 0.165, k => { k.soft(k.paint, BLACK, 0.16, 0.3, 0.05, { y: 0.2, z: -0.155 }, 0.02).soft(k.paint, BODY, 0.13, 0.2, 0.09, { y: 0.42, z: -0.15, rx: 0.2 }, 0.04).soft(k.paint, BODY, 0.42, 0.13, 0.19, { y: 0.44 }, 0.06).soft(k.paint, BLACK, 0.035, 0.36, 0.02, { x: 0.12, y: 0.2, z: -0.13 }, 0.008).soft(k.paint, BLACK, 0.035, 0.36, 0.02, { x: -0.12, y: 0.2, z: -0.13 }, 0.008) }),
    thigh: limb(THIGH, 0.095, 0.07, k => k.ring(k.paint, BLACK, 0.082, 0.012, { y: THIGH * 0.72, rx: Math.PI / 2 })), shin: limb(SHIN, 0.066, 0.052, k => { k.ball(k.paint, 0x303138, 0.078).ball(k.paint, 0x1d1e23, 0.062, { y: SHIN * 0.75, sy: 2 }) }),
    upper: limb(ARM, 0.072, 0.052, k => k.ring(k.paint, BLACK, 0.066, 0.01, { y: ARM * 0.4, rx: Math.PI / 2 })), fore: limb(ARM, 0.052, 0.04, k => k.ball(k.paint, 0x303138, 0.058)),
    helmet: finish(h), boot: smooth(boot.trim), glove: smooth(glove.trim),
  }
}

const trim = flat(), shine = new MeshPhongMaterial({ vertexColors: true, specular: 0x9a9a9a, shininess: 70 }), glass = new MeshPhongMaterial({ vertexColors: true, specular: 0xffffff, shininess: 110, transparent: true, opacity: 0.55, depthWrite: false, side: DoubleSide })
const lamps = new MeshBasicMaterial({ color: 0xfff2cf }), fire = new MeshBasicMaterial({ vertexColors: true }), lift = new Color(0xffffff)
/** Bikes are lifted and warmed at night, so that they still stand out. Goes for every bike made after it. */
export const vehicleMood = (glow: number) => { lift.setRGB(1 + glow * 2, 1 + glow * 1.5, 1 + glow * 0.8); for (const m of [trim, shine, glass]) m.color.copy(lift) }

const UP = new Vector3(0, 1, 0), way = new Vector3(), pole = new Vector3()
/** Stretches a limb from one place to another. */
function reach(m: Mesh, a: Vector3, b: Vector3, long: number) { m.position.copy(a); way.subVectors(b, a); const l = way.length() || 1e-3; m.quaternion.setFromUnitVectors(UP, way.divideScalar(l)); m.scale.set(1, l / long, 1) }
/** Where a knee or an elbow goes: `towards` is the way it points. */
function joint(out: Vector3, a: Vector3, b: Vector3, l1: number, l2: number, x: number, y: number, z: number) {
  way.subVectors(b, a); const l = Math.min(way.length(), l1 + l2 - 0.002); way.normalize()
  const along = (l * l + l1 * l1 - l2 * l2) / (2 * l), off = Math.sqrt(Math.max(0, l1 * l1 - along * along))
  pole.set(x, y, z).addScaledVector(way, -(x * way.x + y * way.y + z * way.z)).normalize()
  return out.copy(a).addScaledVector(way, along).addScaledVector(pole, off)
}

/** A racing motorbike and whoever is on it. They hang off the inside of the corners with a knee out, and lie on the tank down the straights. */
export class BikeModel {
  readonly root = new Group()
  /** Leans over, then lifts its front wheel. */
  private tilt = new Group(); private pitch = new Group(); private frame = new Group()
  private bars = new Group()
  private rider = new Group()
  private wheels: Mesh[]
  private limbs: Record<'thigh' | 'shin' | 'upper' | 'fore' | 'boot' | 'glove', Mesh[]>
  private hips: Mesh; private chest: Mesh; private head = new Group()
  private own: [MeshPhongMaterial, MeshLambertMaterial, MeshBasicMaterial]
  private tail: MeshBasicMaterial
  private flames: Mesh
  private stance: Stance
  private spin = 0; private lean = 0; private hang = 0; private rear = 0; private last = 0; private tucked = 0; private look = 0
  private hip = new Vector3(); private neck = new Vector3(); private a = new Vector3(); private b = new Vector3(); private c = new Vector3()
  /** Where the rider's joints are on the bike, and the rider when they aren't on it. */
  private joints = joints(); private limp?: Ragdoll
  /** Where the knee that's down is, for the sparks. */
  readonly knee = new Vector3()
  constructor(def: BikeDef, colour: number, number: number) {
    const c = build(def.id), p = person(), s = this.stance = STANCES[def.id], coat = new MeshPhongMaterial({ vertexColors: true, color: new Color(colour).multiply(lift), specular: 0x6a6a6a, shininess: 55 }), badge = new MeshLambertMaterial({ map: roundel(number), alphaTest: 0.5, color: lift })
    this.tail = new MeshBasicMaterial({ color: 0x7a1d1a }); this.own = [coat, badge, this.tail]
    const mesh = (g: BufferGeometry, m: Mesh['material'], to: Group, cast = true) => { const o = new Mesh(g, m); o.castShadow = cast; o.receiveShadow = cast; to.add(o); return o }
    const put = (g: Part, to: Group) => { for (const [k, m, cast] of [['paint', coat, true], ['trim', trim, true], ['shine', shine, true], ['badges', badge, false], ['head', lamps, false], ['tail', this.tail, false], ['glass', glass, false]] as const) if (g[k].attributes.position?.count) mesh(g[k], m, to, cast) }
    put(c.bike, this.frame); put(c.bars, this.bars)
    this.flames = mesh(c.flames, fire, this.frame, false); this.flames.visible = false
    this.wheels = [mesh(c.rear, trim, this.frame), mesh(c.fore, trim, this.bars)]
    this.wheels[0].position.set(0, s.rear[0], s.back); this.bars.position.set(0, s.fore[0], s.front)
    const two = (g: BufferGeometry, m: Mesh['material'] = coat) => [mesh(g, m, this.rider), mesh(g, m, this.rider)]
    this.limbs = { thigh: two(p.thigh), shin: two(p.shin), upper: two(p.upper), fore: two(p.fore), boot: two(p.boot, trim), glove: two(p.glove, trim) }
    this.hips = mesh(p.hips, coat, this.rider); this.chest = mesh(p.chest, coat, this.rider); put(p.helmet, this.head); this.rider.add(this.head)
    this.frame.add(this.bars, this.rider); this.frame.position.z = -s.back; this.pitch.position.z = s.back
    this.pitch.add(this.frame); this.tilt.add(this.pitch); this.root.add(this.tilt)
    this.pose(0, 0, 0)
  }
  /** On its stand, with nobody on it, for the garage. */
  park() { this.rider.visible = false; this.tilt.rotation.z = 0.16; this.bars.rotation.y = 0.28 }

  /** Puts the rider together. `hang` is how far off the inside they are, 1 for right, and `flat` how far down behind the screen. */
  private pose(hang: number, flat: number, lean: number) {
    const { stance: s, hip, neck, a, b, c, limbs, joints: j } = this, off = Math.abs(hang), fold = mix(s.sit + off * 0.18, s.flat, flat)
    hip.set(-hang * 0.17, s.hip[0] - off * 0.03, s.hip[1] - flat * 0.1)
    neck.set(hip.x - hang * 0.15, hip.y + Math.cos(fold) * 0.46, hip.z + Math.sin(fold) * 0.46)
    this.hips.position.copy(hip); reach(this.chest, hip, neck, 0.44); this.hips.quaternion.copy(this.chest.quaternion)
    this.head.position.set(neck.x - hang * 0.06, neck.y + mix(0.22, 0.13, flat), neck.z + mix(0.12, 0.2, flat)); j[HEAD].copy(this.head.position); this.head.rotation.set(mix(0.12, 0.05, flat), -hang * 0.4, -lean * 0.45, 'YXZ')
    pair(side => {
      const i = side > 0 ? 1 : 0, out = Math.max(0, -side * hang), [px, py, pz] = s.peg, [bx, by, bz] = s.bar
      a.set(hip.x + side * 0.1, hip.y - 0.02, hip.z + 0.04); b.set(side * px, py + 0.06, pz)
      joint(c, a, b, THIGH, SHIN, side * mix(0.3, 1.5, out), mix(0.4, -0.15, out), mix(1, 0.45, out))
      if (out > 0.2) this.knee.copy(c)
      reach(limbs.thigh[i], a, c, THIGH); reach(limbs.shin[i], c, b, SHIN); limbs.boot[i].position.copy(b); limbs.boot[i].rotation.set(0.2, side * out * 0.5, 0)
      j[HIP + i].copy(a); j[KNEE + i].copy(c); j[FOOT + i].copy(b)
      a.set(neck.x + side * 0.19, neck.y - 0.03, neck.z); b.set(side * bx, by + 0.02, bz - 0.02)
      joint(c, a, b, ARM, ARM, side * 1, mix(-0.5, -0.8, flat), -0.35)
      reach(limbs.upper[i], a, c, ARM); reach(limbs.fore[i], c, b, ARM); limbs.glove[i].position.copy(b)
      j[SHOULDER + i].copy(a); j[ELBOW + i].copy(c); j[HAND + i].copy(b)
    })
  }
  /** Thrown off, to slide and tumble along behind, and `back` (0 to 1) on again. */
  private flop(c: Bike, dt: number, back: number) {
    const { rider, frame, limbs } = this, sin = Math.sin(c.yaw), cos = Math.cos(c.yaw)
    let { limp } = this
    if (!limp) {
      limp = this.limp = new Ragdoll(); rider.updateWorldMatrix(true, false)
      this.joints.forEach((p, i) => limp!.at[i].copy(p).applyMatrix4(rider.matrixWorld))
      const hard = c.oops === 'wall' || c.oops === 'bike', pace = c.v * (hard ? 0.85 : 0.88), over = hard ? 5 : 0, side = c.side * (hard ? 1.5 : 3) // into something, over the bars; sliding, over on their side
      limp.throw(new Vector3(sin * pace - cos * c.side, hard ? 2.4 : 0.8, cos * pace + sin * c.side), new Vector3(cos * over + sin * side, side, -sin * over + cos * side))
    }
    const { track } = c, m = limp.at[HIP].clone(), { s, d, frame: f } = track.locate(m.x, m.z, c.s), ys = Math.sin(f.yaw), yc = Math.cos(f.yaw), edge = track.edgeAt(s) - 0.2
    limp.step(dt, p => { // the road under a joint, inside the barriers
      const x = p.x - m.x, z = p.z - m.z, right = d - x * yc + z * ys, over = Math.max(0, Math.abs(right) - edge) * Math.sign(right)
      p.x += yc * over; p.z -= ys * over
      return f.y + (x * ys + z * yc) * f.slope
    }, 42)
    // From here on everything is where it is in the world, so the bike is taken out of it.
    frame.updateWorldMatrix(true, false); rider.matrixAutoUpdate = false; rider.matrix.copy(frame.matrixWorld).invert(); rider.matrixWorldNeedsUpdate = true
    let { at } = limp
    if (back) { this.pose(0, 0, 0); at = limp.climb(this.joints, frame.matrixWorld, back) }
    const across = new Vector3(), up = new Vector3(), ahead = new Vector3(), y = new Vector3(), z = new Vector3(), basis = new Matrix4(); facing(at, across, up, ahead)
    /** Turns something so that its top is this way, with its front as near to theirs as that allows. */
    const stand = (o: Mesh | Group, to: Vector3) => { y.copy(to).normalize(); z.crossVectors(across, y).normalize(); o.quaternion.setFromRotationMatrix(basis.makeBasis(way.crossVectors(y, z), y, z)) }
    this.hip.copy(at[HIP]).add(at[HIP + 1]).multiplyScalar(0.5); this.neck.copy(at[SHOULDER]).add(at[SHOULDER + 1]).multiplyScalar(0.5)
    this.hips.position.copy(this.hip); reach(this.chest, this.hip, this.neck, 0.44); stand(this.chest, up); stand(this.hips, up)
    this.head.position.copy(at[HEAD]); stand(this.head, way.subVectors(at[HEAD], this.neck))
    for (const i of [0, 1]) {
      reach(limbs.thigh[i], at[HIP + i], at[KNEE + i], THIGH); reach(limbs.shin[i], at[KNEE + i], at[FOOT + i], SHIN); limbs.boot[i].position.copy(at[FOOT + i]); stand(limbs.boot[i], way.subVectors(at[KNEE + i], at[FOOT + i]))
      reach(limbs.upper[i], at[SHOULDER + i], at[ELBOW + i], ARM); reach(limbs.fore[i], at[ELBOW + i], at[HAND + i], ARM); limbs.glove[i].position.copy(at[HAND + i])
    }
  }

  update(c: Bike, dt: number, time: number) {
    const ease = (rate: number) => dt ? 1 - Math.exp(-rate * dt) : 1, climb = Math.atan(c.slope), pace = Math.min(1, 0.25 + Math.abs(c.v) / 18), fallen = c.down > 0, gone = BIKE.fall.time - c.down, back = fallen ? 1 - MathUtils.smoothstep(c.down, 0, 0.3) : 0
    this.root.position.set(c.x, c.y, c.z); this.root.rotation.set(-climb * Math.cos(c.angle), c.yaw, climb * Math.sin(c.angle), 'YXZ')
    this.root.visible = !(c.ghost > 0) || time * 8 % 1 < 0.62
    const push = dt ? Math.max(-32, Math.min(32, (c.v - this.last) / dt)) : 0; this.last = c.v
    this.lean = fallen ? c.side * Math.min(1.42, 0.9 + gone * 5) * (1 - back) : c.lean * OVER * pace
    this.hang += ((Math.abs(c.lean) > 0.35 ? c.lean : 0) * pace - this.hang) * ease(9); this.tucked += (c.tucked - this.tucked) * ease(12); this.look += (c.lean - this.look) * ease(8)
    this.rear += ((!fallen && c.throttle > 0 && c.v < 21 && c.v > 1 && Math.abs(c.lean) < 0.5 ? Math.max(0, push - 9) * 0.021 : c.braking ? -0.035 : 0) - this.rear) * ease(6)
    const rattle = c.kerb && c.v > 5 ? Math.sin(time * 90) * 0.014 : c.grass && c.v > 5 ? Math.sin(time * 60) * 0.025 : 0, wobble = c.wash * Math.sin(time * 42)
    this.tilt.rotation.z = this.lean + wobble * 0.1; this.tilt.position.y = rattle + (c.kerb ? 0.06 : 0.01) + (fallen ? 0.12 : 0); this.pitch.rotation.x = -Math.max(-0.05, this.rear)
    this.tilt.rotation.y = fallen ? c.side * -gone * Math.max(0, 5 - gone * 2) * (1 - back) : 0
    this.bars.rotation.y = -c.steer * 0.12 * (1.2 - pace) * 2 + wobble * 0.35 + (fallen ? 0.5 : 0)
    this.spin += c.v * dt; this.wheels[0].rotation.x = this.spin / this.stance.rear[0]; this.wheels[1].rotation.x = this.spin / this.stance.fore[0]
    if (fallen) this.flop(c, dt, back)
    else { this.limp = undefined; this.rider.matrixAutoUpdate = true; this.pose(this.hang, this.tucked, this.look) }
    this.tail.color.set(c.braking ? 0xff4a3a : 0x7a1d1a)
    this.flames.visible = c.boosting && time * 13 % 1 < 0.7
  }
  /** Where the knee that's down is, in the world. */
  spark(out: Vector3) { this.root.updateWorldMatrix(true, true); return out.copy(this.knee).applyMatrix4(this.rider.matrixWorld) }
  dispose() { for (const m of this.own) m.dispose() } // the shapes are shared, and stay
}
