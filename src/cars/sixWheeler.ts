// Sexhjulingen: en hyllning till 70-talets formelbil med fyra små framhjul.
import * as THREE from 'three'
import {
  addWheel,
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
} from './parts.ts'

const FRONT_RADIUS = 0.088
const REAR_RADIUS = 0.155
const AXLE_GAP = 0.19 // mellan de två framaxlarna

/** Tvärsnitt med rundade hörn: halv bredd vid botten och topp. */
function hull(bottom: number, top: number, low: number, high: number): Point[] {
  const corner = Math.min(0.025, (high - low) / 3)
  return mirror([
    [0, low],
    [bottom - corner, low],
    [bottom, low + corner],
    [top, high - corner],
    [top - corner, high],
    [0, high + 0.004],
  ])
}

/** Spänner ett skrov mellan profiler längs bilen. */
function shell(
  from: number,
  to: number,
  bottom: (z: number) => number,
  top: (z: number) => number,
  low: (z: number) => number,
  high: (z: number) => number,
): THREE.BufferGeometry {
  return loft(from, to, 80, (z) => hull(bottom(z), top(z), low(z), high(z)))
}

const constant = (value: number) => () => value

// Mittkroppen: smal mellan framhjulen, högre kring föraren och smal igen mot motorn.
const tubWidth = profile([[-0.3, 0.12], [-0.05, 0.15], [0.12, 0.14], [0.3, 0.12], [0.5, 0.125], [0.58, 0.16]])
const tubTop = profile([[-0.3, 0.075], [-0.05, 0.1], [0.12, 0.085], [0.3, 0.07], [0.5, 0.1], [0.58, 0.13]])
const tubHeight = profile([[-0.3, 0.225], [-0.12, 0.24], [0.06, 0.225], [0.2, 0.205], [0.4, 0.17], [0.58, 0.125]])

function createBody(m: Materials): THREE.Group {
  const body = new THREE.Group()
  const named = (name: string, mesh: THREE.Mesh) => Object.assign(mesh, { name })
  const tub = named('tub', new THREE.Mesh(shell(-0.3, 0.58, tubWidth, tubTop, constant(0.045), tubHeight), m.paint))
  body.add(
    tub,
    // Den breda platta nosen framför hjulen.
    named(
      'nose',
      new THREE.Mesh(
        shell(0.54, 0.75, constant(0.34), constant(0.34), constant(0.035), profile([[0.54, 0.17], [0.62, 0.135], [0.75, 0.07]])),
        m.paint,
      ),
    ),
    box(m.dark, [0.66, 0.012, 0.05], [0, 0.032, 0.74]),
  )
  for (const side of [-1, 1]) {
    // Sidopontonen mellan fram- och bakhjulen.
    const pod = named(
      side > 0 ? 'podLeft' : 'podRight',
      new THREE.Mesh(shell(-0.32, 0.12, constant(0.07), constant(0.055), constant(0.045), profile([[-0.32, 0.15], [0.02, 0.165], [0.12, 0.13]])), m.paint),
    )
    pod.position.x = side * 0.185
    body.add(
      pod,
      box(m.paint, [0.014, 0.12, 0.19], [side * 0.34, 0.095, 0.655]), // nosens gavlar
      box(m.yellow, [0.004, 0.11, 0.022], [side * 0.258, 0.098, -0.005], 0.001), // gul rand
      box(m.paint, [0.014, 0.15, 0.17], [side * 0.29, 0.385, -0.66]), // vinggavel
      box(m.dark, [0.016, 0.2, 0.03], [side * 0.08, 0.27, -0.66]), // vingstag
      box(m.dark, [0.05, 0.032, 0.03], [side * 0.17, 0.235, 0.14], 0.012), // backspegel
      box(m.metal, [0.075, 0.008, 0.008], [side * 0.14, 0.222, 0.14]),
      box(m.dark, [0.09, 0.02, 0.02], [side * 0.15, 0.09, REAR_AXLE]), // drivaxel
    )
    // Avgasrör och insugstrattar på den öppna motorn.
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.3, 16).rotateX(Math.PI / 2), m.metal)
    pipe.position.set(side * 0.07, 0.11, -0.6)
    body.add(pipe)
    for (let i = 0; i < 4; i++) {
      const trumpet = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.012, 0.055, 14), m.metal)
      trumpet.position.set(side * 0.045, 0.245, -0.33 - i * 0.055)
      body.add(trumpet)
    }
  }

  // Motor och växellåda.
  body.add(
    box(m.dark, [0.17, 0.11, 0.3], [0, 0.125, -0.42], 0.02),
    box(m.metal, [0.15, 0.04, 0.24], [0, 0.195, -0.41], 0.015),
    box(m.dark, [0.11, 0.08, 0.14], [0, 0.11, -0.62], 0.02),
    box(m.taillight, [0.035, 0.025, 0.01], [0, 0.11, -0.697]),
  )

  // Bakvingen.
  body.add(named('wing', box(m.paint, [0.57, 0.018, 0.15], [0, 0.42, -0.66])))

  // Förarplatsen: öppning, vindskärm, störtbåge och förare med blå hjälm.
  const cockpit = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.012, 24), m.dark)
  cockpit.scale.z = 1.5
  cockpit.position.set(0, 0.228, 0.01)
  const screen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.105, 0.05, 24, 1, true, -1.2, 2.4),
    m.glass,
  )
  screen.position.set(0, 0.245, 0.04)
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.01, 10, 24, Math.PI), m.metal)
  hoop.position.set(0, 0.285, -0.14)
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.058, 24, 18), m.paint)
  helmet.position.set(0, 0.278, -0.04)
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 8, Math.PI * 0.2, Math.PI * 0.6, 1.3, 0.45), m.dark)
  visor.position.copy(helmet.position)
  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.0585, 0.006, 8, 32), m.yellow)
  stripe.position.copy(helmet.position)
  stripe.rotation.y = Math.PI / 2
  body.add(
    cockpit,
    screen,
    hoop,
    box(m.metal, [0.016, 0.07, 0.016], [-0.062, 0.25, -0.14]),
    box(m.metal, [0.016, 0.07, 0.016], [0.062, 0.25, -0.14]),
    helmet,
    visor,
    stripe,
  )
  return body
}

export function createSixWheeler(paint = 0x0e2b74): THREE.Group {
  const materials = createMaterials(paint)
  const car = new THREE.Group()
  car.add(createBody(materials))
  for (const side of [1, -1]) {
    const left = side > 0 ? 0 : 1
    for (const z of [FRONT_AXLE + 0.085 + AXLE_GAP / 2, FRONT_AXLE + 0.085 - AXLE_GAP / 2]) {
      addWheel(car, materials, { wheel: left, x: side * 0.2, z, radius: FRONT_RADIUS, width: 0.1, center: 0.045 })
    }
    addWheel(car, materials, { wheel: left + 2, x: side * 0.205, z: REAR_AXLE, radius: REAR_RADIUS, width: 0.17, center: 0.105 })
  }
  castShadows(car)
  return car
}
