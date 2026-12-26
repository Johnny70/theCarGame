// Sargarnas läge längs ovalen, utan grafik eller fysik.
import { ROAD_WIDTH, STRAIGHT_END, STRAIGHT_START, TURN_RADIUS } from './track.ts'

export const BARRIER_HALF_THICKNESS = 0.5
/** Avstånd från vägens mittlinje till sargens mitt. */
export const BARRIER_OFFSET = ROAD_WIDTH / 2 + BARRIER_HALF_THICKNESS + 0.2
const PIECE_LENGTH = 2

export interface Segment {
  x: number
  z: number
  tx: number // riktning längs sargen
  tz: number
  length: number
}

/** Punkter runt en oval med radien `radius`, moturs från startrakans början. */
function outline(radius: number): [number, number][] {
  const points: [number, number][] = []
  const straight = (x: number, from: number, to: number): void => {
    const pieces = Math.ceil(Math.abs(to - from) / PIECE_LENGTH)
    for (let i = 0; i < pieces; i++) points.push([x, from + ((to - from) * i) / pieces])
  }
  const turn = (z: number, startAngle: number): void => {
    const pieces = Math.ceil((Math.PI * radius) / PIECE_LENGTH)
    for (let i = 0; i < pieces; i++) {
      const a = startAngle + (Math.PI * i) / pieces
      points.push([TURN_RADIUS - Math.cos(a) * radius, z + Math.sin(a) * radius])
    }
  }
  straight(TURN_RADIUS - radius, STRAIGHT_START, STRAIGHT_END)
  turn(STRAIGHT_END, 0)
  straight(TURN_RADIUS + radius, STRAIGHT_END, STRAIGHT_START)
  turn(STRAIGHT_START, Math.PI)
  return points
}

/** Bitarna i inner- och yttersargen. */
export function barrierSegments(): Segment[] {
  return [TURN_RADIUS - BARRIER_OFFSET, TURN_RADIUS + BARRIER_OFFSET].flatMap((radius) => {
    const points = outline(radius)
    return points.map(([x, z], i) => {
      const [nextX, nextZ] = points[(i + 1) % points.length]
      const length = Math.hypot(nextX - x, nextZ - z)
      return { x: (x + nextX) / 2, z: (z + nextZ) / 2, tx: (nextX - x) / length, tz: (nextZ - z) / length, length }
    })
  })
}
