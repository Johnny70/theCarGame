// Väg för banor med fri form: asfalt, vita kantlinjer och rödvita curbs i kurvorna.
import * as THREE from 'three'
import type { PathPoint } from './trackBuilder.ts'
import { ROAD_WIDTH } from './trackBuilder.ts'

const ASPHALT_Y = -0.07 // samma höjd som Kenney-bitarnas asfalt
const PAINT_Y = -0.055
const LINE_WIDTH = 0.6
const KERB_WIDTH = 1.8
const KERB_BEND = 0.012 // radianer per meter; skarpare än så får curbs
const KERB_STRIPE = 4 // meter per färg

/** Ett band längs banan mellan två sidoavstånd från mittlinjen (positivt åt vänster). */
function band(path: readonly PathPoint[], from: number, to: number, y: number, keep: (i: number) => boolean): THREE.BufferGeometry {
  const vertices: number[] = []
  const at = (p: PathPoint, side: number): number[] => [p.x + p.dz * side, y, p.z - p.dx * side]
  for (let i = 1; i < path.length; i++) {
    if (!keep(i)) continue
    const a = path[i - 1]
    const b = path[i]
    vertices.push(...at(a, from), ...at(b, from), ...at(a, to), ...at(a, to), ...at(b, from), ...at(b, to))
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((vertices.length / 3) * 2), 2))
  geometry.computeVertexNormals()
  return geometry
}

function bendAt(path: readonly PathPoint[], i: number): number {
  const a = path[Math.max(i - 3, 0)]
  const b = path[Math.min(i + 3, path.length - 1)]
  const angle = Math.atan2(a.dz * b.dx - a.dx * b.dz, a.dx * b.dx + a.dz * b.dz)
  return Math.abs(angle) / Math.max(b.distance - a.distance, 1)
}

export function createRoadRibbon(path: readonly PathPoint[]): THREE.Group {
  const group = new THREE.Group()
  const add = (geometry: THREE.BufferGeometry, material: THREE.MeshStandardMaterial): void => {
    material.side = THREE.DoubleSide
    const mesh = new THREE.Mesh(geometry, material)
    mesh.receiveShadow = true
    group.add(mesh)
  }
  const half = ROAD_WIDTH / 2
  const all = (): boolean => true
  // Namnet 'road' gör att vägen får samma asfalt som Kenney-bitarna.
  const asphalt = new THREE.MeshStandardMaterial({ name: 'road', color: new THREE.Color().setRGB(0.267, 0.267, 0.267) })
  add(band(path, -half, half, ASPHALT_Y, all), asphalt)
  for (const side of [1, -1]) {
    add(band(path, side * (half - LINE_WIDTH), side * half, PAINT_Y, all), new THREE.MeshStandardMaterial({ color: 0xf2f2f2 }))
    for (const [color, parity] of [[0xd8262c, 0], [0xf2f2f2, 1]]) {
      const kerb = (i: number): boolean =>
        bendAt(path, i) > KERB_BEND && Math.floor(path[i].distance / KERB_STRIPE) % 2 === parity
      add(
        band(path, side * (half - LINE_WIDTH - KERB_WIDTH), side * (half - LINE_WIDTH), PAINT_Y, kerb),
        new THREE.MeshStandardMaterial({ color }),
      )
    }
  }
  return group
}
