import { Vector3 } from 'three'
import type { Matrix4 } from 'three'

/** The joints. Each pair is the side at -x and then the side at +x. The same file is in Knee Down and Big Air. */
export const HIP = 0, SHOULDER = 2, HEAD = 4, ELBOW = 5, HAND = 7, KNEE = 9, FOOT = 11
export const joints = () => Array.from({ length: 13 }, () => new Vector3())
/** How far from the ground each joint stops (m). */
const THICK = [0.14, 0.14, 0.13, 0.13, 0.17, 0.06, 0.06, 0.05, 0.05, 0.08, 0.08, 0.08, 0.08]
const BONES = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2], [4, 0], [4, 1], [4, 2], [4, 3], ...[0, 1].flatMap(i => [[SHOULDER + i, ELBOW + i], [ELBOW + i, HAND + i], [HIP + i, KNEE + i], [KNEE + i, FOOT + i]])]
/** The way each limb hangs when nobody is using it: out, up and forward. */
const EASY = [[ELBOW, SHOULDER, 0.7, -0.45, 0.55], [HAND, ELBOW, 0.1, -0.1, 1], [KNEE, HIP, 0.3, -0.7, 0.65], [FOOT, KNEE, 0.05, -0.85, -0.5]].flatMap(([joint, from, x, y, z]) => [0, 1].map(i => ({ joint: joint + i, from: from + i, way: new Vector3((i * 2 - 1) * x, y, z).normalize() })))
/** How quickly limbs go back to hanging like that (per second): 0 is cooked spaghetti. */
const TONE = 6, WEIGHT = 18, BOUNCE = 0.3, STEP = 1 / 120

/** Which way a body is facing: to its +x side, up its back and out of its chest. */
export function facing(at: Vector3[], across: Vector3, up: Vector3, ahead: Vector3) {
  up.copy(at[SHOULDER]).add(at[SHOULDER + 1]).sub(at[HIP]).sub(at[HIP + 1]).normalize()
  across.copy(at[HIP + 1]).sub(at[HIP]).add(at[SHOULDER + 1]).sub(at[SHOULDER])
  ahead.crossVectors(across, up).normalize(); across.crossVectors(up, ahead)
}

/** Somebody who has just left their motorbike: joints with weight, kept the right distance apart, that bounce, slide and flop. */
export class Ragdoll {
  readonly at = joints()
  private was = joints()
  private pace = joints()
  private long: number[] = []
  private across = new Vector3(); private up = new Vector3(); private ahead = new Vector3(); private to = new Vector3()
  /** Lets go, once `at` is where they were sitting. `push` is in m/s, and `spin` in radians a second. */
  throw(push: Vector3, spin: Vector3) {
    const middle = this.at.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(this.at.length)
    this.long = BONES.map(([a, b]) => this.at[a].distanceTo(this.at[b]))
    this.at.forEach((p, i) => this.pace[i].crossVectors(spin, this.to.copy(p).sub(middle)).add(push))
  }
  /** On the way back to where they were sitting, with a hop: `back` goes from 0 to 1. `seat` is in the bike's own space, and `bike` puts it in the world. */
  climb(seat: Vector3[], bike: Matrix4, back: number) { return this.at.map((p, i) => { const q = seat[i].clone().applyMatrix4(bike).lerp(p, 1 - back); q.y += Math.sin(back * Math.PI) * 0.5; return q }) }
  /** `ground` gives the height under a joint, and can move it back inside the barriers. `rub` is how much sliding slows it (m/s²). */
  step(dt: number, ground: (p: Vector3) => number, rub: number) {
    const n = Math.round(dt / STEP) || (dt ? 1 : 0), h = dt / n, { at, was, pace, across, up, ahead, to } = this
    for (let k = 0; k < n; k++) {
      facing(at, across, up, ahead)
      at.forEach((p, i) => { was[i].copy(p); pace[i].y -= WEIGHT * h; p.addScaledVector(pace[i], h) })
      for (const { joint, from, way } of EASY) {
        const long = this.long[BONES.findIndex(([a, b]) => a === from && b === joint)]
        to.copy(at[from]).sub(at[joint]).addScaledVector(across, way.x * long).addScaledVector(up, way.y * long).addScaledVector(ahead, way.z * long).multiplyScalar((1 - Math.exp(-TONE * h)) / 2)
        at[joint].add(to); at[from].sub(to) // as much one way as the other, or it would push itself along
      }
      for (let i = 0; i < 6; i++) BONES.forEach(([a, b], j) => { const l = to.subVectors(at[b], at[a]).length() || 1e-6; to.multiplyScalar((l - this.long[j]) / l / 2); at[a].add(to); at[b].sub(to) })
      at.forEach((p, i) => {
        const v = pace[i], fall = v.y, low = ground(p) + THICK[i], hit = p.y < low
        if (hit) p.y = low
        v.subVectors(p, was[i]).divideScalar(h)
        if (!hit) return
        if (v.y - fall > 2) v.y += (v.y - fall) * BOUNCE // how hard it hit, whichever way the ground slopes
        const keep = Math.max(0, 1 - rub * h / (Math.hypot(v.x, v.z) || 1)); v.x *= keep; v.z *= keep
      })
    }
  }
}
