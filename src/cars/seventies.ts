// 1976–77 års formelbilar: Ferrari 312T2, McLaren M23 och Lotus 78, byggda efter foton.
import * as THREE from 'three'
import {
  addWheel,
  box,
  castShadows,
  createMaterials,
  FRONT_AXLE,
  hull,
  loft,
  type Materials,
  type Point,
  profile,
  REAR_AXLE,
} from './parts.ts'

/** Ett skrov mellan z-värdena: [z, halv bredd nere, halv bredd uppe, underkant, överkant]. */
function shell(material: THREE.Material, stations: [number, number, number, number, number][], name = ''): THREE.Mesh {
  const along = (column: 1 | 2 | 3 | 4) => profile(stations.map((s): Point => [s[0], s[column]]))
  const [bottom, top, low, high] = [along(1), along(2), along(3), along(4)]
  const geometry = loft(stations[0][0], stations[stations.length - 1][0], 64, (z) => hull(bottom(z), top(z), low(z), high(z)))
  return Object.assign(new THREE.Mesh(geometry, material), { name })
}

function cylinder(material: THREE.Material, radius: number, length: number, at: [number, number, number]): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, length, 16).rotateX(Math.PI / 2), material)
  mesh.position.set(...at)
  return mesh
}

/** Det bilarna har gemensamt: förare, motor, växellåda, speglar, vingstag och hjulupphängning. */
function createChassis(m: Materials, helmetColor: THREE.Material, seat: number): THREE.Group {
  const chassis = new THREE.Group()
  const cockpit = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.012, 24), m.dark)
  cockpit.scale.z = 1.5
  cockpit.position.set(0, seat, 0.03)
  const screen = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.088, 0.045, 24, 1, true, -1.2, 2.4), m.glass)
  screen.position.set(0, seat + 0.018, 0.07)
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.055, 24, 18), helmetColor)
  helmet.position.set(0, seat + 0.05, -0.02)
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.057, 24, 8, Math.PI * 0.2, Math.PI * 0.6, 1.3, 0.45), m.dark)
  visor.position.copy(helmet.position)
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.009, 10, 24, Math.PI), m.metal)
  hoop.position.set(0, seat + 0.05, -0.1)
  chassis.add(
    cockpit,
    screen,
    helmet,
    visor,
    hoop,
    box(m.dark, [0.16, 0.1, 0.34], [0, 0.11, -0.44], 0.02), // motor
    box(m.metal, [0.14, 0.035, 0.22], [0, 0.175, -0.42], 0.012),
    box(m.dark, [0.1, 0.075, 0.14], [0, 0.11, -0.64], 0.02), // växellåda
    box(m.taillight, [0.035, 0.025, 0.01], [0, 0.11, -0.715]),
  )
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const trumpet = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.011, 0.05, 14), m.metal)
      trumpet.position.set(side * 0.042, 0.215, -0.34 - i * 0.052)
      chassis.add(trumpet)
    }
    chassis.add(
      cylinder(m.metal, 0.021, 0.3, [side * 0.075, 0.085, -0.62]), // avgasrör
      box(m.dark, [0.045, 0.03, 0.028], [side * 0.135, seat + 0.012, 0.13], 0.012), // backspegel
      box(m.dark, [0.012, 0.21, 0.028], [side * 0.075, 0.255, -0.66]), // vingstag
      box(m.metal, [0.13, 0.01, 0.014], [side * 0.12, 0.13, FRONT_AXLE]), // bärarmar
      box(m.metal, [0.12, 0.008, 0.012], [side * 0.12, 0.08, FRONT_AXLE - 0.05]),
      box(m.dark, [0.09, 0.02, 0.02], [side * 0.14, 0.11, REAR_AXLE]),
    )
  }
  return chassis
}

/** Bakvinge med gavlar. Namnet 'wing' tar emot reklamen. */
function rearWing(plane: THREE.Material, plates: THREE.Material, trim?: THREE.Material): THREE.Group {
  const wing = new THREE.Group()
  wing.add(Object.assign(box(plane, [0.5, 0.018, 0.15], [0, 0.37, -0.66]), { name: 'wing' }))
  for (const side of [-1, 1]) {
    wing.add(box(plates, [0.014, 0.13, 0.18], [side * 0.257, 0.34, -0.66]))
    if (trim) wing.add(box(trim, [0.004, 0.006, 0.17], [side * 0.266, 0.398, -0.66], 0.001))
  }
  return wing
}

function finish(car: THREE.Group, m: Materials): THREE.Group {
  for (const side of [1, -1]) {
    const left = side > 0 ? 0 : 1
    addWheel(car, m, { wheel: left, x: side * 0.2, z: FRONT_AXLE, radius: 0.112, width: 0.12, center: 0.065 })
    addWheel(car, m, { wheel: left + 2, x: side * 0.195, z: REAR_AXLE, radius: 0.158, width: 0.19, center: 0.11 })
  }
  castShadows(car)
  return car
}

export function createFerrari312T2(paint = 0xc4101a): THREE.Group {
  const m = createMaterials(paint)
  const car = new THREE.Group()
  car.add(
    createChassis(m, m.paint, 0.205),
    shell(m.paint, [[-0.3, 0.1, 0.07, 0.04, 0.17], [-0.08, 0.135, 0.085, 0.035, 0.2], [0.2, 0.13, 0.08, 0.035, 0.19], [0.42, 0.1, 0.065, 0.045, 0.165]], 'tub'),
    shell(m.paint, [[0.42, 0.1, 0.065, 0.045, 0.165], [0.56, 0.085, 0.06, 0.045, 0.135], [0.7, 0.06, 0.045, 0.045, 0.085]], 'nose'),
    // Den vita kåpan runt föraren och puckeln med lufthålet.
    shell(m.white, [[-0.1, 0.092, 0.07, 0.175, 0.212], [0.12, 0.09, 0.066, 0.175, 0.208], [0.3, 0.07, 0.048, 0.165, 0.19]]),
    shell(m.white, [[-0.36, 0.05, 0.02, 0.16, 0.2], [-0.2, 0.075, 0.034, 0.17, 0.33], [-0.11, 0.07, 0.038, 0.17, 0.32]], 'airbox'),
    cylinder(m.dark, 0.026, 0.01, [0, 0.29, -0.108]),
    rearWing(m.white, m.paint),
    // Den breda blanka framvingen.
    Object.assign(box(m.metal, [0.6, 0.012, 0.085], [0, 0.048, 0.715]), { name: 'frontWing' }),
  )
  for (const side of [-1, 1]) {
    const pod = shell(m.paint, [[-0.34, 0.06, 0.04, 0.035, 0.11], [-0.2, 0.085, 0.055, 0.03, 0.15], [0.06, 0.085, 0.05, 0.03, 0.145], [0.18, 0.035, 0.02, 0.04, 0.09]], side > 0 ? 'podLeft' : 'podRight')
    pod.position.x = side * 0.165
    car.add(
      pod,
      box(m.metal, [0.016, 0.04, 0.095], [side * 0.3, 0.055, 0.715]),
      // Trikoloren längs kåpan.
      box(m.green, [0.004, 0.008, 0.36], [side * 0.094, 0.19, 0.02], 0.001),
      box(m.white, [0.004, 0.008, 0.36], [side * 0.098, 0.181, 0.02], 0.001),
    )
  }
  return finish(car, m)
}

export function createMcLarenM23(paint = 0xff4a12): THREE.Group {
  const m = createMaterials(paint)
  const car = new THREE.Group()
  car.add(
    createChassis(m, m.dark, 0.2),
    // Vit underdel och orange ovandel.
    shell(m.white, [[-0.3, 0.11, 0.1, 0.035, 0.12], [0.0, 0.14, 0.125, 0.03, 0.125], [0.42, 0.11, 0.095, 0.035, 0.11]]),
    shell(m.paint, [[-0.3, 0.098, 0.06, 0.11, 0.175], [-0.05, 0.123, 0.08, 0.11, 0.195], [0.22, 0.11, 0.07, 0.11, 0.18], [0.42, 0.093, 0.075, 0.1, 0.14]], 'tub'),
    // Den breda kilnosen.
    shell(m.white, [[0.4, 0.11, 0.09, 0.035, 0.14], [0.58, 0.17, 0.155, 0.033, 0.105], [0.74, 0.2, 0.195, 0.033, 0.062]], 'nose'),
    // Det höga, spetsiga luftintaget.
    shell(m.white, [[-0.42, 0.035, 0.008, 0.17, 0.21], [-0.25, 0.062, 0.016, 0.17, 0.33], [-0.12, 0.066, 0.028, 0.17, 0.44], [-0.08, 0.055, 0.02, 0.17, 0.41]], 'airbox'),
    box(m.dark, [0.036, 0.075, 0.008], [0, 0.36, -0.078], 0.012),
    box(m.paint, [0.05, 0.012, 0.09], [0, 0.437, -0.13], 0.004),
    rearWing(m.white, m.paint),
  )
  for (const side of [-1, 1]) {
    const pod = shell(m.white, [[-0.32, 0.06, 0.05, 0.03, 0.12], [-0.2, 0.08, 0.07, 0.028, 0.135], [0.1, 0.08, 0.068, 0.028, 0.125], [0.21, 0.03, 0.025, 0.035, 0.085]], side > 0 ? 'podLeft' : 'podRight')
    pod.position.x = side * 0.175
    car.add(
      pod,
      box(m.paint, [0.12, 0.008, 0.34], [side * 0.165, 0.134, -0.08], 0.003),
      box(m.white, [0.09, 0.012, 0.1], [side * 0.245, 0.06, 0.66]), // nosfenor
      box(m.white, [0.012, 0.055, 0.12], [side * 0.29, 0.07, 0.66]),
    )
  }
  return finish(car, m)
}

export function createLotus78(paint = 0x0a0a0c): THREE.Group {
  const m = createMaterials(paint)
  const car = new THREE.Group()
  car.add(
    createChassis(m, m.white, 0.19),
    shell(m.paint, [[-0.3, 0.09, 0.065, 0.04, 0.165], [-0.05, 0.11, 0.075, 0.035, 0.185], [0.22, 0.1, 0.065, 0.035, 0.175], [0.42, 0.08, 0.055, 0.045, 0.14]], 'tub'),
    shell(m.paint, [[0.42, 0.08, 0.055, 0.045, 0.14], [0.6, 0.055, 0.035, 0.045, 0.1], [0.75, 0.04, 0.028, 0.045, 0.072]], 'nose'),
    rearWing(m.paint, m.paint, m.gold),
    box(m.gold, [0.5, 0.004, 0.006], [0, 0.381, -0.587], 0.001),
  )
  for (const side of [-1, 1]) {
    // Långa, platta sidopontoner: bilens kännetecken.
    const pod = shell(m.paint, [[-0.33, 0.085, 0.08, 0.02, 0.105], [-0.15, 0.1, 0.095, 0.015, 0.125], [0.18, 0.1, 0.09, 0.015, 0.11], [0.26, 0.09, 0.07, 0.02, 0.06]], side > 0 ? 'podLeft' : 'podRight')
    pod.position.x = side * 0.175
    car.add(
      pod,
      // Guldränderna.
      box(m.gold, [0.004, 0.005, 0.46], [side * 0.27, 0.103, -0.045], 0.001),
      box(m.gold, [0.004, 0.005, 0.46], [side * 0.276, 0.03, -0.045], 0.001),
      box(m.gold, [0.004, 0.004, 0.34], [side * 0.076, 0.176, 0.1], 0.001),
      Object.assign(box(m.paint, [0.17, 0.012, 0.085], [side * 0.14, 0.05, 0.68]), { name: side > 0 ? 'frontLeft' : 'frontRight' }),
      box(m.gold, [0.17, 0.004, 0.006], [side * 0.14, 0.058, 0.722], 0.001),
      box(m.paint, [0.012, 0.05, 0.11], [side * 0.228, 0.062, 0.68]),
    )
  }
  return finish(car, m)
}
