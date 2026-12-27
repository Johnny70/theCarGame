// Fjädringen trycks ihop mycket i hög fart. Karossen lyfts då så att hjulen inte går igenom den,
// medan de står kvar mot vägen.
import { RIDE } from './config.ts'

/** `rises` är hur långt varje hjul gått upp från viloläget, i modellens mått. */
export function bodyLift(rises: readonly number[]): number {
  return Math.max(0, ...rises.map((rise) => rise - RIDE.maxWheelRise))
}
