import { ANDERSTORP } from './anderstorp.ts'
import type { SKIES } from './sky.ts'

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
    id: 'anderstorp1',
    name: 'Anderstorp',
    sky: 'day',
    laps: 1,
    pieces: '',
    route: ANDERSTORP,
    checkpointSpacing: 600,
    stands: 2, // som i verkligheten mest åskådare vid start och mål, resten är öppna fält
    medals: { gold: 65.5, silver: 71, bronze: 80 },
  },
]

export function findTrack(id: string | null): TrackDef {
  return TRACKS.find((track) => track.id === id) ?? TRACKS[0]
}
