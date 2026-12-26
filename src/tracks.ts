import type { SKIES } from './sky.ts'

// Banorna. En bana är en rad bitar, separerade med mellanslag:
//   S rak · J ramp (hopp) · L2/R2 snabb sväng · L3/R3 vid sväng (vänster/höger)
// En varvbana måste sluta där den börjar. En sträcka går från start till mål.
export interface TrackDef {
  id: string
  name: string
  laps: number | null // null betyder sträcka från start till mål
  pieces: string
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
    medals: { gold: 38, silver: 41, bronze: 47 },
  },
  {
    id: 'hoppet1',
    name: 'Hoppet',
    sky: 'sunset',
    laps: null,
    pieces: 'S S S S S S J S S S S S S L3 S S R3 S S S J S S S S S S R2 S L2 S S S',
    medals: { gold: 17.5, silver: 19, bronze: 21.5 },
  },
  {
    id: 'serpentin1',
    name: 'Serpentinen',
    sky: 'clear',
    laps: null,
    pieces: 'S S S S L2 R2 S R2 L2 S L3 L3 S S R2 L2 S L2 R2 S R3 R3 S S L2 R2 S S S',
    medals: { gold: 20.2, silver: 21.8, bronze: 24.5 },
  },
]

export function findTrack(id: string | null): TrackDef {
  return TRACKS.find((track) => track.id === id) ?? TRACKS[0]
}
