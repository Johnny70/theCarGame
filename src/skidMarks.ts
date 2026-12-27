// Däckspår: korta svarta band efter bakhjulen. De äldsta skrivs över när förrådet är slut.
import * as THREE from 'three'
import { SKID } from './config.ts'

export interface SkidMarks {
  /** Anropas varje bildruta medan hjulet lämnar spår. `wheel` är 0 eller 1. */
  draw(wheel: number, ground: THREE.Vector3): void
  /** Hjulet har släppt spåret; nästa punkt börjar ett nytt band. */
  lift(wheel: number): void
  clear(): void
}

export function createSkidMarks(scene: THREE.Scene): SkidMarks {
  const positions = new Float32Array(SKID.segments * 18) // två trianglar per bit
  const geometry = new THREE.BufferGeometry()
  const attribute = new THREE.BufferAttribute(positions, 3)
  geometry.setAttribute('position', attribute)
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshBasicMaterial({
      color: 0x0c0c0e,
      transparent: true,
      opacity: SKID.opacity,
      depthWrite: false,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    }),
  )
  mesh.frustumCulled = false
  scene.add(mesh)

  const last: (THREE.Vector3 | null)[] = [null, null]
  const side = new THREE.Vector3()
  let next = 0

  return {
    draw(wheel, ground) {
      const from = last[wheel]
      if (!from) {
        last[wheel] = ground.clone()
        return
      }
      const length = from.distanceTo(ground)
      if (length < SKID.minLength) return
      // Ett långt hopp betyder att bilen flyttats; inget band dit.
      if (length < SKID.maxLength) {
        side.set(ground.z - from.z, 0, from.x - ground.x).normalize().multiplyScalar(SKID.width / 2)
        const corners = [
          [from, 1], [from, -1], [ground, 1],
          [ground, 1], [from, -1], [ground, -1],
        ] as const
        corners.forEach(([point, sign], i) => {
          positions.set([point.x + side.x * sign, point.y, point.z + side.z * sign], next * 18 + i * 3)
        })
        next = (next + 1) % SKID.segments
        attribute.needsUpdate = true
      }
      from.copy(ground)
    },
    lift(wheel) {
      last[wheel] = null
    },
    clear() {
      positions.fill(0)
      attribute.needsUpdate = true
      last.fill(null)
      next = 0
    },
  }
}
