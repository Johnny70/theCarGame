// Enkla byggnader och terräng som påminner om de klassiska banorna. Här räknas bara ut vad som
// ska stå var; allt är klossar, cylindrar, koner och kupoler som landmarkView.ts ritar.
import { BARRIER_OFFSET, type Layout, type PathPoint, pointAt } from './trackBuilder.ts'
import { straights } from './decorPlan.ts'
import { VISBY_CATHEDRAL, VISBY_RUINS, VISBY_TOWERS, VISBY_WALL, VISBY_WEST } from './visby.ts'

export type Landscape = 'monaco' | 'monza' | 'nurburgring' | 'anderstorp' | 'visby'

export type Finish = 'cottage' | 'ground' | 'wall' | 'roof' | 'stone' | 'metal' | 'concrete' | 'leaves'
  | 'limestone' | 'boatHull' | 'boatCabin' | 'boatDeck'

export interface Part {
  finish?: Finish // fototextur; utan den ritas delen enfärgad. Färgen tonar fotot
  shape: 'box' | 'cylinder' | 'cone' | 'dome' | 'vault' | 'gable' // vault och gable ligger längs z
  color: number
  x: number
  y: number // underkant
  z: number
  w: number
  h: number
  d: number
  turn: number // vridning runt y
  tilt: number // lutning runt delens egen längdaxel, för den doserade kurvan
}

export const CLEAR_HEIGHT = 7 // meter; lägre än så får inget stå över vägen

type Shape = Partial<Part> & Pick<Part, 'w' | 'h' | 'd' | 'color'>
const part = (p: Shape): Part => ({ shape: 'box', x: 0, y: 0, z: 0, turn: 0, tilt: 0, ...p })

/** Vrider och flyttar delar från egna koordinater till världens. */
function put(parts: readonly Part[], x: number, z: number, turn: number): Part[] {
  const cos = Math.cos(turn)
  const sin = Math.sin(turn)
  return parts.map((p) => ({ ...p, x: x + p.x * cos + p.z * sin, z: z - p.x * sin + p.z * cos, turn: p.turn + turn }))
}

/** Vågrätt avstånd från en punkt till delens bottenyta, 0 inuti den. */
export function distanceTo(p: Part, x: number, z: number): number {
  const dx = x - p.x
  const dz = z - p.z
  const cos = Math.cos(p.turn)
  const sin = Math.sin(p.turn)
  const along = Math.abs(dx * cos - dz * sin) - p.w / 2
  const across = Math.abs(dx * sin + dz * cos) - p.d / 2
  return Math.hypot(Math.max(along, 0), Math.max(across, 0))
}

const onRoad = (parts: readonly Part[], path: readonly PathPoint[]): boolean =>
  parts.some((p) => p.y < CLEAR_HEIGHT && path.some((q) => distanceTo(p, q.x, q.z) < BARRIER_OFFSET + 0.5))

// --- Byggstenar, ritade med framsidan mot +Z ---

const PASTELS = [0xe8c39e, 0xf1e3c6, 0xd9a58b, 0xc8d3d9, 0xf2d27a, 0xe4b7a0]
const ROOF = 0xffffff // takpannorna har sin egen färg
const GLASS = 0x2f4156
const STONE = 0xffffff

const FLOOR = 3.5 // meter, samma som en våning i fasadfotona

function house(width: number, height: number, depth: number, color: number): Part[] {
  return [
    part({ w: width, h: FLOOR, d: depth, color, finish: 'ground' }),
    part({ y: FLOOR, w: width, h: height - FLOOR, d: depth, color, finish: 'wall' }),
    part({ y: height, w: width + 0.6, h: 0.8, d: depth + 0.6, color: ROOF, finish: 'roof' }),
  ]
}

function casino(): Part[] {
  const cream = 0xf0e2bc
  const copper = 0x5f9e8c
  return [
    ...house(34, 12, 16, cream),
    ...[-19, 19].flatMap((x) => [
      part({ x, z: 2, w: 8, h: 20, d: 8, color: cream, finish: 'wall' }),
      part({ shape: 'dome', x, y: 20, z: 2, w: 9, h: 7, d: 9, color: copper }),
      part({ shape: 'cone', x, y: 26.5, z: 2, w: 1.5, h: 5, d: 1.5, color: copper }),
    ]),
    part({ shape: 'dome', y: 12, w: 14, h: 8, d: 12, color: copper }),
    ...[-12, -6, 0, 6, 12].map((x) => part({ shape: 'cylinder', x, z: 10, w: 1.2, h: 8, d: 1.2, color: 0xffffff })),
    part({ y: 8, z: 10, w: 28, h: 1.2, d: 3, color: cream }),
  ]
}

function yacht(length: number): Part[] {
  return [
    part({ y: 0.1, w: length * 0.28, h: 1.6, d: length, color: 0xffffff }),
    part({ y: 1.7, z: -length * 0.08, w: length * 0.2, h: 1.4, d: length * 0.45, color: 0xdfe7ee }),
    part({ shape: 'cylinder', y: 3.1, w: 0.25, h: length * 0.5, d: 0.25, color: 0x6b7280 }),
  ]
}

/** Småbåt med målat skrov, ruff med fönster, trädäck och mast. */
function boat(length: number): Part[] {
  const width = length * 0.28
  return [
    part({ y: 0.1, w: width, h: 1.6, d: length, color: 0xffffff, finish: 'boatHull' }),
    part({ y: 1.7, w: width + 0.05, h: 0.06, d: length + 0.05, color: 0xffffff, finish: 'boatDeck' }),
    part({ y: 1.76, z: -length * 0.08, w: width * 0.7, h: 1.4, d: length * 0.45, color: 0xffffff, finish: 'boatCabin' }),
    part({ y: 3.16, z: -length * 0.08, w: width * 0.75, h: 0.12, d: length * 0.47, color: 0xf0f0ec }),
    part({ shape: 'cylinder', y: 3.16, w: 0.25, h: length * 0.5, d: 0.25, color: 0x6b7280 }),
  ]
}

function hangar(): Part[] {
  return [
    part({ w: 26, h: 3, d: 20, color: 0xffffff, finish: 'metal' }),
    part({ shape: 'vault', y: 3, w: 26, h: 9, d: 20, color: 0xc4ccd4, finish: 'metal' }),
    part({ z: 10.1, w: 18, h: 6, d: 0.3, color: 0x66707c, finish: 'metal' }),
    part({ z: 10.3, w: 0.3, h: 6, d: 0.2, color: 0x2b3138 }),
  ]
}

function controlTower(): Part[] {
  return [
    part({ w: 5, h: 16, d: 5, color: 0xf2efe6, finish: 'concrete' }),
    part({ y: 16, w: 9, h: 4, d: 9, color: GLASS }),
    part({ y: 20, w: 10, h: 0.8, d: 10, color: 0xc94a3a }),
    part({ shape: 'cylinder', y: 20.8, w: 0.3, h: 6, d: 0.3, color: 0x6b7280 }),
  ]
}

/** Röd stuga med vita knutar och gaveln mot vägen. */
function cottage(): Part[] {
  const [width, height, depth] = [10, 3.5, 8]
  const falu = 0x96342a
  return [
    part({ w: width, h: height, d: depth, color: 0xffffff, finish: 'cottage' }),
    ...[-1, 1].flatMap((x) => [-1, 1].map((z) => part({ x: (x * width) / 2, z: (z * depth) / 2, w: 0.35, h: height, d: 0.35, color: 0xf4f1ea }))),
    part({ shape: 'gable', y: height, w: width + 1, h: 3, d: depth + 0.6, color: 0xffffff, finish: 'roof' }),
    ...[-1, 1].map((z) => part({ shape: 'gable', y: height, z: z * (depth / 2 + 0.35), w: width, h: 2.7, d: 0.1, color: falu })),
    part({ y: height + 1.5, x: 2, w: 0.8, h: 2, d: 0.8, color: 0xffffff, finish: 'stone' }),
  ]
}

/** Depålänga med öppna garage och svenska flaggor på taket. */
function pits(): Part[] {
  const bays = [-18, -12, -6, 0, 6, 12, 18]
  return [
    part({ w: 44, h: 5, d: 9, color: 0xffffff, finish: 'concrete' }),
    part({ y: 5, z: 1, w: 46, h: 0.6, d: 12, color: 0x2f5d8a, finish: 'metal' }),
    ...bays.map((x) => part({ x, z: 4.6, w: 4.6, h: 3.4, d: 0.2, color: 0x23282f })),
    ...[-20, 0, 20].flatMap((x) => [
      part({ shape: 'cylinder', x, y: 5.6, w: 0.2, h: 6, d: 0.2, color: 0xdddddd }),
      part({ x: x + 1.7, y: 9.4, w: 3.2, h: 2, d: 0.1, color: 0x1f5aa6 }),
      part({ x: x + 1.7, y: 10.2, w: 3.2, h: 0.4, d: 0.16, color: 0xf6c400 }),
      part({ x: x + 1.2, y: 9.4, w: 0.4, h: 2, d: 0.16, color: 0xf6c400 }),
    ]),
  ]
}

function castle(): Part[] {
  const top = 34 // kullens höjd
  return [
    part({ shape: 'cone', w: 190, h: top + 12, d: 190, color: 0x8fa880, finish: 'leaves' }),
    part({ y: top - 4, w: 34, h: 14, d: 22, color: STONE, finish: 'stone' }),
    part({ shape: 'cylinder', x: 10, y: top - 4, w: 11, h: 34, d: 11, color: STONE, finish: 'stone' }),
    part({ shape: 'cone', x: 10, y: top + 30, w: 13, h: 9, d: 13, color: 0x55514b }),
    ...[-16, -8, 0, 8, 16].map((x) => part({ x, y: top + 10, z: 10, w: 4, h: 3, d: 2.4, color: STONE, finish: 'stone' })),
  ]
}

const pine = (height: number): Part[] => [
  part({ shape: 'cylinder', w: 0.7, h: 2, d: 0.7, color: 0x5b4330 }),
  part({ shape: 'cone', y: 1.6, w: height * 0.45, h: height, d: height * 0.45, color: 0x8aa89a, finish: 'leaves' }),
]

const oak = (height: number): Part[] => [
  part({ shape: 'cylinder', w: 0.8, h: height * 0.45, d: 0.8, color: 0x5b4330 }),
  part({ shape: 'dome', y: height * 0.4, w: height * 0.8, h: height * 0.6, d: height * 0.8, color: 0xffffff, finish: 'leaves' }),
]

// --- Placering ---

interface Site {
  parts: Part[]
  add(model: Part[], at: number, side: number, out: number, turn?: number): boolean
  here(at: number): PathPoint
  /** Ställer modellen på en bestämd plats i banans kartkoordinater; delar på vägen utelämnas. */
  stand(model: Part[], x: number, z: number, turn?: number, radius?: number): void
  random(): number
}

function createSite(layout: Layout): Site {
  const { path } = layout
  const length = path[path.length - 1].distance
  const parts: Part[] = []
  const taken: { x: number; z: number; r: number }[] = []
  let seed = [...layout.def.id].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 2147483646, 11) + 1
  const here = (at: number): PathPoint => pointAt(path, ((at % length) + length) % length)

  return {
    parts,
    here,
    random: () => (seed = (seed * 48271) % 2147483647) / 2147483647,
    stand(model, x, z, turn = 0, radius = 0) {
      const world = z + path[0].z // banan börjar en bit bakom origo
      const placed = put(model, x, world, turn)
      // Första delen är grunden; hamnar den på vägen skulle resten bli svävande.
      if (onRoad([placed[0]], path)) return
      parts.push(...placed.filter((p) => !onRoad([p], path)))
      if (radius > 0) taken.push({ x, z: world, r: radius })
    },
    /** Ställer modellen `out` meter vid sidan av banan vid sträckan `at`, längre ut om det behövs. */
    add(model, at, side, out, turn = 0) {
      const p = here(at)
      const r = Math.max(...model.map((m) => Math.hypot(m.x, m.z) + Math.min(m.w, m.d) / 2))
      for (let away = out; away < out + 120; away += 6) {
        const x = p.x + p.dz * side * away
        const z = p.z - p.dx * side * away
        const placed = put(model, x, z, Math.atan2(-side * p.dz, side * p.dx) + turn)
        if (onRoad(placed, path) || taken.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + r)) continue
        parts.push(...placed)
        taken.push({ x, z, r: r * 0.8 })
        return true
      }
      return false
    },
  }
}

/** Sträckor räknas som andelar av varvet, medurs från start. */
function monaco(site: Site, length: number): void {
  const inside = -1 // hamnen ligger på insidan, höger sett i färdriktningen
  // Tunneln: tak över vägen, vägg mot berget och pelare mot havet.
  for (let at = length * 0.5; at < length * 0.61; at += 8) {
    const p = site.here(at)
    const turn = Math.atan2(p.dx, p.dz)
    const wall = BARRIER_OFFSET + 2
    site.parts.push(
      ...put(
        [
          part({ y: 9, w: 2 * wall + 2, h: 1.5, d: 9, color: 0xd5cdc0, finish: 'concrete' }),
          part({ x: wall, w: 1.5, h: 9, d: 9, color: 0xb4ada2, finish: 'concrete' }),
          part({ x: -wall, w: 1.5, h: 9, d: 2, color: 0xe8e0d2, finish: 'concrete' }),
          part({ x: wall - 1, y: 7.4, w: 0.4, h: 0.5, d: 4, color: 0xfff2b0 }),
        ],
        p.x,
        p.z,
        turn,
      ),
    )
  }
  site.add(casino(), length * 0.27, 1, 45)
  // Kajen och båtarna.
  for (let at = length * 0.68; at < length * 0.9; at += 34) {
    site.add([part({ y: 0, w: 34, h: 0.08, d: 60, color: 0x2a6f97 }), ...yacht(14 + site.random() * 12)], at, inside, 48)
  }
  for (let at = 0; at < length; at += 24) {
    const inTunnel = at > length * 0.48 && at < length * 0.63
    const harbour = at > length * 0.64 && at < length * 0.92
    for (const side of [1, -1]) {
      if (inTunnel || (harbour && side === inside)) continue
      const color = PASTELS[Math.floor(site.random() * PASTELS.length)]
      site.add(house(14 + site.random() * 8, 10 + site.random() * 18, 10, color), at, side, 22 + site.random() * 6)
    }
  }
}

function monza(site: Site, length: number): void {
  // Den gamla doserade kurvan: en båge av lutande betongskivor bredvid banan.
  const radius = 70
  const bank = Array.from({ length: 24 }, (_, i): Part[] => {
    const a = (i / 23) * Math.PI
    const at = { x: Math.cos(a) * radius, z: Math.sin(a) * radius }
    const turn = -a // skivans bredd pekar ut från bågens mitt
    return [
      // Lyft så att innerkanten ligger vid marken.
      part({ ...at, y: 5.2, w: 18, h: 0.8, d: 11, turn, tilt: 0.62, color: 0xe6ddcc, finish: 'concrete' }),
      part({ x: at.x * 1.07, z: at.z * 1.07, w: 1.5, h: 8.5, d: 2, turn, color: 0xc0b9ac, finish: 'concrete' }),
    ]
  }).flat()
  // Bågen är stor; sök längs varvet tills den får plats, helst nära start.
  search: for (let at = 0; at < length; at += 100) {
    for (const side of [1, -1]) if (site.add(bank, at, side, 110)) break search
  }
  for (const at of [0, 40, 80]) site.add(house(34, 8, 10, 0xd8d5cd), at, -1, 34)
  for (let at = 0; at < length; at += 16) {
    for (const side of [1, -1]) site.add(oak(9 + site.random() * 7), at + site.random() * 10, side, 30 + site.random() * 45)
  }
}

function nurburgring(site: Site, length: number): void {
  site.add(castle(), length * 0.03, -1, 150)
  site.add(castle(), length * 0.52, 1, 220)
  for (let at = 0; at < length; at += 15) {
    for (const side of [1, -1]) {
      site.add(pine(8 + site.random() * 9), at + site.random() * 9, side, 17 + site.random() * 22)
    }
  }
}

/** Anderstorps långa raka är en flygbana, med hangarer och torn intill. */
function anderstorp(site: Site, layout: Layout): void {
  const span = (s: PathPoint[]): number => s[s.length - 1].distance - s[0].distance
  const runway = straights(layout.path).sort((a, b) => span(b) - span(a))[0]
  const [from, to] = [runway[0].distance, runway[runway.length - 1].distance]
  for (let at = from + 20; at < to - 20; at += 20) {
    site.add([part({ w: 20, h: 0.06, d: 22, color: 0xcccbc6, finish: 'concrete' }), part({ y: 0.06, w: 8, h: 0.04, d: 1, color: 0xffffff })], at, -1, 24)
  }
  for (const [i, at] of [0.2, 0.4, 0.6].entries()) site.add(hangar(), from + (to - from) * at + i, -1, 56)
  site.add(controlTower(), from + (to - from) * 0.8, -1, 50)
  const length = layout.path[layout.path.length - 1].distance
  for (const side of [1, -1]) if (site.add(pits(), 45, side, 24)) break
  for (let at = 130; at < length; at += 170) site.add(cottage(), at, site.random() < 0.5 ? 1 : -1, 22 + site.random() * 10)
  for (let at = 0; at < length; at += 22) {
    if (at > from - 40 && at < to + 40) continue
    for (const side of [1, -1]) site.add(pine(7 + site.random() * 6), at + site.random() * 12, side, 28 + site.random() * 40)
  }
}

const WALL_HEIGHT = 8
const LIMESTONE = 0xf3ead6

/** Murens bit mellan två punkter, med tinnar. */
function rampart(site: Site, [ax, az]: readonly [number, number], [bx, bz]: readonly [number, number]): void {
  const run = Math.hypot(bx - ax, bz - az)
  if (run < 0.5) return
  const count = Math.ceil(run / 8)
  const length = run / count
  const turn = Math.atan2(az - bz, bx - ax)
  const teeth = Array.from({ length: Math.floor(length / 2.6) }, (_, i) =>
    part({ x: -length / 2 + 1.3 + i * 2.6, y: WALL_HEIGHT, w: 1.3, h: 1.1, d: 2.2, color: LIMESTONE, finish: 'limestone' }),
  )
  const piece = [part({ w: length + 0.3, h: WALL_HEIGHT, d: 2.2, color: LIMESTONE, finish: 'limestone' }), ...teeth]
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count
    site.stand(piece, ax + (bx - ax) * t, az + (bz - az) * t, turn)
  }
}

/** Det enda av murtornen som har kvar sitt tegeltak. */
const ROOFED_TOWER: readonly [number, number] = [23.4, 76.3]

function wallTower(height: number, roofed: boolean): Part[] {
  const stone = { color: LIMESTONE, finish: 'limestone' } as const
  // Utan tak syns bara det ojämna murkrönet runt om.
  const crown = [-3.75, 0, 3.75].flatMap((at, i) => [
    part({ ...stone, x: at, z: -4, y: height, w: 1.5, h: 1.2 + (i % 2), d: 1 }),
    part({ ...stone, x: at, z: 4, y: height, w: 1.5, h: 2 - (i % 2), d: 1 }),
    ...(at === 0 ? [-4, 4].map((x) => part({ ...stone, x, y: height, w: 1, h: 1.6, d: 1.5 })) : []),
  ])
  return [
    part({ ...stone, w: 9, h: height, d: 9 }),
    ...[-2.6, 2.6].map((x) => part({ x, y: height - 4, z: 4.55, w: 1.2, h: 2, d: 0.1, color: 0x2b2a28 })),
    ...(roofed ? [part({ shape: 'gable', y: height, w: 10, h: 4, d: 10, color: ROOF, finish: 'roof' })] : crown),
  ]
}

/** Domkyrkan: ett stort torn i väster (+x) och två smala i öster, med svarta huvar. */
function cathedral(): Part[] {
  const black = 0x26262a
  const spire = (x: number, z: number, width: number, height: number): Part[] => [
    part({ x, z, w: width, h: height, d: width, color: LIMESTONE, finish: 'limestone' }),
    part({ shape: 'dome', x, z, y: height, w: width * 1.15, h: width * 0.7, d: width * 1.15, color: black }),
    part({ shape: 'cone', x, z, y: height + width * 0.6, w: width * 0.55, h: width * 1.1, d: width * 0.55, color: black }),
  ]
  return [
    part({ w: 46, h: 17, d: 20, color: LIMESTONE, finish: 'limestone' }),
    part({ shape: 'vault', y: 17, w: 20, h: 9, d: 46, turn: Math.PI / 2, color: black }),
    ...spire(28, 0, 13, 38),
    ...spire(-25, -9, 6, 32),
    ...spire(-25, 9, 6, 32),
  ]
}

/** Kyrkoruin utan tak: murar med tomma fönster. */
function ruin(): Part[] {
  const side = (z: number): Part[] => [
    ...[-12, -4, 4, 12].map((x) => part({ x, z, w: 3, h: 11, d: 1.6, color: LIMESTONE, finish: 'limestone' })),
    part({ y: 11, z, w: 27, h: 1.6, d: 1.6, color: LIMESTONE, finish: 'limestone' }),
    part({ z, w: 27, h: 2.5, d: 1.5, color: LIMESTONE, finish: 'limestone' }),
  ]
  return [...side(-7), ...side(7), part({ x: 14, w: 1.6, h: 15, d: 15.6, color: LIMESTONE, finish: 'limestone' })]
}

/** Banan går norrut i öster, så staden ligger till vänster hela varvet och havet utanför i väster. */
function visby(site: Site, length: number): void {
  const city = 1
  const country = -1
  for (const run of VISBY_WALL) for (let i = 1; i < run.length; i++) rampart(site, run[i - 1], run[i])
  // Kartan har några torn dubbelt, ett par meter isär; bara ett av dem ställs upp.
  const towers = VISBY_TOWERS.filter(([x, z], i) => VISBY_TOWERS.findIndex(([a, b]) => Math.hypot(a - x, b - z) < 10) === i)
  for (const [x, z] of towers) {
    const roofed = x === ROOFED_TOWER[0] && z === ROOFED_TOWER[1]
    site.stand(wallTower(15 + site.random() * 6, roofed), x, z, site.random() * 0.4, 7)
  }
  const west = Math.atan2(-VISBY_WEST[1], VISBY_WEST[0])
  site.stand(cathedral(), ...VISBY_CATHEDRAL, west, 36)
  for (const [x, z] of VISBY_RUINS) site.stand(ruin(), x, z, west, 17)

  for (let at = 0; at < length; at += 17) {
    for (const out of [44, 68]) {
      const color = PASTELS[Math.floor(site.random() * PASTELS.length)]
      site.add(house(9 + site.random() * 5, 6 + site.random() * 5, 8, color), at + site.random() * 6, city, out)
    }
    const p = site.here(at)
    const seaward = -p.dz * VISBY_WEST[0] + p.dx * VISBY_WEST[1] // utsidans riktning mot väster
    if (seaward > 0.6) continue
    site.add(oak(7 + site.random() * 6), at + site.random() * 10, country, 20 + site.random() * 40)
  }
  for (let at = 0; at < length; at += 40) {
    const p = site.here(at)
    if (-p.dz * VISBY_WEST[0] + p.dx * VISBY_WEST[1] <= 0.6) continue
    site.add([part({ w: 44, h: 0.08, d: 120, color: 0x2a6f97 })], at, country, 80)
    site.add(boat(10 + site.random() * 8), at, country, 45)
  }
}

export function planLandmarks(layout: Layout): Part[] {
  const kind = layout.def.landscape
  if (!kind) return []
  const site = createSite(layout)
  const length = layout.path[layout.path.length - 1].distance
  if (kind === 'monaco') monaco(site, length)
  else if (kind === 'monza') monza(site, length)
  else if (kind === 'nurburgring') nurburgring(site, length)
  else if (kind === 'visby') visby(site, length)
  else anderstorp(site, layout)
  return site.parts
}
