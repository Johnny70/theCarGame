// Loopens vägbana: asfaltsgrått band med gula och svarta kanter.
import * as THREE from 'three'
import { LOOP } from './config.ts'
import { loopPoint, type LoopSpec } from './loop.ts'

const STEPS = 96
const EDGE = 0.8 // meter

/** Ett band runt loopen mellan två sidoavstånd från dess mitt. */
function band(spec: LoopSpec, from: number, to: number, lift: number, keep: (i: number) => boolean): THREE.BufferGeometry {
  const vertices: number[] = []
  const at = (i: number, side: number): number[] => {
    const { position, up } = loopPoint(spec, (i / STEPS) * Math.PI * 2, side)
    return position.addScaledVector(up, lift).toArray()
  }
  for (let i = 0; i < STEPS; i++) {
    if (!keep(i)) continue
    vertices.push(...at(i, from), ...at(i + 1, from), ...at(i, to), ...at(i, to), ...at(i + 1, from), ...at(i + 1, to))
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.computeVertexNormals()
  return geometry
}

export function createLoopView(spec: LoopSpec): THREE.Group {
  const group = new THREE.Group()
  const add = (from: number, to: number, lift: number, color: number, keep: (i: number) => boolean = () => true): void => {
    const material = new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide })
    const mesh = new THREE.Mesh(band(spec, from, to, lift, keep), material)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  const half = LOOP.width / 2
  add(-half, half, 0.02, 0xa9adb5)
  for (const side of [1, -1]) {
    add(side * (half - EDGE), side * half, 0.04, 0xffd21f, (i) => i % 4 < 2)
    add(side * (half - EDGE), side * half, 0.04, 0x15161a, (i) => i % 4 >= 2)
  }
  return group
}
