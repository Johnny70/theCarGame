import type { Landscape } from './landmarks.ts'
import { ANDERSTORP } from './anderstorp.ts'
import { MONACO } from './monaco.ts'
import { MONZA } from './monza.ts'
import { NURBURGRING } from './nurburgring.ts'
import type { SKIES } from './sky.ts'
import { VISBY } from './visby.ts'

// Banorna. En bana är en rad bitar, separerade med mellanslag:
//   S rak · J ramp (hopp) · L2/R2 snabb sväng · L3/R3 vid sväng (vänster/höger)
// En bana med fri form anger i stället `route`, punkter längs mittlinjen i meter.
// En varvbana måste sluta där den börjar. En sträcka går från start till mål.
export interface TrackDef {
  id: string
  name: string
  laps: number | null // null betyder sträcka från start till mål
  pieces: string // tom när banan har en route
  route?: readonly (readonly [number, number])[]
  checkpointSpacing?: number // meter mellan mellantiderna
  stands?: number // antal läktare; utelämnat ger en vid varje raka
  loopAt?: number // meter längs banan där en loop står, på en raka
  landscape?: Landscape // byggnader och terräng som hör till den riktiga banan
  sky: keyof typeof SKIES
  medals: { gold: number; silver: number; bronze: number } // sekunder
}

export const TRACKS: readonly TrackDef[] = [
  {
    id: 'oval4', // sparade rekord hör till detta id; byt när banan ändras
    name: 'Ovalen',
    sky: 'day',
    laps: 3,
    pieces: 'S S S S S S S S L3 L3 S S S S S S S S L3 L3',
    medals: { gold: 34, silver: 37, bronze: 42 },
  },
  {
    id: 'hoppet1',
    name: 'Hoppet',
    sky: 'sunset',
    laps: null,
    pieces: 'S S S S S S J S S S S S S L3 S S R3 S S S J S S S S S S R2 S L2 S S S',
    medals: { gold: 14.2, silver: 15.5, bronze: 17.5 },
  },
  {
    id: 'serpentin1',
    name: 'Serpentinen',
    sky: 'clear',
    laps: null,
    pieces: 'S S S S L2 R2 S R2 L2 S L3 L3 S S R2 L2 S L2 R2 S R3 R3 S S L2 R2 S S S',
    medals: { gold: 19, silver: 20.5, bronze: 23 },
  },
  {
    id: 'loopen1',
    name: 'Loopen',
    sky: 'clear',
    laps: null,
    pieces: 'S S S S S S S S S S S S S S L3 S S S S S S',
    loopAt: 190,
    checkpointSpacing: 200, // en kontroll, väl efter loopen
    stands: 0,
    medals: { gold: 8.8, silver: 9.4, bronze: 10.5 },
  },
  {
    id: 'anderstorp1',
    landscape: 'anderstorp',
    name: 'Anderstorp',
    sky: 'day',
    laps: 1,
    pieces: '',
    route: ANDERSTORP,
    checkpointSpacing: 600,
    stands: 2, // som i verkligheten mest åskådare vid start och mål, resten är öppna fält
    medals: { gold: 65.5, silver: 71, bronze: 80 },
  },
  {
    id: 'monza1',
    landscape: 'monza',
    name: 'Monza',
    sky: 'sunset',
    laps: 1,
    pieces: '',
    route: MONZA,
    checkpointSpacing: 600,
    stands: 2,
    medals: { gold: 85.5, silver: 93, bronze: 105 },
  },
  {
    id: 'nurburgring1',
    landscape: 'nurburgring',
    name: 'Nürburgring',
    sky: 'day',
    laps: 1,
    pieces: '',
    route: NURBURGRING,
    checkpointSpacing: 1500,
    stands: 2,
    medals: { gold: 315, silver: 345, bronze: 385 },
  },
  {
    id: 'monaco1',
    landscape: 'monaco',
    name: 'Monaco',
    sky: 'clear',
    laps: 1,
    pieces: '',
    route: MONACO,
    checkpointSpacing: 500,
    stands: 2,
    medals: { gold: 68, silver: 74, bronze: 83 },
  },
  {
    id: 'visby1',
    landscape: 'visby',
    name: 'Visby',
    sky: 'clear',
    laps: 1,
    pieces: '',
    route: VISBY,
    checkpointSpacing: 600,
    stands: 2,
    medals: { gold: 55, silver: 60, bronze: 68 },
  },
]

const DEFAULT_TRACK = 'anderstorp1'

export function findTrack(id: string | null): TrackDef {
  return TRACKS.find((track) => track.id === id) ?? TRACKS.find((track) => track.id === DEFAULT_TRACK)!
}
