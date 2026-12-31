import { MeshBasicMaterial, OrthographicCamera, Scene, Vector3, WebGLRenderer, WebGLRenderTarget } from 'three'
import { Haptics } from '../Haptics'
import { BikeModel, vehicleMood } from '../bikes'
import { open, UI } from '../ui/UI'
import { World } from '../world/World'
import { Chase } from './Camera'
import { BIKES } from './Bike'
import type { Bike, Oops } from './Bike'
import { headlights, Puffs, Rain, SkidMarks } from './Effects'
import { Input } from './Input'
import { Light } from './Mood'
import { Race, starsFor } from './Race'
import { Sound } from './Sound'
import { Showroom } from './Showroom'
import { loadBest, loadMuted, PODIUM, saveMuted, saveRace } from './Storage'
import { finish, Track } from './Track'
import { TRACKS } from './Tracks'

const STEP = 1 / 120
const ROUTES = TRACKS.map(def => new Track(def))
/** Vibration, in milliseconds on, off, on… */
const FEEL = { kerb: [18, 34], knee: [10, 26], wash: [40, 20], boost: [24, 16], knock: [60], crash: [160, 40, 90, 60, 50], go: [70] }
/** What there is to say about it. */
const OOPS: Record<Oops, string[]> = {
  brakes: ['Not the brakes!', 'Brakes. Mid-bend. Again', 'The front has left'], grass: ['Grass is slippery', 'Lovely lawn', 'Grass, one. You, nil'],
  wall: ['That was a wall', 'It didn’t move', 'Walls always win'], bike: ['Mind their back wheel', 'That one was taken', 'Too close'],
}
type Mode = 'title' | 'garage' | 'playing' | 'paused' | 'results'

export class Game {
  readonly renderer: WebGLRenderer
  readonly input = new Input()
  readonly ui: UI
  readonly view = new Chase()
  race!: Race
  mode: Mode = 'title'
  private scene = new Scene()
  private light: Light
  private world?: World
  /** The next one, going up a few milliseconds at a time so that nothing stutters. */
  private site?: { track: Track; work: Generator<void, World>; world?: World }
  private showroom?: Showroom
  private bikes: BikeModel[] = []
  private beams = headlights(6)
  private skids = new SkidMarks()
  private puffs = new Puffs()
  private rain = new Rain()
  private haptics: Haptics
  private sound?: Sound
  private muted = loadMuted()
  private accumulator = 0
  private last = 0
  private time = 0
  private ending = 0
  private home = 0
  private lamps = -1
  private lap = 1
  private full = false
  private falls = 0
  private wrong = 0
  private spot = new Vector3()
  private told = new Set<string>()
  private ratio = Math.min(devicePixelRatio, 2)
  private slow = 0
  private controller = new AbortController()
  private canvas: HTMLCanvasElement

  constructor(canvas: HTMLCanvasElement, parent: HTMLElement) {
    this.canvas = canvas
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.light = new Light(this.scene, this.renderer)
    this.scene.add(this.beams, this.skids.mesh, this.puffs.mesh, this.rain.mesh)
    this.ui = new UI(parent, this.input, {
      start: () => this.start(), next: () => { this.ui.advance(); this.start() }, resume: () => this.pause(), restart: () => this.start(), menu: () => this.title(),
      pause: () => this.pause(), mute: () => this.mute(), garage: () => this.garage(), turn: by => { this.showroom!.angle += by },
      choose: what => { this.sound?.play('tap'); if (what === 'track') this.plan(ROUTES[this.ui.choice.track]); else if (this.mode === 'garage') this.dress() },
    })
    this.ui.muted(this.muted)
    this.haptics = new Haptics(...this.ui.thumbs)
    const { signal } = this.controller, sizer = new ResizeObserver(() => this.resize())
    sizer.observe(canvas); signal.addEventListener('abort', () => sizer.disconnect())
    addEventListener('blur', () => { if (this.mode === 'playing') this.pause() }, { signal })
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.mode === 'playing') this.pause() }, { signal })
    // Sound needs a tap or key press first, which ?track= skips.
    const wake = () => { if (this.mode === 'playing') this.wake() }
    addEventListener('pointerdown', wake, { signal }); addEventListener('keydown', wake, { signal })
    this.title()
    this.resize()
    this.renderer.setAnimationLoop(() => this.frame())
  }
  private resize() {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight
    if (!w || !h) return
    this.renderer.setPixelRatio(this.ratio); this.renderer.setSize(w, h, false)
    this.view.resize(w, h); this.frameUp()
    this.view.update(this.race.player.bike, 0, true)
    if (this.mode === 'garage') this.show(0); else this.draw()
  }
  /** On the title screen the bike goes where the menu isn't. */
  private frameUp() {
    const wide = this.canvas.clientWidth > this.canvas.clientHeight, title = this.mode === 'title'
    this.view.aside = title && wide ? -0.27 : 0; this.view.lower = title && !wide ? 0.02 : 0
  }
  private wake() { try { this.sound ??= new Sound(this.muted); this.sound.setActive(true) } catch { /* sound is optional */ } }

  /** Starts on a track's world, unless it's the one that is already here. */
  private plan(track: Track) {
    if (this.site?.track === track) return
    this.site?.world?.dispose()
    this.site = this.world?.track === track ? undefined : { track, work: this.raise(track) }
  }
  /** Builds a world, then sends it to the graphics card a piece at a time by drawing each on one unseen dot. */
  private *raise(track: Track): Generator<void, World> {
    const world = yield* World.build(track), dot = new WebGLRenderTarget(1, 1), scene = new Scene(), all = new OrthographicCamera(-2e3, 2e3, 2e3, -2e3, -2e3, 2e3)
    scene.overrideMaterial = new MeshBasicMaterial()
    for (const piece of [...world.root.children]) {
      scene.children = [piece] // borrowed, not moved
      this.renderer.setRenderTarget(dot); this.renderer.render(scene, all); this.renderer.setRenderTarget(null)
      yield
    }
    dot.dispose(); scene.overrideMaterial.dispose()
    return world
  }
  /** Carries on building for a few milliseconds. */
  private build(ms: number) {
    const { site } = this, end = performance.now() + ms
    while (site && !site.world && performance.now() < end) { const r = site.work.next(); if (r.done) site.world = r.value }
  }
  private load(race: Race) {
    this.race = race
    const { def } = race.track
    this.plan(race.track)
    if (this.site) {
      this.world?.root.removeFromParent(); this.world?.dispose()
      this.world = this.site.world ?? finish(this.site.work); this.site = undefined
      this.scene.add(this.world.root)
      const m = this.light.set(def.light)
      this.world.mood(m.glow)
      this.beams.visible = m.glow > 0.4; this.beams.material.color.set(0xffdf9e).multiplyScalar(m.glow ** 2); this.rain.mesh.visible = def.light === 'rain'
    }
    vehicleMood(this.light.current.glow)
    this.bikes.forEach(c => { c.root.removeFromParent(); c.dispose() })
    this.bikes = race.racers.map(r => new BikeModel(r.bike.def, r.colour, r.number))
    this.scene.add(...this.bikes.map(c => c.root))
    this.skids.clear(); this.ui.load(race)
    this.accumulator = 0; this.ending = 0; this.lamps = -1; this.lap = 1; this.full = false; this.falls = 0; this.wrong = 0; this.last = performance.now()
    this.input.clear()
  }
  private get mine() { const { bike } = this.ui.choice; return { bike: BIKES[bike], colour: this.ui.colours[bike], number: this.ui.numbers[bike] } }
  /** The computer races itself behind the title. */
  private demo() {
    this.load(new Race(ROUTES[this.ui.choice.track], { ...this.mine, manners: 1, auto: true, laps: 999 }))
    for (let t = 0; t < 8; t += STEP) this.race.step(STEP) // start in the thick of it
    this.frameUp(); this.view.update(this.race.player.bike, 0, true)
  }
  title() { this.mode = 'title'; this.haptics.stop(); this.sound?.setActive(false); this.ui.lights(-1); this.ui.title(); this.demo() }
  garage() { this.mode = 'garage'; this.wake(); this.sound?.setActive(false); this.sound?.play('tap'); this.showroom ??= new Showroom(); this.dress(); this.ui.garage(); this.last = performance.now() }
  /** Makes the garage while the title is up. */
  private prepare() { this.showroom = new Showroom(); this.dress(); vehicleMood(this.light.current.glow); void this.showroom.warm(this.renderer) }
  private dress() { this.showroom!.dress(this.ui.colours, this.ui.numbers) }
  private show(dt: number) { this.showroom!.render(this.renderer, this.canvas, this.ui.stage, this.ui.windows, this.ui.choice.bike, this.ui.spinning ? dt : 0) }
  start() {
    const { track, manners } = this.ui.choice
    this.mode = 'playing'; this.wake(); this.sound?.play('tap')
    this.load(new Race(ROUTES[track], { ...this.mine, manners }))
    this.ui.toast(''); this.ui.play(); this.ui.update(this.race)
    this.frameUp(); this.view.update(this.race.player.bike, 0, true)
  }
  pause() {
    if (this.mode === 'playing') { this.mode = 'paused'; this.ui.pause(); this.sound?.setActive(false); this.haptics.stop() }
    else if (this.mode === 'paused') { this.mode = 'playing'; this.ui.play(); this.sound?.setActive(true); this.last = performance.now() }
    this.input.clear()
  }
  private mute() { this.muted = !this.muted; saveMuted(this.muted); this.sound?.setMuted(this.muted); this.ui.muted(this.muted) }
  /** Says something once, the first time it matters. */
  private tip(id: string, text: string) { if (this.told.has(id)) return; this.told.add(id); this.ui.toast(text) }

  private finish() {
    const { race } = this, { place, player, manners } = race, id = race.track.def.id, before = (loadBest(id)?.place ?? 9) <= PODIUM || open(this.ui.choice.track + 1)
    const { best, record } = saveRace(id, starsFor(place, manners), place, player.finish, race.bestLap)
    this.mode = 'results'; this.haptics.stop(); this.sound?.setActive(false); this.input.clear()
    if (place <= PODIUM && ROUTES[this.ui.choice.track + 1]) this.plan(ROUTES[this.ui.choice.track + 1]) // most likely what's next
    this.ui.results(race, best.stars, record, !before && place <= PODIUM && this.ui.choice.track < TRACKS.length - 1, i => this.sound?.play('star', i))
  }

  private frame() {
    const now = performance.now(), raw = (now - this.last) / 1000, dt = Math.min(0.1, raw)
    this.last = now
    if (this.input.consume('mute')) this.mute()
    if (this.input.consume('pause')) { if (this.mode === 'garage') this.title(); else if (this.mode === 'playing' || this.mode === 'paused') this.pause() }
    if (this.mode === 'paused' || document.hidden) return
    if (this.mode !== 'playing') this.build(6)
    if (this.mode === 'garage') { this.show(dt); return }
    if (!this.showroom && this.mode === 'title' && this.time > 0.6) this.prepare()
    if (this.mode === 'title' && this.site?.world) { this.demo(); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) this.canvas.animate({ opacity: [0.3, 1] }, 260) }
    const { race } = this, { player } = race, { bike } = player
    if (this.input.consume('reset') && this.mode === 'playing' && !race.countdown && !player.finish && !bike.down) { race.recover(); this.view.update(bike, 0, true) }
    this.time += dt; this.accumulator += dt
    while (this.accumulator >= STEP) { this.input.update(STEP); race.step(STEP, this.input); this.accumulator -= STEP }

    race.racers.forEach((r, i) => {
      this.bikes[i].update(r.bike, dt, this.time); this.skids.update(r.bike, i); this.knocks(r.bike, !i && this.mode === 'playing'); this.smoke(r.bike, this.bikes[i], dt)
    })
    if (this.beams.visible) this.beams.place(race.racers.map(r => r.bike))
    this.puffs.update(dt)
    this.view.update(bike, dt)
    this.world!.update(this.time, dt, bike.s); this.rain.update(dt, this.view.focus)
    if (this.mode === 'playing') {
      this.announce(dt)
      this.sound?.update(bike); this.ui.update(race)
      this.haptics.loop(bike.wash > 0.3 ? FEEL.wash : bike.boosting ? FEEL.boost : bike.knee ? FEEL.knee : bike.kerb && bike.v > 6 ? FEEL.kerb : undefined)
      if (player.finish && (this.ending += dt) > 2.2) this.finish()
    }
    if (this.mode === 'results' && this.home !== (this.home = race.racers.filter(r => r.finish).length)) this.ui.order(race)
    this.draw()
    this.adapt(raw)
  }
  /** The start lights, laps, the finish, and a word of advice. */
  private announce(dt: number) {
    const { race } = this, { player } = race, { bike } = player
    const lamps = race.countdown > 0 ? Math.max(0, Math.min(3, Math.ceil(3 - race.countdown / 0.9))) : -1 // a light every 0.9 s, and go on the next beat
    if (lamps !== this.lamps) {
      if (lamps > 0) this.sound?.play('light')
      if (lamps < 0) { this.sound?.play('go'); this.haptics.play(FEEL.go); this.ui.toast('Go!') }
      this.lamps = lamps; this.ui.lights(lamps)
    }
    if (race.countdown) return
    if (player.laps.length + 1 > this.lap) {
      this.lap = player.laps.length + 1
      if (player.finish) { this.ui.toast(['Nobody saw that coming', 'You won!', 'Second. Hmm', 'Third! Podium!'][race.place] ?? 'Over the line'); this.sound?.play('finish'); this.puffs.burst(bike.x, bike.y + 2, bike.z, [0xffbe3d, 0xfff6e4, 0x7fd8f5, 0x37b78c], 40, 0.3, 12) }
      else { this.sound?.play('lap'); this.ui.toast(this.lap === race.laps ? 'Last lap!' : `Lap ${this.lap}`) }
    }
    const touch = document.body.classList.contains('touch')
    if (bike.falls > this.falls) {
      this.falls = bike.falls; this.sound?.play('fall'); this.haptics.play(FEEL.crash); this.view.shake(0.8)
      const why = OOPS[bike.oops!]; this.ui.toast(why[(bike.falls - 1) % why.length], true)
    } else if (bike.wash > 0.4 && bike.braking) this.warn('Off the brakes!')
    if (race.time > 3) this.tip('lean', 'Lean right over: a knee down fills your boost')
    if (bike.charge > 0.3 && !bike.curve && Math.abs(bike.lean) < 0.2 && bike.v > 20 && !bike.boosting) this.tip('boost', touch ? 'Straight ahead? Hold Boost' : 'Straight ahead? Hold B to boost')
    if (race.time > 16) this.tip('brakes', 'Brake before the bend, never in it')
    if (bike.tow > 0.7) this.tip('tow', 'Tuck in behind for a tow, then pull out and pass')
    if (bike.charge >= 1 && !this.full) this.sound?.play('full')
    this.full = bike.charge >= 1
    // Facing the wrong way, and getting further.
    this.wrong = Math.abs(bike.angle) > 2 && bike.v > 3 ? this.wrong + dt : 0
    if (this.wrong > 0.8) { this.wrong = -3; this.ui.toast('Other way!', true) }
  }
  private warned = 0
  /** Says something that can't wait, though not more than once a second. */
  private warn(text: string) { if (this.time - this.warned > 1 || this.time < this.warned) { this.warned = this.time; this.ui.toast(text, true) } }
  private knocks(c: Bike, mine: boolean) {
    if (c.hit < 1.5) { c.hit = 0; return }
    const power = c.hit; c.hit = 0
    if (power > 3) this.puffs.burst(c.x, c.y + 0.6, c.z, [0xffe3a6, 0xffbe3d, 0xb9afa3], Math.min(12, power), 0.14, 6)
    if (!mine) return
    this.sound?.play('bump', power); this.haptics.play(power > 9 ? FEEL.crash : FEEL.knock); if (power > 3) this.view.shake(power * 0.055)
  }
  private smoke(c: Bike, model: BikeModel, dt: number) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), { place, light } = this.race.track.def, some = (n: number) => Math.random() < dt * n, any = () => Math.random() - 0.5
    const x = c.x - fx * 0.9, z = c.z - fz * 0.9, y = c.y + 0.2
    if (light === 'rain' && c.v > 10 && some(c.v * 1.1)) this.puffs.add(x - fx * 0.4 + any() * 0.3, y, z - fz * 0.4 + any() * 0.3, 0xc3d3de, 0.14 + c.v * 0.006, 0.42, -fx * 3, 1.9, -fz * 3) // spray
    else if (c.slide > 0.25 && some(26 * c.slide)) this.puffs.add(x, y, z, 0xf0ebe0, 0.18 + Math.random() * 0.3, 0.6, 0, 0.6, 0)
    if (c.grass && c.v > 5 && some(34)) this.puffs.add(x, y, z, place === 'town' ? 0xb9afa3 : place === 'canyon' ? 0xcfae74 : 0x9aa35c, 0.13 + Math.random() * 0.22, 0.6, any() * 3, 2.2, any() * 3, 5) // grass and dirt
    if (c.knee && some(light === 'rain' ? 22 : 70)) { const k = model.spark(this.spot); this.puffs.add(k.x, c.y + 0.12, k.z, Math.random() < 0.6 ? 0xffc65a : 0xfff6e4, 0.07 + Math.random() * 0.06, 0.4, fx * c.v * 0.35 + any() * 4, 1.4 + Math.random() * 2.2, fz * c.v * 0.35 + any() * 4, 9) } // the knee
    if (c.down > 0 && c.v > 3 && some(80)) this.puffs.add(c.x + any(), c.y + 0.1, c.z + any(), Math.random() < 0.6 ? 0xffb04a : 0xfff0c0, 0.09, 0.45, fx * c.v * 0.5 + any() * 6, 2 + Math.random() * 3, fz * c.v * 0.5 + any() * 6, 9)
    if ((c.tow > 0.4 || c.boosting) && some(24)) { const o = any() * 1.6; this.puffs.add(c.x + fx * 1.8 + fz * o, c.y + 0.5 + Math.random() * 0.9, c.z + fz * 1.8 - fx * o, 0xffffff, 0.05, 0.3, fx * c.v * 0.25, 0, fz * c.v * 0.25) } // rushing air
  }
  private draw() { this.light.follow(this.view.focus, this.view.reach); this.renderer.render(this.scene, this.view.camera) }
  /** Lowers the resolution, a step at a time, if the device can't keep up. */
  private adapt(raw: number) {
    this.slow = raw > 0.2 ? this.slow : this.slow * 0.98 + raw * 0.02
    if (this.slow > 1 / 45 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.25); this.slow = 1 / 60; this.renderer.setPixelRatio(this.ratio); this.draw() }
  }
  /** For development and the artwork: draws this moment, and stops. */
  hold() { this.renderer.setAnimationLoop(null); this.last = performance.now() }
  dispose() { this.controller.abort(); this.renderer.setAnimationLoop(null); this.input.dispose(); this.sound?.dispose(); this.world?.dispose(); this.renderer.dispose(); this.ui.root.remove() }
}
