// Var kulisserna ska stå: läktare vid rakorna och blandat krimskrams längs banan.
import { BARRIER_OFFSET, type Layout, type PathPoint } from './trackBuilder.ts'

export interface Decor {
  model: string
  x: number
  z: number
  turn: number // vridning runt y; modellens +Z vänds mot banan
  scale: number
  radius: number // så mycket plats den tar
}

const STRAIGHT_BEND = 0.15 // radianer en raka får avvika
const STRAIGHT_MIN = 36 // meter
const STAND_SCALE = 12 // även en sektions bredd i meter
const STAND_SECTIONS = 4
const STAND_GAP = 3 // meter mellan sarg och läktare
const PROP_SPACING = 45 // meter längs banan
const CLEARANCE = 2 // meter fritt utanför sargen

// Modell, skala och bredd × djup i modellens egna mått.
const PROPS: readonly (readonly [string, number, number, number])[] = [
  ['tent', 8, 1, 1],
  ['tentClosed', 8, 1, 1],
  ['tentLong', 8, 2, 1],
  ['billboard', 8, 1, 0.5],
  ['billboardLow', 8, 1, 0.5],
  ['bannerTowerRed', 8, 0.4, 0.4],
  ['bannerTowerGreen', 8, 0.4, 0.4],
  ['flagCheckers', 8, 0.2, 0.1],
  ['flagTankco', 8, 0.2, 0.1],
  ['lightPostLarge', 12, 0.4, 0.1],
  ['radarEquipment', 8, 0.6, 0.4],
  ['pitsOffice', 10, 1, 1],
  ['raceCarOrange', 3, 0.75, 1.35],
  ['raceCarGreen', 3, 0.75, 1.35],
]

/** Bitar av banan som går i stort sett rakt fram. */
export function straights(path: readonly PathPoint[]): PathPoint[][] {
  const found: PathPoint[][] = []
  let from = 0
  for (let i = 1; i <= path.length; i++) {
    const first = path[from]
    const p = path[i]
    if (p && p.dx * first.dx + p.dz * first.dz > Math.cos(STRAIGHT_BEND)) continue
    if (path[i - 1].distance - first.distance >= STRAIGHT_MIN) found.push(path.slice(from, i))
    from = i
  }
  return found
}

/** Samma slump varje gång för samma bana. */
function seeded(text: string): () => number {
  let seed = [...text].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 2147483646, 7) + 1
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647
}

/** Platsen `out` meter vid sidan av `p`, vänd mot banan. `side` är 1 eller -1. */
function beside(p: PathPoint, side: number, out: number): { x: number; z: number; turn: number } {
  return { x: p.x + p.dz * side * out, z: p.z - p.dx * side * out, turn: Math.atan2(-side * p.dz, side * p.dx) }
}

export function planDecor(layout: Layout): Decor[] {
  const { path } = layout
  const random = seeded(layout.def.id)
  const placed: Decor[] = []

  const fits = ({ x, z, radius }: Decor, others: readonly Decor[]): boolean =>
    path.every((p) => Math.hypot(p.x - x, p.z - z) >= BARRIER_OFFSET + CLEARANCE + radius) &&
    others.every((o) => Math.hypot(o.x - x, o.z - z) >= o.radius + radius)

  // Läktarna först, helst på utsidan av banan.
  const centerX = path.reduce((sum, p) => sum + p.x, 0) / path.length
  const centerZ = path.reduce((sum, p) => sum + p.z, 0) / path.length
  const radius = STAND_SCALE / 2
  // Start och mål först, sedan de längsta rakorna.
  const length = (part: PathPoint[]): number => part[part.length - 1].distance - part[0].distance
  const atStart = (part: PathPoint[]): number =>
    Number(part.some((p) => Math.hypot(p.x - layout.startLine.x, p.z - layout.startLine.z) < STAND_SCALE))
  const startDistance = path.find((p) => p.x === layout.startLine.x && p.z === layout.startLine.z)!.distance
  const ranked = straights(path).sort((a, b) => atStart(b) - atStart(a) || length(b) - length(a))
  for (const straight of ranked.slice(0, layout.def.stands)) {
    // På startrakan står läktaren vid linjen, annars mitt på rakan.
    const centre = atStart(straight)
      ? Math.max(startDistance, straight[0].distance + (STAND_SECTIONS * STAND_SCALE) / 2)
      : straight[0].distance + length(straight) / 2
    const middle = straight.reduce((best, q) => (Math.abs(q.distance - centre) < Math.abs(best.distance - centre) ? q : best))
    const outer = (middle.x - centerX) * middle.dz - (middle.z - centerZ) * middle.dx >= 0 ? 1 : -1
    const most = Math.min(STAND_SECTIONS, Math.floor(length(straight) / STAND_SCALE))
    let row: Decor[] = []
    // Ryms inte hela raden provas den andra sidan, längre ut och sist färre sektioner.
    for (let sections = most; sections > 0 && !row.length; sections--) {
      for (const [side, extra] of [[outer, 0], [-outer, 0], [outer, 8], [-outer, 8]]) {
        const out = BARRIER_OFFSET + CLEARANCE + radius + STAND_GAP + extra
        const trial = Array.from({ length: sections }, (_, i): Decor => {
          const at = centre + (i - (sections - 1) / 2) * STAND_SCALE
          const p = straight.reduce((best, q) => (Math.abs(q.distance - at) < Math.abs(best.distance - at) ? q : best))
          const spot = beside(p, side, out)
          // Punkterna ligger glest; flytta den sista biten längs rakan.
          spot.x += p.dx * (at - p.distance)
          spot.z += p.dz * (at - p.distance)
          return { model: 'grandStandCovered', ...spot, scale: STAND_SCALE, radius }
        })
        if (trial.every((d) => fits(d, placed))) {
          row = trial
          break
        }
      }
    }
    placed.push(...row)
  }

  let next = 0
  for (const p of path) {
    if (p.distance < next) continue
    next = p.distance + PROP_SPACING * (0.5 + random())
    const [model, scale, width, depth] = PROPS[Math.floor(random() * PROPS.length)]
    const size = (Math.max(width, depth) * scale) / 2
    const spot = beside(p, random() < 0.5 ? 1 : -1, BARRIER_OFFSET + CLEARANCE + size + 1 + random() * 8)
    // Parkerade bilar och tält står lite snett, det ser mindre uppradat ut.
    const decor: Decor = { model, ...spot, turn: spot.turn + (random() - 0.5) * 0.5, scale, radius: size }
    if (fits(decor, placed)) placed.push(decor)
  }
  return placed
}
