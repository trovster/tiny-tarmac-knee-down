// Lets the computer ride whole races and prints how it got on: node tests/play.mjs
import { modules } from './harness.mjs'
const { server, result: [{ TRACKS }, { Track }, { Race, MANNERS, ordinal }, { BIKES }] } = await modules(['game/Tracks', 'game/Track', 'game/Race', 'game/Bike'])
for (const def of TRACKS) {
  const track = new Track(def)
  console.log(`\n${def.name}: ${track.length.toFixed(0)} m, ${track.bends.length} corners`)
  for (const bike of BIKES) { // an empty road: what the bike can do
    const race = new Race(track, { manners: 2, bike, auto: true }); race.racers.length = 1
    let wide = 0, t = 0
    while (!race.player.finish) { race.step(1 / 120); t++; if (race.player.bike.grass) wide++ }
    console.log(`  Alone   ${bike.name.padEnd(8)}      you ${race.player.finish.toFixed(1)}s, best lap ${race.bestLap.toFixed(2)}s, knee ${race.player.bike.scraped.toFixed(1)}s, grass ${(wide / t * 100).toFixed(1)}%, falls ${race.player.bike.falls}`)
  }
  for (const [m, { name }] of MANNERS.entries()) for (const bike of m === 2 ? BIKES : [BIKES[0]]) {
    const race = new Race(track, { manners: m, bike, auto: true })
    let hits = 0, recovered = 0, top = 0
    const recover = race.recover.bind(race); race.recover = r => { recovered++; recover(r) }
    while (!race.racers.every(r => r.finish) && race.time < 400) {
      race.step(1 / 120)
      for (const { bike: c } of race.racers) { if (c.hit > 4) hits++; c.hit = 0 }
      top = Math.max(top, race.player.bike.v)
    }
    const [first] = race.order, why = race.racers.filter(r => r.bike.falls).map(r => `${r.name} ${r.bike.oops}`).join(', ')
    console.log(`  ${name.padEnd(7)} ${bike.name.padEnd(8)} ${ordinal(race.place)}  you ${race.player.finish.toFixed(1)}s, best lap ${race.bestLap.toFixed(2)}s, top ${top.toFixed(0)} m/s | rivals ${race.racers.slice(1).map(r => r.finish.toFixed(1)).join(' ')} | first ${first.name} | hard hits ${hits}, stuck ${recovered}, falls ${race.racers.reduce((n, r) => n + r.bike.falls, 0)} ${why}`)
  }
}
await server.close()
