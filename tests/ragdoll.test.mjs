import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { modules } from './harness.mjs'
const { server, result: [{ HEAD, HIP, SHOULDER, Ragdoll, facing, joints }] } = await modules(['Ragdoll'])
after(() => server.close())
/** Sitting up, a metre off the ground: hips, shoulders, head, elbows, hands, knees, feet. */
const SEAT = [[-0.1, 1, 0], [0.1, 1, 0], [-0.2, 1.5, 0.1], [0.2, 1.5, 0.1], [0, 1.75, 0.15], [-0.4, 1.3, 0.3], [0.4, 1.3, 0.3], [-0.3, 1.2, 0.55], [0.3, 1.2, 0.55], [-0.25, 0.9, 0.4], [0.25, 0.9, 0.4], [-0.2, 0.45, 0.3], [0.2, 0.45, 0.3]]
/** Somebody thrown at 20 m/s, and how they were each frame after that. */
function fall(ground, dt = 1 / 60, seconds = 1.6) {
  const doll = new Ragdoll(), [push, spin] = joints(), frames = []
  doll.at.forEach((p, i) => p.set(...SEAT[i])); push.set(2, 3, 20); spin.set(6, 2, 1)
  const long = [doll.at[HIP].distanceTo(doll.at[SHOULDER]), doll.at[HEAD].distanceTo(doll.at[SHOULDER]), doll.at[HIP].distanceTo(doll.at[9])]
  doll.throw(push, spin)
  for (let t = 0; t < seconds; t += dt) { doll.step(dt, ground, 40); frames.push(doll.at.map(p => p.clone())) }
  return { doll, long, frames }
}
for (const [name, slope] of [['flat ground', 0], ['a slope down', -0.35], ['a slope up', 0.35]]) for (const fps of [10, 30, 60, 144]) test(`whoever falls on ${name} stays on top of it and in one piece, at ${fps} frames a second`, () => {
  const ground = p => p.z * slope, { long, frames } = fall(ground, 1 / fps)
  for (const at of frames) {
    for (const p of at) assert.ok(p.y > ground(p) - 0.001 && Number.isFinite(p.x + p.y + p.z), 'underground')
    ;[at[HIP].distanceTo(at[SHOULDER]), at[HEAD].distanceTo(at[SHOULDER]), at[HIP].distanceTo(at[9])].forEach((l, i) => assert.ok(Math.abs(l - long[i]) < 0.09, `bone ${i}: ${l} instead of ${long[i]}`))
  }
})
test('they tumble, slow down, and end up lying down', () => {
  const { frames } = fall(() => 0, 1 / 60, 2.5), [across, up, ahead] = joints(), tops = frames.map(at => { facing(at, across, up, ahead); return up.y })
  assert.ok(Math.min(...tops) < -0.3, 'never upside down'); assert.ok(Math.abs(tops.at(-1)) < 0.75, `still up: ${tops.at(-1)}`)
  const pace = frames.at(-1)[HIP].distanceTo(frames.at(-13)[HIP]) / 0.2
  assert.ok(pace < 1.5, `still going at ${pace} m/s`)
})
test('the barriers keep them in', () => {
  const { frames } = fall(p => { p.z = Math.min(p.z, 6); return 0 })
  assert.ok(frames.every(at => at.every(p => p.z < 6.001)))
})
test('getting back on ends where they were sitting', () => {
  const { doll } = fall(() => 0), seat = joints(), still = { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] }
  seat.forEach((p, i) => p.set(...SEAT[i]))
  doll.climb(seat, still, 1).forEach((p, i) => assert.ok(p.distanceTo(seat[i]) < 1e-9)); doll.climb(seat, still, 0).forEach((p, i) => assert.ok(p.distanceTo(doll.at[i]) < 1e-9))
})
