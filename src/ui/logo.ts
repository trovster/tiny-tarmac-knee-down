const FONT = 'font-family="Barlow, sans-serif" font-weight="900" font-style="italic"'
/** A waving chequered flag, 5 squares by 3: `at` is a point on the cloth, from 0 to 1 each way. */
const at = (u: number, v: number) => `${(-17 + 122 * u - 9 * v).toFixed(1)} ${(46 + 72 * v - 8 * Math.sin(2 * Math.PI * u)).toFixed(1)}`
const cloth = (u0: number, u1: number, v0: number, v1: number) => {
  const across = Array.from({ length: 9 }, (_, i) => u0 + (u1 - u0) * i / 8)
  return `M${[...across.map(u => at(u, v0)), ...across.reverse().map(u => at(u, v1))].join('L')}z`
}
const SQUARES = Array.from({ length: 15 }, (_, i) => [i % 5, Math.floor(i / 5)]).filter(([x, y]) => (x + y) % 2 === 0).map(([x, y]) => cloth(x / 5, (x + 1) / 5, y / 3, (y + 1) / 3)).join('')
const POLE = 'M-35 168L-16 42'
/** The chequered flag, the same on every racing game in the series. */
export const FLAG = `<path d="${POLE}" stroke="#1d1e23" stroke-width="18" stroke-linecap="round"/><path d="${POLE}" stroke="#7b8594" stroke-width="7" stroke-linecap="round"/>
    <path fill="#fff" d="${cloth(0, 1, 0, 1)}"/><path fill="#1d1e23" d="${SQUARES}"/><path fill="none" stroke="#1d1e23" stroke-width="7" stroke-linejoin="round" d="${cloth(0, 1, 0, 1)}"/>`
/** The app icon: a racing motorbike from the side with its rider tucked in, on a kerb, about 300 × 250 with its outline. */
const BODY = 'M2 84l66 14q22-20 58-15l44 2q34 10 44 36l-32 4-22 46q-34 14-68-2l4-38-40-14z', ARM = 'M106 152L42 160', FORK = 'M184 112L198 160'
const BACK = 'M64 84Q92 46 138 64', SLEEVE = 'M134 70L150 96L178 96', LEG = 'M66 88L118 112L86 142', HEAD = '<circle cx="162" cy="58" r="21"'
const wheel = (x: number, r = 36) => `<circle cx="${x}" cy="160" r="${r}"`
/** A line with an ink edge. */
const limb = (d: string, colour: string, w: number) => `<path fill="none" stroke-linecap="round" stroke-width="${w + 14}" d="${d}"/><path fill="none" stroke="${colour}" stroke-linecap="round" stroke-width="${w}" d="${d}"/>`
/** The bike on its own, without the flag or the ground, and the white border that goes behind it: for the icon and the logo. */
const BIKE = `<g stroke="#1d1e23" stroke-width="8" stroke-linejoin="round">
    ${wheel(42)} fill="#2f3138"/>${wheel(198)} fill="#2f3138"/>
    ${limb(ARM, '#7b8594', 7)}${limb(FORK, '#ffbe3d', 7)}${wheel(42, 14)} fill="#ffbe3d"/>${wheel(198, 14)} fill="#ffbe3d"/>
    <path fill="#ff9b8a" d="${BODY}"/><circle cx="140" cy="140" r="17" fill="#fff"/>
    ${limb(BACK, '#fff6e4', 26)}${limb(LEG, '#fff6e4', 17)}${limb(SLEEVE, '#fff6e4', 13)}
    ${HEAD} fill="#7fd8f5"/><path fill="#1d1e23" stroke="none" d="M164 48h18q4 9 0 16h-18z"/>
  </g>`
const OUTLINE = `<g><path d="${BODY}"/>${wheel(42)}/>${wheel(198)}/><path stroke-linecap="round" stroke-width="64" fill="none" d="${BACK}"/>${HEAD}/></g>`
export const ICON = `
  <g fill="#fff" stroke="#fff" stroke-width="26" stroke-linejoin="round"><path d="M-19 195h272v26H-19zM42 160h156v36H42z"/>${OUTLINE}<path transform="translate(100 -38) scale(1.02)" d="${cloth(0, 1, 0, 1)}"/><path d="M64 133L84 5"/></g>
  <g transform="translate(100 -38) scale(1.02)">${FLAG}</g>
  <g stroke="#1d1e23" stroke-width="8" stroke-linejoin="round">
    <path fill="#fff" d="M-19 195h272v26H-19z"/><path fill="#d8352c" stroke="none" d="M-11 199h42v18h-42zM75 199h42v18H75zM161 199h42v18h-42z"/><path fill="none" d="M-19 195h272v26H-19z"/>
  </g>
  ${BIKE}`
/** Where they stand on the logo: the flag is in the same place on every racing game, and stays inside the end of the slab under it. */
const BIKE_AT = 'translate(561 9) scale(.96)', FLAG_AT = 'translate(860 34) scale(.95)'
/** The tagline, and again with a narrower outline: the wide one alone leaves see-through specks inside letters like o. */
const outlined = (text: string) => text + text.replace('stroke-width="14"', 'stroke-width="7"')
/** The title lockup: Tiny Tarmac's road-sign slabs with the bike and the chequered flag, and a plate for the game's name. */
export const LOGO = `<svg class="logo-art" viewBox="0 -28 1000 628" role="img" aria-label="Tiny Tarmac: Knee Down">
  <g transform="rotate(-3 500 300)">
    <g fill="#fff" stroke="#fff" stroke-width="34" stroke-linejoin="round"><path d="M78 66h432l-22 146H56zM52 200h922l-34 224H18z"/><g transform="${FLAG_AT}"><path d="${cloth(0, 1, 0, 1)}"/><path d="${POLE}" stroke-width="50" stroke-linecap="round"/></g><g transform="${BIKE_AT}">${OUTLINE}<path d="M42 160h156v36H42z"/></g><path d="M196 414h610l-14 102H182z"/></g>
    <path fill="#26272d" d="M78 66h432l-22 146H56zM52 200h922l-34 224H18z"/>
    <path fill="#34353d" d="M66 372h880l-8 52H18l4-24z"/>
    <g fill="#f3ead6"><path d="M66 387h70l-2 12H64zM186 387h70l-2 12h-70zM306 387h70l-2 12h-70zM426 387h70l-2 12h-70zM546 387h70l-2 12h-70zM666 387h70l-2 12h-70zM786 387h70l-2 12h-70z"/></g>
    <g ${FONT}>
      <text x="92" y="190" font-size="156" fill="#ffbe3d" textLength="372" lengthAdjust="spacingAndGlyphs">TINY</text>
      <text x="58" y="364" font-size="216" fill="#fff" textLength="872" lengthAdjust="spacingAndGlyphs">TARMAC</text>
    </g>
    <g transform="${FLAG_AT}">${FLAG}</g>
    <g transform="${BIKE_AT}">${BIKE}</g>
    <path fill="#ff9b8a" stroke="#26272d" stroke-width="10" stroke-linejoin="round" d="M196 416h610l-14 100H182z"/>
    <text x="494" y="497" text-anchor="middle" ${FONT} font-size="90" fill="#26272d" textLength="520" lengthAdjust="spacingAndGlyphs">KNEE DOWN</text>
    ${outlined(`<text x="494" y="578" text-anchor="middle" ${FONT} font-size="44" fill="#fff6e4" stroke="#26272d" stroke-width="14" stroke-linejoin="round" paint-order="stroke">Lean on me.</text>`)}
  </g></svg>`
