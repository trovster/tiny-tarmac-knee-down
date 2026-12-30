/** A track is a closed loop of corners: [x, z, radius of the middle of the road], in metres, east and south. */
export type Corner = [x: number, z: number, radius: number]
export type Light = 'morning' | 'noon' | 'sunset' | 'grey' | 'rain' | 'night'
export type Area = [x0: number, z0: number, x1: number, z1: number]
/** What is built round the track. */
export type Place = 'coast' | 'canyon' | 'dutch' | 'villa' | 'isle' | 'town'
export interface TrackDef {
  id: string; name: string; place: Place
  light: Light
  laps: number
  /** From the middle of the road to the kerb, and from there to the barrier (m). */
  half: number; verge: number
  /** Tyre grip, 1 = dry tarmac. */
  grip: number
  /** The start line, from the first corner along the first straight (m). */
  start: number
  corners: Corner[]
  /** How high the road is (m), at each share of a lap from the start line. Smooth in between. */
  hills?: [at: number, height: number][]
  /** Water with rounded corners: its middle, and half its size each way. */
  lake?: [x: number, z: number, rx: number, rz: number]
  /** For the town: the harbour, and the parks. */
  water?: Area
  parks?: Area[]
}

export const TRACKS: TrackDef[] = [
  { // Phillip Island: long, quick sweeps beside the sea
    id: 'seagull-point', name: 'Seagull Point', place: 'coast', light: 'morning', laps: 3, half: 6.5, verge: 5.5, grip: 1, start: 130,
    corners: [[-200, 92, 34], [112, 92, 38], [196, 30, 34], [126, -14, 24], [204, -92, 32], [92, -112, 36], [30, -34, 34], [-62, -58, 34], [-104, -118, 26], [-206, -104, 34], [-138, -6, 40]],
    hills: [[0, 1], [0.2, 2], [0.36, 5], [0.5, 3], [0.66, 6], [0.85, 2]], lake: [0, 330, 640, 196],
  },
  { // Laguna Seca: up the hill, over the top, and straight down the other side
    id: 'the-plughole', name: 'The Plughole', place: 'canyon', light: 'noon', laps: 3, half: 6, verge: 5, grip: 1, start: 120,
    corners: [[-196, 112, 26], [150, 112, 15], [104, 52, 20], [186, 14, 24], [196, -108, 28], [70, -118, 18], [56, -66, 15], [2, -72, 15], [-14, -14, 20], [-84, -4, 26], [-96, -92, 24], [-200, -98, 26]],
    hills: [[0, 0.5], [0.2, 1.5], [0.36, 7], [0.5, 15], [0.56, 14], [0.66, 4], [0.8, 2.5]],
  },
  { // Assen: flat, wet, and never straight for long
    id: 'dutch-courage', name: 'Dutch Courage', place: 'dutch', light: 'rain', laps: 3, half: 6.5, verge: 5, grip: 0.86, start: 110,
    corners: [[-196, 106, 26], [92, 106, 24], [128, 62, 20], [204, 58, 24], [208, -44, 26], [150, -66, 20], [134, -124, 22], [12, -118, 26], [-20, -70, 18], [-72, -76, 18], [-104, -126, 20], [-204, -116, 26], [-168, -34, 28], [-206, 24, 28]],
    lake: [-10, 6, 128, 13],
  },
  { // Mugello, folded over on itself: a figure of eight, with a viaduct
    id: 'olive-hills', name: 'Olive Hills', place: 'villa', light: 'sunset', laps: 3, half: 6.2, verge: 4.6, grip: 1, start: 90,
    corners: [[-14, 108, 26], [-196, 108, 26], [-212, 40, 22], [-154, 14, 22], [-208, -36, 22], [-164, -98, 28], [-96, -66, 26], [128, 74, 24], [186, 104, 24], [214, 18, 28], [160, -22, 20], [204, -88, 24], [92, -108, 26]],
    hills: [[0, 0.5], [0.18, 3], [0.29, 2], [0.38, 6.8], [0.43, 6.8], [0.53, 1], [0.68, 4], [0.79, 1], [0.92, 0]],
  },
  { // The Isle of Man, but sooner over: a real road, with real walls
    id: 'mind-the-sheep', name: 'Mind the Sheep', place: 'isle', light: 'grey', laps: 2, half: 5.4, verge: 2, grip: 0.97, start: 95,
    corners: [[24, 128, 14], [-90, 124, 40], [-206, 132, 16], [-178, 62, 22], [-214, -6, 24], [-150, -52, 24], [-176, -124, 18], [-66, -132, 30], [-30, -70, 24], [44, -86, 30], [92, -134, 20], [206, -118, 24], [174, -34, 30], [212, 30, 24], [150, 64, 18], [178, 128, 16], [78, 134, 18], [62, 92, 12]],
    hills: [[0, 1], [0.12, 2], [0.26, 6], [0.42, 12], [0.56, 14], [0.7, 8], [0.84, 3]],
  },
  { // Through the city, once everyone has gone home
    id: 'after-hours', name: 'After Hours', place: 'town', light: 'night', laps: 3, half: 6, verge: 1.6, grip: 0.98, start: 120,
    corners: [[-192, 96, 18], [118, 96, 14], [130, 42, 14], [194, 34, 14], [194, -58, 18], [104, -50, 14], [84, -106, 14], [-28, -106, 16], [-46, -44, 14], [-108, -36, 14], [-124, -98, 14], [-192, -92, 16]],
    water: [-340, 118, 340, 200], parks: [[-24, -34, 60, 60]],
  },
]
