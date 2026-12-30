// Räknar ut en banas geometri från dess bitar, utan grafik eller fysik.
import { CatmullRomCurve3, Vector3 } from 'three'
import { RACE, ROAD_SCALE } from './config.ts'
import type { LoopSpec } from './loop.ts'
import type { TrackDef } from './tracks.ts'

export const ROAD_WIDTH = ROAD_SCALE
// Kenneys bit roadRamp är 0.25 hög; plattare här, annars flyger bilen för långt i hög fart.
export const RAMP_FLATTEN = 0.6
export const RAMP_HEIGHT = 0.25 * RAMP_FLATTEN * ROAD_SCALE
export const BARRIER_HALF_THICKNESS = 0.5
/** Avstånd från vägens mittlinje till sargens mitt. */
export const BARRIER_OFFSET = ROAD_WIDTH / 2 + BARRIER_HALF_THICKNESS + 0.2

const SAMPLE_SPACING = 2 // meter mellan punkterna längs mittlinjen
const ROUTE_SPACING = 4 // glesare för långa banor, så att sargbitarna inte blir för många
const CHECKPOINT_SPACING = 130 // ungefärligt avstånd mellan mellantiderna
const START_LINE = 3 * ROAD_SCALE // sträcka från banans början till startlinjen
const GATE_HALF_WIDTH = ROAD_WIDTH * 0.8

export interface PathPoint {
  x: number
  z: number
  y: number // vägens höjd
  dx: number // färdriktning
  dz: number
  distance: number
}

export interface Gate {
  x: number
  z: number
  dx: number
  dz: number
  halfWidth: number
}

export interface Placement {
  model: 'roadStraight' | 'roadCornerLarge' | 'roadCornerLarger' | 'roadRamp'
  x: number
  z: number
  turn: number // vridning runt y
}

export interface Segment {
  x: number
  z: number
  tx: number // riktning längs sargen
  tz: number
  length: number
  y: number // vägens höjd intill
  pitch: number // lutning längs sargen
  end: boolean // väggen som stänger en sträcka efter mål
}

export interface Layout {
  def: TrackDef
  path: PathPoint[]
  pieces: Placement[]
  walls: Segment[]
  start: { x: number; y: number; z: number }
  finish: Gate // för varvbanor samma som startlinjen
  checkpoints: Gate[]
  startLine: Gate
  laps: number
  loop: LoopSpec | null
}

/** Antal rutor en kurva upptar per sida. */
const CORNER_TILES = { '2': 2, '3': 3 } as const

export function buildTrack(def: TrackDef): Layout {
  const path: PathPoint[] = []
  const pieces: Placement[] = []
  let x = 0
  let z = -2 * ROAD_SCALE
  let heading = 0
  let distance = 0

  const push = (px: number, pz: number, y: number, h: number): void => {
    const previous = path.at(-1)
    if (previous) distance += Math.hypot(px - previous.x, pz - previous.z)
    path.push({ x: px, z: pz, y, dx: Math.sin(h), dz: Math.cos(h), distance })
  }

  if (def.route) {
    for (const p of routePoints(def.route)) push(p.x, p.z + z, 0, p.heading)
    return finishLayout(def, path, pieces)
  }

  push(x, z, 0, heading)
  for (const token of def.pieces.split(' ')) {
    const dx = Math.sin(heading)
    const dz = Math.cos(heading)
    if (token === 'S' || token === 'J') {
      const ramp = token === 'J'
      pieces.push({
        model: ramp ? 'roadRamp' : 'roadStraight',
        x: x + (dx * ROAD_SCALE) / 2,
        z: z + (dz * ROAD_SCALE) / 2,
        // Rampmodellens höga ände pekar mot -Z.
        turn: ramp ? heading + Math.PI : heading,
      })
      const steps = Math.ceil(ROAD_SCALE / SAMPLE_SPACING)
      for (let i = 1; i <= steps; i++) {
        const along = (ROAD_SCALE * i) / steps
        push(x + dx * along, z + dz * along, ramp ? (RAMP_HEIGHT * i) / steps : 0, heading)
      }
      x += dx * ROAD_SCALE
      z += dz * ROAD_SCALE
      if (ramp) push(x + dx * 0.01, z + dz * 0.01, 0, heading) // hoppkanten
      continue
    }

    const match = /^([LR])([23])$/.exec(token)
    if (!match) throw new Error(`Okänd bit '${token}' i banan ${def.name}`)
    const side = match[1] === 'L' ? 1 : -1
    const tiles = CORNER_TILES[match[2] as '2' | '3']
    const radius = (tiles - 0.5) * ROAD_SCALE
    // Riktningen in mot kurvans mittpunkt.
    const inX = side * dz
    const inZ = side * -dx
    const centerX = x + inX * radius
    const centerZ = z + inZ * radius
    const half = (tiles * ROAD_SCALE) / 2
    const quadrantX = Math.round(dx - inX)
    const quadrantZ = Math.round(dz - inZ)
    pieces.push({
      model: tiles === 2 ? 'roadCornerLarge' : 'roadCornerLarger',
      x: centerX + quadrantX * half,
      z: centerZ + quadrantZ * half,
      turn: Math.atan2(quadrantX, quadrantZ) - Math.atan2(-1, -1),
    })
    const steps = Math.ceil((radius * Math.PI) / 2 / SAMPLE_SPACING)
    for (let i = 1; i <= steps; i++) {
      const a = (i / steps) * (Math.PI / 2)
      x = centerX - inX * radius * Math.cos(a) + dx * radius * Math.sin(a)
      z = centerZ - inZ * radius * Math.cos(a) + dz * radius * Math.sin(a)
      push(x, z, 0, heading + side * a)
    }
    heading += (side * Math.PI) / 2
  }

  return finishLayout(def, path, pieces)
}

/** Jämna punkter längs en mjuk, sluten kurva genom banans punkter. */
function routePoints(route: NonNullable<TrackDef['route']>): { x: number; z: number; heading: number }[] {
  const curve = new CatmullRomCurve3(route.map(([x, z]) => new Vector3(x, 0, z)), true, 'centripetal')
  curve.arcLengthDivisions = route.length * 40
  const count = Math.ceil(curve.getLength() / ROUTE_SPACING)
  return Array.from({ length: count + 1 }, (_, i) => {
    const at = (i % count) / count
    const point = curve.getPointAt(at)
    const tangent = curve.getTangentAt(at)
    return { x: point.x, z: point.z, heading: Math.atan2(tangent.x, tangent.z) }
  })
}

/** Punkten på mittlinjen vid en viss sträcka. */
export function pointAt(path: readonly PathPoint[], distance: number): PathPoint {
  return path.find((p) => p.distance >= distance) ?? path[path.length - 1]
}

function finishLayout(def: TrackDef, path: PathPoint[], pieces: Placement[]): Layout {
  const loop = def.laps !== null
  const length = path[path.length - 1].distance
  const gateAt = (distance: number): Gate => {
    const { x, z, dx, dz } = pointAt(path, distance)
    return { x, z, dx, dz, halfWidth: GATE_HALF_WIDTH }
  }
  const startLine = gateAt(START_LINE)
  const finish = loop ? startLine : gateAt(length - ROAD_SCALE)

  const end = loop ? length + START_LINE : length - ROAD_SCALE
  const count = Math.max(Math.round((end - START_LINE) / (def.checkpointSpacing ?? CHECKPOINT_SPACING)) - 1, 1)
  const checkpoints = Array.from({ length: count }, (_, i) => {
    let distance = START_LINE + ((end - START_LINE) * (i + 1)) / (count + 1)
    // Ingen port mitt i ett hopp.
    while (path.some((p) => p.y > 0 && p.distance > distance - 90 && p.distance < distance + 20)) distance += 20
    return gateAt(distance % length)
  })

  const walls: Segment[] = []
  const wall = (ax: number, az: number, ay: number, bx: number, bz: number, by: number, end = false): void => {
    const run = Math.hypot(bx - ax, bz - az)
    if (run < 0.1) return
    walls.push({
      x: (ax + bx) / 2,
      z: (az + bz) / 2,
      tx: (bx - ax) / run,
      tz: (bz - az) / run,
      length: run,
      y: (ay + by) / 2,
      pitch: Math.atan2(by - ay, run),
      end,
    })
  }
  for (const side of [1, -1]) {
    const edge = path.map((p) => ({ x: p.x + p.dz * side * BARRIER_OFFSET, z: p.z - p.dx * side * BARRIER_OFFSET, y: p.y }))
    for (let i = 1; i < edge.length; i++) wall(edge[i - 1].x, edge[i - 1].z, edge[i - 1].y, edge[i].x, edge[i].z, edge[i].y)
  }
  if (!loop) {
    // Stäng igen båda ändarna.
    for (const p of [path[0], path[path.length - 1]]) {
      const ox = p.dz * BARRIER_OFFSET
      const oz = -p.dx * BARRIER_OFFSET
      wall(p.x - ox, p.z - oz, 0, p.x + ox, p.z + oz, 0, p === path[path.length - 1])
    }
  }

  const behind = pointAt(path, START_LINE - RACE.startSetback)
  return {
    def,
    path,
    pieces,
    walls,
    start: { x: behind.x, y: 0.5, z: behind.z },
    startLine,
    finish,
    checkpoints,
    laps: def.laps ?? 1,
    loop: def.loopAt === undefined ? null : gateAt(def.loopAt),
  }
}
