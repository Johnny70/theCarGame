// Byggdelar som alla bilar delar. Koordinater: +Z framåt, +X vänster, hjulaxlarna
// där fysiken väntar dem.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'

export const WHEEL_RADIUS = 0.141
export const AXLE_HEIGHT = 0.1176
export const FRONT_AXLE = 0.3277
export const REAR_AXLE = -0.4734

export type Point = [number, number]

/** Mjuk kurva genom [z, värde]-punkter. */
export function profile(points: Point[]): (z: number) => number {
  return (z) => {
    let i = 0
    while (i < points.length - 2 && z > points[i + 1][0]) i++
    const at = (k: number) => points[Math.min(Math.max(k, 0), points.length - 1)]
    const [z1, v1] = at(i)
    const [z2, v2] = at(i + 1)
    const slope = (a: Point, b: Point) => (b[0] === a[0] ? 0 : (b[1] - a[1]) / (b[0] - a[0]))
    const m1 = slope(at(i - 1), at(i + 1)) * (z2 - z1)
    const m2 = slope(at(i), at(i + 2)) * (z2 - z1)
    const t = Math.min(Math.max((z - z1) / (z2 - z1), 0), 1)
    const t2 = t * t
    const t3 = t2 * t
    return (2 * t3 - 3 * t2 + 1) * v1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * v2 + (t3 - t2) * m2
  }
}

/** Spänner en yta över tvärsnitt längs bilen. Alla tvärsnitt har lika många punkter. */
export function loft(from: number, to: number, steps: number, section: (z: number) => Point[]): THREE.BufferGeometry {
  const rings = Array.from({ length: steps + 1 }, (_, i) => {
    const z = from + ((to - from) * i) / steps
    return section(z).map(([x, y]) => new THREE.Vector3(x, y, z))
  })
  const n = rings[0].length
  const vertices = rings.flat()
  const indices: number[] = []
  for (let i = 0; i < steps; i++) {
    for (let k = 0; k < n; k++) {
      const a = i * n + k
      const b = i * n + ((k + 1) % n)
      indices.push(a, b, a + n, b, b + n, a + n)
    }
  }
  // Gavlar.
  for (let k = 1; k < n - 1; k++) {
    indices.push(0, k + 1, k)
    indices.push(steps * n, steps * n + k, steps * n + k + 1)
  }
  const geometry = new THREE.BufferGeometry().setFromPoints(vertices)
  geometry.setIndex(indices)
  return toCreasedNormals(geometry, THREE.MathUtils.degToRad(42))
}

export const mirror = (half: Point[]): Point[] => [
  ...half,
  ...half.slice(1, -1).reverse().map(([x, y]): Point => [-x, y]),
]

/** Tvärsnitt med rundade hörn: halv bredd vid botten och topp. */
export function hull(bottom: number, top: number, low: number, high: number): Point[] {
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

export interface Materials {
  paint: THREE.Material
  yellow: THREE.Material
  white: THREE.Material
  gold: THREE.Material
  green: THREE.Material
  dark: THREE.Material
  metal: THREE.Material
  glass: THREE.Material
  headlight: THREE.Material
  taillight: THREE.Material
}

/** Materialens namn styr ytbehandlingen i carPaint.ts. */
export function createMaterials(paint: number): Materials {
  const make = (name: string, color: number) => Object.assign(new THREE.MeshStandardMaterial({ color }), { name })
  return {
    paint: make('paint', paint),
    yellow: make('yellow', 0xffd21f),
    white: make('white', 0xf4f4f0),
    gold: make('gold', 0xc9a227),
    green: make('green', 0x0a8f3c),
    dark: make('carTire', 0x1c1c1e),
    metal: make('grey', 0xb9c0c9),
    glass: make('glass', 0x14223a),
    headlight: make('headlight', 0xeef4ff),
    taillight: make('taillight', 0xff1a1a),
  }
}

export function box(
  material: THREE.Material,
  [width, height, depth]: [number, number, number],
  [x, y, z]: [number, number, number],
  radius = 0.006,
): THREE.Mesh {
  const geometry = new RoundedBoxGeometry(width, height, depth, 2, Math.min(radius, width / 2, height / 2, depth / 2))
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  return mesh
}

export interface WheelShape {
  radius: number
  width: number
  center: number // däckets mitt, utåt från noden
}

/** Ett hjul med utsidan mot +X. */
function createWheel(m: Materials, { radius, width, center }: WheelShape): THREE.Group {
  const half = width / 2
  const rim = radius * 0.68
  const tire = new THREE.LatheGeometry(
    [
      [rim, -half * 0.9],
      [radius - 0.022, -half],
      [radius - 0.004, -half * 0.8],
      [radius, -half * 0.55],
      [radius, half * 0.55],
      [radius - 0.004, half * 0.8],
      [radius - 0.022, half],
      [rim, half * 0.9],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    40,
  )
  const barrel = new THREE.CylinderGeometry(rim, rim, width * 0.7, 40, 1, true)
  const lip = new THREE.TorusGeometry(rim - 0.004, 0.006, 8, 40).rotateX(Math.PI / 2).translate(0, half * 0.86, 0)
  const spokes = Array.from({ length: 10 }, (_, i) => {
    const angle = (Math.floor(i / 2) / 5) * Math.PI * 2 + (i % 2 ? 0.13 : -0.13)
    return new THREE.BoxGeometry(rim, 0.012, 0.013).translate(rim / 2, half * 0.72, 0).rotateY(angle)
  })
  const hub = new THREE.CylinderGeometry(0.024, 0.028, 0.024, 20).translate(0, half * 0.74, 0)
  const disc = new THREE.CylinderGeometry(rim * 0.82, rim * 0.82, 0.01, 32).translate(0, half * 0.15, 0)

  // Allt är byggt runt Y-axeln och läggs ned så att axeln blir X.
  const part = (geometry: THREE.BufferGeometry, material: THREE.Material) =>
    new THREE.Mesh(geometry.rotateZ(-Math.PI / 2).translate(center, 0, 0), material)
  const metal = mergeGeometries([lip, hub, ...spokes])
  const wheel = new THREE.Group()
  wheel.add(part(tire, m.dark), part(barrel, m.dark), part(disc, m.dark), part(metal, m.metal))
  return wheel
}

export interface WheelMount extends WheelShape {
  wheel: number // hjulet i fysiken: 0–1 fram, 2–3 bak (vänster först)
  x: number // nodens läge; negativt på höger sida
  z: number
}

/**
 * Sätter ett hjul på bilen. Noden snurrar och styr. Hjul med annan storlek än fysikens
 * flyttas i höjdled så att de når marken, och snurrar i takt med sin egen omkrets.
 */
export function addWheel(car: THREE.Group, m: Materials, mount: WheelMount): void {
  const node = new THREE.Group()
  node.userData = {
    wheel: mount.wheel,
    spin: WHEEL_RADIUS / mount.radius,
    drop: WHEEL_RADIUS - mount.radius,
  }
  node.position.set(mount.x, AXLE_HEIGHT - node.userData.drop, mount.z)
  const visual = createWheel(m, mount)
  visual.scale.x = Math.sign(mount.x) // fälgen alltid utåt
  node.add(visual)
  car.add(node)
}

export function castShadows(car: THREE.Object3D): void {
  car.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true
  })
}
