// Ovalens geometri, utan grafik. Bilen startar i origo och kör mot +Z, kurvorna går åt vänster (+X).
import { RACE, ROAD_SCALE } from './config.ts'

const STRAIGHT_TILES = 8
export const ROAD_WIDTH = ROAD_SCALE
export const TURN_RADIUS = 2.5 * ROAD_SCALE // Kenneys bit roadCornerLarger
export const STRAIGHT_START = -2 * ROAD_SCALE
export const STRAIGHT_END = STRAIGHT_START + STRAIGHT_TILES * ROAD_SCALE
export const BACK_STRAIGHT_X = 2 * TURN_RADIUS
export const START_LINE_Z = ROAD_SCALE

/** En linje tvärs över banan som ska passeras i riktningen (dx, dz). */
export interface Gate {
  x: number
  z: number
  dx: number
  dz: number
  halfWidth: number
}

const halfWidth = ROAD_WIDTH * 0.8 // lite marginal utanför kantlinjerna
const middleZ = (STRAIGHT_START + STRAIGHT_END) / 2

export const START_GATE: Gate = { x: 0, z: START_LINE_Z, dx: 0, dz: 1, halfWidth }

export const CHECKPOINTS: readonly Gate[] = [
  { x: TURN_RADIUS, z: STRAIGHT_END + TURN_RADIUS, dx: 1, dz: 0, halfWidth },
  { x: BACK_STRAIGHT_X, z: middleZ, dx: 0, dz: -1, halfWidth },
  { x: TURN_RADIUS, z: STRAIGHT_START - TURN_RADIUS, dx: -1, dz: 0, halfWidth },
]

/** Riktningen bort från ovalens inre vid en punkt, och avståndet från vägens mittlinje (positivt utåt). */
export function outwardNormal(x: number, z: number): { nx: number; nz: number; offset: number } {
  const dx = x - TURN_RADIUS
  const dz = z - Math.min(Math.max(z, STRAIGHT_START), STRAIGHT_END)
  const distance = Math.hypot(dx, dz)
  if (distance === 0) return { nx: 1, nz: 0, offset: -TURN_RADIUS }
  return { nx: dx / distance, nz: dz / distance, offset: distance - TURN_RADIUS }
}

/** Där bilen står när ett försök börjar. */
export const START_POSITION = { x: 0, y: 0.5, z: START_LINE_Z - RACE.startSetback }
