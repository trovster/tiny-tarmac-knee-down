import assert from 'node:assert/strict'
import { after, beforeEach, test } from 'node:test'
import { modules } from './harness.mjs'
const { server, result: [{ TRACKS }, { Track, BRIDGE }, { Bike, BIKES, BIKE }, { Race, MANNERS, RIVALS, starsFor, ordinal }, Storage] } = await modules(['game/Tracks', 'game/Track', 'game/Bike', 'game/Race', 'game/Storage'])
after(() => server.close())
const DT = 1 / 120, tracks = TRACKS.map(def => new Track(def)), GO = { steer: 0, throttle: 1, brake: 0, boost: 0 }
const store = new Map()
globalThis.localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
beforeEach(() => store.clear())

test('tracks join up, with room for the barrier inside every corner', () => {
  for (const t of tracks) {
    t.points.forEach((p, i) => {
      const q = t.points[(i + 1) % t.points.length], gap = Math.hypot(q.x - p.x, q.z - p.z)
      assert.ok(Math.abs(gap - t.step) < 0.02, `${t.def.name}: ${gap} m between points at ${(i * t.step).toFixed(0)} m`)
    })
    for (const b of t.bends) assert.ok(b.radius > t.edge + 1, `${t.def.name}: corner at ${b.from.toFixed(0)} m is too tight`)
    const line = t.at(0)
    assert.equal(line.curve, 0); assert.equal(t.at(-32).curve, 0, `${t.def.name}: the grid is on a corner`)
  }
})
test('only the bridge crosses the track, and it is high enough to drive under', () => {
  assert.deepEqual(tracks.filter(t => t.crossing).map(t => t.def.id), ['olive-hills'])
  const { crossing, ...t } = tracks[3], { over, under } = crossing
  assert.ok(tracks[3].at(over).y - tracks[3].at(under).y > 5 && tracks[3].aloft(over) && !tracks[3].aloft(under) && !tracks[3].aloft(over + BRIDGE + 1), t.def.name)
})
test('no two parts of a track overlap, except at the bridge', () => {
  for (const t of tracks) for (let i = 0; i < t.points.length; i += 3) for (let j = 0; j < i; j += 3) {
    if (Math.abs(t.gap(i * t.step, j * t.step)) < 60 || t.crossing && Math.hypot(t.points[i].x - t.crossing.x, t.points[i].z - t.crossing.z) < 45 && Math.abs(t.points[i].y - t.points[j].y) > 2.5) continue
    const gap = Math.hypot(t.points[i].x - t.points[j].x, t.points[i].z - t.points[j].z)
    assert.ok(gap > 2 * t.edge + 4, `${t.def.name}: ${(i * t.step).toFixed(0)} m and ${(j * t.step).toFixed(0)} m are ${gap.toFixed(0)} m apart`)
  }
})
test('a place on the road is found again', () => {
  for (const t of tracks) for (let s = 0; s < t.length; s += 13) for (const d of [-t.half, 0, t.half]) {
    const p = t.beside(s, d), at = t.locate(p.x, p.z, s + 4)
    assert.ok(Math.abs(t.gap(at.s, s)) < 0.4 && Math.abs(at.d - d) < 0.1, `${t.def.name} ${s} ${d}: ${at.s} ${at.d}`)
  }
})
test('leaning right goes right', () => {
  const c = new Bike(tracks[0], BIKES[0]); c.reset(-30, 0)
  for (let i = 0; i < 90; i++) c.step(DT, { ...GO, steer: 1 })
  assert.ok(c.d > 0.5)
})
test('no bike gets past the barriers, whatever it does', () => {
  let seed = 7
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (const t of tracks) for (const def of BIKES) {
    const c = new Bike(t, def); c.reset(0, 0); c.charge = 1
    let drive = GO
    for (let i = 0; i < 120 * 60; i++) {
      if (i % 40 === 0) drive = { steer: Math.round(rand() * 2 - 1), throttle: rand() > 0.1 ? 1 : 0, brake: rand() > 0.85 ? 1 : 0, boost: rand() > 0.6 ? 1 : 0 }
      if (i % 900 === 0) c.charge = 1
      c.step(DT, drive)
      assert.ok(Number.isFinite(c.x + c.z + c.v + c.yaw) && Math.abs(c.d) < t.edgeAt(c.s) && t.distance(c.x, c.z) < t.edge, `${t.def.name} ${def.name}`)
      assert.ok(c.v < BIKE.top * 1.3)
    }
  }
})
/** A bike on its own in the middle of a corner, or on the straight before the line. */
const ride = (seconds, drive, { s = -60, d = 0, v = 30, set = {} } = {}) => { const c = new Bike(tracks[0], BIKES[0]); c.reset(s, d); c.v = v; Object.assign(c, set); for (let i = 0; i < seconds * 120; i++) c.step(DT, drive); return c }
test('leaning takes a moment, and turns the bike more the further it goes', () => {
  const soon = ride(0.1, { ...GO, steer: 1 }), later = ride(0.35, { ...GO, steer: 1 })
  assert.ok(soon.lean > 0 && soon.lean < 0.6 && later.lean > soon.lean, `${soon.lean} then ${later.lean}`)
})
test('braking upright is fine, and braking while leaning right over is not', () => {
  const upright = ride(0.8, { ...GO, throttle: 0, brake: 1 }), lean = { set: { lean: 1 }, v: 32 }, over = ride(0.8, { steer: 1, throttle: 0, brake: 1, boost: 0 }, lean)
  assert.ok(!upright.falls && upright.v < 10); assert.ok(over.falls === 1 && over.oops === 'brakes')
  const c = ride(0.12, { steer: 1, throttle: 0, brake: 1, boost: 0 }, lean); assert.ok(c.wash > 0 && !c.falls)
  for (let i = 0; i < 60; i++) c.step(DT, GO); assert.ok(!c.wash && !c.falls, 'letting go in time saves it')
})
test('no rival has your colour or your number', () => {
  for (const { colour, number } of RIVALS) {
    const [me, ...rest] = new Race(tracks[0], { manners: 0, colour, number }).racers
    assert.ok(me.colour === colour && me.number === number && rest.every(r => r.colour !== colour && r.number !== number))
  }
})
test('a knee on the road fills your boost, which is spent on speed', () => {
  const down = ride(0.4, { ...GO, steer: 1 }, { set: { lean: 1 } }), straight = ride(0.4, GO)
  assert.ok(down.knee === 1 && down.charge > 0.05 && down.scraped > 0.2, `boost: ${down.charge}`); assert.ok(!straight.charge && !straight.knee)
  const quick = ride(1.5, { ...GO, boost: 1 }, { set: { charge: 1 } }), plain = ride(1.5, GO), low = ride(0.4, { ...GO, steer: 1, boost: 1 }, { set: { charge: 1 } }), empty = ride(1.5, { ...GO, boost: 1 })
  assert.ok(quick.v > plain.v + 3 && quick.charge < 0.6, `${quick.v} against ${plain.v}`)
  assert.ok(empty.v === plain.v && !empty.boosting, 'an empty gauge does nothing')
  assert.ok(low.lean < down.lean - 0.3, 'not while leaning')
})
test('grass slows you down, and leaning on it is a mistake', () => {
  const d = tracks[0].half + 2, grass = ride(0.5, GO, { d }), road = ride(0.5, GO)
  assert.ok(grass.grass && !road.grass && grass.v < road.v && !grass.falls)
  const c = new Bike(tracks[0], BIKES[0]); c.reset(20, d); c.v = 30; c.lean = -1; c.yaw -= 0.2 // running wide, and leaning back towards the road
  for (let i = 0; i < 120; i++) c.step(DT, { ...GO, steer: -1 })
  assert.equal(c.oops, 'grass')
})
test('whoever falls off gets back on, facing the right way, and nobody can hit them for a moment', () => {
  const c = ride(0.1, GO); c.fall('wall'); assert.ok(c.down > 0)
  for (let i = 0; i < (BIKE.fall.time + 0.05) * 120; i++) c.step(DT, GO)
  assert.ok(!c.down && c.ghost > 0 && Math.abs(c.d) < c.track.half && Math.abs(Math.sin(c.yaw - c.track.at(c.s).yaw)) < 0.2)
})
test('a tow pulls you along, but only from right behind', () => {
  const run = (gap, d) => {
    const race = new Race(tracks[0], { manners: 0 }); race.countdown = 0; race.racers.length = 2
    const [me, them] = race.racers.map(r => r.bike)
    them.reset(5 + gap, d); me.reset(5, 0); me.v = them.v = 40
    them.step = () => { them.x += Math.sin(them.yaw) * 40 * DT; them.z += Math.cos(them.yaw) * 40 * DT; them.settle() } // keeps going at 40 m/s
    for (let i = 0; i < 90; i++) race.step(DT, GO)
    return me
  }
  const behind = run(10, 0), beside = run(10, 5), far = run(50, 0)
  assert.ok(behind.tow > 0.6 && !beside.tow && !far.tow)
  assert.ok(behind.v > beside.v + 0.2, `${behind.v} against ${beside.v}`)
})
test('hills slow you down going up, and speed you up coming down', () => {
  const t = tracks[1], run = (sign) => { const at = t.points.reduce((a, p) => !p.curve && p.slope * sign > a.slope * sign ? p : a), c = new Bike(t, BIKES[0]); c.reset(t.points.indexOf(at) * t.step, 0); c.v = 30; c.step(DT, GO); return [c.v, at.slope] }
  const [up, climb] = run(1), [down, drop] = run(-1)
  assert.ok(climb > 0.03 && drop < -0.03 && down > up)
})
test('bikes on the bridge and under it miss each other, and bikes on the same road do not', () => {
  const t = tracks[3], { over, under } = t.crossing
  const run = (s, d) => {
    const race = new Race(t, { manners: 0 }); race.countdown = 0; race.racers.length = 2
    const [a, b] = race.racers.map(r => r.bike)
    a.reset(over, 0); b.reset(s, d); race.step(DT)
    return Math.max(a.hit, b.hit, Math.hypot(a.x - t.beside(over, 0).x, a.z - t.beside(over, 0).z))
  }
  assert.ok(run(under, 0) < 0.01); assert.ok(run(over, 0.5) > 0.1)
})
test('driving backwards over the line is not a lap', () => {
  const race = new Race(tracks[0], { manners: 0 }); race.racers.length = 1; race.countdown = 0
  for (let i = 0; i < 120 * 20; i++) { const r = Math.floor(i / 300) % 2; race.step(DT, { steer: 0, throttle: r ? 0 : 0.6, brake: r ? 1 : 0, boost: 0 }) }
  assert.equal(race.player.laps.length, 0)
})
test('everyone finishes every race, and ruder is faster', () => {
  for (const t of tracks) {
    let last = Infinity
    for (const manners of MANNERS.keys()) {
      const race = new Race(t, { manners, auto: true })
      let stuck = 0
      const recover = race.recover.bind(race); race.recover = r => { stuck++; recover(r) }
      while (!race.racers.every(r => r.finish) && race.time < 300) race.step(DT)
      assert.ok(race.racers.every(r => r.finish && r.laps.length === t.def.laps), `${t.def.name} ${manners}`)
      assert.ok(stuck < 3, `${t.def.name} ${manners}: stuck ${stuck} times`)
      const best = Math.min(...race.racers.slice(1).map(r => r.finish))
      assert.ok(best < last, `${t.def.name}: ${manners} isn't faster`); last = best
    }
    for (const bike of BIKES) { // the same driver in the player's bike, on an empty road, beats the fastest rude rival
      const race = new Race(t, { manners: 2, bike, auto: true }); race.racers.length = 1
      while (!race.player.finish) race.step(DT)
      assert.ok(race.player.finish < last * 0.99, `${t.def.name} in ${bike.name}: ${race.player.finish} against ${last}`)
    }
  }
})
test('the same race runs the same way every time', () => {
  const run = () => { const race = new Race(tracks[1], { manners: 1, auto: true }); for (let i = 0; i < 4000; i++) race.step(DT); return race.racers.map(r => r.distance) }
  assert.deepEqual(run(), run())
})
test('a harder win counts for the easier stars', () => {
  assert.deepEqual(starsFor(1, 0), [true, false, false]); assert.deepEqual(starsFor(1, 2), [true, true, true]); assert.deepEqual(starsFor(2, 2), [false, false, false])
  assert.deepEqual([1, 2, 3, 4, 6].map(ordinal), ['1st', '2nd', '3rd', '4th', '6th'])
})
test('a podium opens the next track, bests are kept, and bad data starts fresh', () => {
  const ids = TRACKS.map(t => t.id), { saveRace, unlocked, loadBest } = Storage
  assert.ok(unlocked(ids, 0) && !unlocked(ids, 1))
  saveRace(ids[0], [false, false, false], 4, 90, 28); assert.ok(!unlocked(ids, 1))
  saveRace(ids[0], [true, false, false], 1, 80, 25); assert.ok(unlocked(ids, 1) && !unlocked(ids, 2))
  assert.ok(saveRace(ids[0], [false, false, false], 5, 99, 24).record)
  assert.deepEqual(loadBest(ids[0]), { stars: [true, false, false], place: 1, time: 80, lap: 24 })
  for (const bad of ['{', '{"stars":3}', '[]', '7']) { store.set('tt-knee:track:' + ids[0], bad); assert.equal(loadBest(ids[0]), null) }
})
