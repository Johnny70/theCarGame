// Fjädringen trycks ihop mycket i hög fart. Karossen lyfts då så att hjulen inte går igenom den,
// medan de står kvar mot vägen.
import { CAR_SCALE, KART, RACE, RIDE } from './config.ts'

/** `rises` är hur långt varje hjul gått upp från viloläget, i modellens mått. */
export function bodyLift(rises: readonly number[]): number {
  return Math.max(0, ...rises.map((rise) => rise - RIDE.maxWheelRise))
}

/** Karossens höjd i meter: fjädringens lyft och hoppet in i en kartsladd läggs ihop. */
export function bodyHeight(lift: number, hop: number): number {
  return lift * CAR_SCALE + hop * KART.hopHeight
}

export interface Drop {
  height: number // meter över marken
  roll: number // radianer runt längdaxeln
}

/**
 * Bilen hänger i luften och sänks med ett helt varv i sidled under nedräkningen, så att den
 * står på marken en stund före "kör". `left` och `total` är nedräkningens sekunder.
 */
export function dropPose(left: number, total: number): Drop {
  const part = Math.min(Math.max((total - left) / (total - RACE.dropDoneBefore), 0), 1)
  return {
    height: RACE.dropHeight * (1 - part * part), // tar fart mot slutet, så att den slår i backen
    roll: part === 1 ? 0 : part * part * (3 - 2 * part) * Math.PI * 2,
  }
}
