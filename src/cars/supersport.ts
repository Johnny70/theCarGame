// Låg kilformad supersportbil.
import * as THREE from 'three'
import {
  addWheel,
  AXLE_HEIGHT,
  box,
  castShadows,
  createMaterials,
  FRONT_AXLE,
  loft,
  type Materials,
  mirror,
  type Point,
  profile,
  REAR_AXLE,
  WHEEL_RADIUS,
} from './parts.ts'

const ARCH_RADIUS = WHEEL_RADIUS + 0.008

const halfWidth = profile([[-0.7, 0.3], [-0.62, 0.352], [-0.47, 0.372], [-0.25, 0.338], [-0.05, 0.318], [0.15, 0.33], [0.33, 0.366], [0.48, 0.338], [0.6, 0.28], [0.69, 0.17]])
const shoulder = profile([[-0.7, 0.232], [-0.62, 0.268], [-0.47, 0.314], [-0.28, 0.262], [-0.05, 0.214], [0.15, 0.222], [0.33, 0.268], [0.47, 0.19], [0.6, 0.135], [0.69, 0.092]])
const deck = profile([[-0.7, 0.238], [-0.5, 0.268], [-0.25, 0.262], [0, 0.235], [0.2, 0.218], [0.33, 0.212], [0.47, 0.174], [0.6, 0.12], [0.69, 0.085]])
const floor = profile([[-0.7, 0.13], [-0.6, 0.06], [0.55, 0.055], [0.69, 0.06]])

/** Underkanten på sidan lyfts runt hjulen och bildar hjulhusen. */
function lowerEdge(z: number): number {
  const arches = [FRONT_AXLE, REAR_AXLE].map((axle) => {
    const d = z - axle
    return Math.abs(d) < ARCH_RADIUS ? AXLE_HEIGHT + Math.sqrt(ARCH_RADIUS ** 2 - d * d) : 0
  })
  return Math.max(floor(z), ...arches)
}

function bodySection(z: number): Point[] {
  const w = halfWidth(z)
  const bottom = floor(z)
  const low = lowerEdge(z)
  const crest = Math.max(shoulder(z), low + 0.008)
  const top = Math.max(deck(z), bottom + 0.02)
  const well = Math.min(0.19, w * 0.8)
  const upper = new THREE.SplineCurve(
    [
      [w * 0.985, low],
      [w, low + (crest - low) * 0.55],
      [w * 0.93, crest],
      [w * 0.76, crest + 0.006],
      [w * 0.5, Math.min(top, crest) - 0.004],
      [w * 0.25, top],
      [0, top + 0.004],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
  )
  return mirror([
    [0, bottom],
    [well, bottom],
    [well + 0.005, low],
    ...upper.getPoints(24).map((p): Point => [p.x, p.y]),
  ])
}

// Glaskupolen.
const canopyWidth = profile([[-0.3, 0.07], [-0.18, 0.165], [-0.02, 0.192], [0.12, 0.17], [0.27, 0.085]])
const canopyHeight = profile([[-0.3, 0.012], [-0.18, 0.085], [-0.04, 0.128], [0.08, 0.112], [0.18, 0.062], [0.27, 0.006]])

function arc(width: number, height: number, base: number, from: number, to: number): Point[] {
  return Array.from({ length: 21 }, (_, i): Point => {
    const a = from + ((to - from) * i) / 20
    const c = Math.cos(a)
    return [Math.sign(c) * Math.abs(c) ** 0.75 * width, base + Math.sin(a) ** 0.85 * height]
  })
}

const canopySection = (z: number): Point[] => arc(canopyWidth(z), canopyHeight(z), deck(z) - 0.02, 0, Math.PI)

/** Takremsan i bilens färg, strax utanpå glaset. */
function roofSection(z: number): Point[] {
  const outer = arc(canopyWidth(z) + 0.004, canopyHeight(z) + 0.005, deck(z) - 0.02, 1.12, Math.PI - 1.12)
  const inner = outer.map(([x, y]): Point => [x, y - 0.012]).reverse()
  return [...outer, ...inner]
}

function createBody(m: Materials): THREE.Group {
  const body = new THREE.Group()
  body.name = 'body'
  body.add(
    Object.assign(new THREE.Mesh(loft(-0.7, 0.69, 150, bodySection), m.paint), { name: 'shell' }),
    new THREE.Mesh(loft(-0.3, 0.27, 48, canopySection), m.glass),
    new THREE.Mesh(loft(-0.2, 0.06, 24, roofSection), m.paint),
    box(m.dark, [0.44, 0.02, 0.12], [0, 0.048, 0.645]), // frontsplitter
    box(m.dark, [0.3, 0.035, 0.02], [0, 0.085, 0.693]), // luftintag
    box(m.dark, [0.5, 0.07, 0.04], [0, 0.11, -0.695]), // bakparti
    box(m.taillight, [0.46, 0.016, 0.012], [0, 0.197, -0.704]),
    Object.assign(box(m.paint, [0.66, 0.016, 0.13], [0, 0.346, -0.636]), { name: 'wing' }),
  )
  for (const side of [-1, 1]) {
    const lamp = box(m.headlight, [0.085, 0.012, 0.045], [side * 0.165, 0.128, 0.602])
    lamp.rotation.set(0.42, side * 0.42, 0)
    const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.05, 20), m.metal)
    tip.rotation.x = Math.PI / 2
    tip.position.set(side * 0.09, 0.11, -0.71)
    body.add(
      lamp,
      tip,
      box(m.dark, [0.02, 0.05, 0.3], [side * 0.313, 0.085, -0.07]), // sidokjol
      box(m.dark, [0.012, 0.055, 0.1], [side * 0.323, 0.16, -0.27]), // sidointag
      box(m.dark, [0.014, 0.09, 0.05], [side * 0.2, 0.3, -0.64]), // vingstag
      box(m.paint, [0.012, 0.075, 0.15], [side * 0.33, 0.345, -0.636]), // vinggavel
      box(m.paint, [0.06, 0.032, 0.036], [side * 0.25, 0.263, 0.12], 0.014), // backspegel
      box(m.dark, [0.07, 0.008, 0.014], [side * 0.21, 0.25, 0.122]),
    )
  }
  return body
}

export function createSupersport(paint = 0xb80710): THREE.Group {
  const materials = createMaterials(paint)
  const car = new THREE.Group()
  car.add(createBody(materials))
  for (const [wheel, side, z] of [
    [0, 1, FRONT_AXLE],
    [1, -1, FRONT_AXLE],
    [2, 1, REAR_AXLE],
    [3, -1, REAR_AXLE],
  ]) {
    addWheel(car, materials, { wheel, x: side * 0.205, z, radius: WHEEL_RADIUS, width: 0.13, center: 0.085 })
  }
  castShadows(car)
  return car
}
