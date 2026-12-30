import { PerspectiveCamera, Vector3 } from 'three'
import type { Bike } from './Bike'
import { BIKE } from './Bike'
import { wrap } from './Track'

const TILT = 55 * Math.PI / 180, FOV = 40, LOW = 17, HIGH = 27
const o3 = new Vector3()
const VIEW = 2 * Math.tan(FOV / 2 * Math.PI / 180) // metres seen from top to bottom, per metre away
const NARROWEST = 14 // always show at least this many metres across, so portrait pulls back

/** Behind and above the bike, turning as the bike turns, and tipping a little when it leans. */
export class Chase {
  readonly camera = new PerspectiveCamera(FOV, 1, 4, 300)
  readonly focus = new Vector3()
  /** How far away the edge of the picture is (m), for fitting shadows. */
  reach = 40
  /** Share of the picture's width and height to move the bike right and down by, for the title screen. */
  aside = 0; lower = 0
  private yaw = 0
  private roll = 0
  /** What's left of the last jump: getting back on moves the bike, and the camera catches up. */
  private slip = new Vector3(); private last = new Vector3()
  private away = LOW
  private lead = 0
  private jolt = 0
  private aspect = 1
  resize(width: number, height: number) { this.aspect = width / height; this.camera.aspect = this.aspect; this.camera.updateProjectionMatrix() }
  shake(amount: number) { this.jolt = Math.min(1, Math.max(this.jolt, amount)) }
  update(c: Bike, dt: number, snap = false) {
    const pace = Math.min(1.15, Math.max(0, c.v) / BIKE.top), ease = (rate: number) => snap ? 1 : 1 - Math.exp(-rate * dt)
    this.yaw = wrap(this.yaw + wrap(c.yaw - this.yaw) * ease(4.6)); this.roll += (c.lean * pace * 0.07 - this.roll) * ease(4)
    const jump = Math.hypot(c.x - this.last.x, c.z - this.last.z)
    if (snap) this.slip.set(0, 0, 0); else if (jump > Math.abs(c.v) * dt + 0.6) this.slip.add(this.last).sub(o3.set(c.x, 0, c.z))
    this.last.set(c.x, 0, c.z); this.slip.multiplyScalar(Math.exp(-5 * dt))
    this.away += (Math.max(LOW + (HIGH - LOW) * pace, NARROWEST / (VIEW * this.aspect)) - this.away) * ease(1.6)
    this.lead += (3 + Math.max(0, c.v) * 0.12 - this.lead) * ease(2.2)
    const deep = this.away * VIEW, wide = deep * this.aspect, sin = Math.sin(this.yaw), cos = Math.cos(this.yaw)
    this.reach = Math.hypot(deep * 1.6, wide) / 2 + 10
    const lead = this.lead - deep * this.lower, side = wide * this.aside
    this.focus.set(c.x + this.slip.x + sin * lead + cos * side, this.focus.y + (c.y - this.focus.y) * ease(5), c.z + this.slip.z + cos * lead - sin * side)
    this.jolt *= Math.exp(-5 * dt)
    const t = performance.now() / 1000, sx = Math.sin(t * 61) * this.jolt * 0.5, sz = Math.cos(t * 47) * this.jolt * 0.5
    const back = Math.sin(TILT) * this.away
    this.camera.position.set(this.focus.x - sin * back + sx, this.focus.y + Math.cos(TILT) * this.away, this.focus.z - cos * back + sz)
    this.camera.lookAt(this.focus.x + sx, this.focus.y, this.focus.z + sz); this.camera.rotateZ(this.roll)
  }
}
