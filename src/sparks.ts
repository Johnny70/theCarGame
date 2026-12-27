// Gnistor från bakhjulen i kartsladden. Färgen visar hur stor turbo som är laddad.
import * as THREE from 'three'
import { SPARKS } from './config.ts'

export interface Sparks {
  /** `carried` är bilens hastighet, så att gnistorna inte genast hamnar bakom kameran. */
  spray(position: THREE.Vector3, level: number, carried: THREE.Vector3): void
  update(dt: number): void
  clear(): void
}

export function createSparks(scene: THREE.Scene): Sparks {
  const geometry = new THREE.BoxGeometry(SPARKS.size, SPARKS.size, SPARKS.size)
  const materials = SPARKS.colors.map(
    (color) => new THREE.MeshBasicMaterial({ color, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  const sparks = Array.from({ length: SPARKS.count }, () => {
    const mesh = new THREE.Mesh(geometry, materials[0])
    mesh.visible = false
    scene.add(mesh)
    return { mesh, age: 0, velocity: new THREE.Vector3() }
  })
  let next = 0

  return {
    spray(position, level, carried) {
      const spark = sparks[next]
      next = (next + 1) % sparks.length
      spark.age = 0
      spark.mesh.visible = true
      spark.mesh.material = materials[level - 1]
      spark.mesh.position.copy(position)
      spark.velocity.set((Math.random() - 0.5) * 7, 2 + Math.random() * 4, (Math.random() - 0.5) * 7)
      spark.velocity.addScaledVector(carried, 0.85)
    },
    update(dt) {
      for (const spark of sparks) {
        if (!spark.mesh.visible) continue
        spark.age += dt
        spark.velocity.y -= 18 * dt
        spark.mesh.position.addScaledVector(spark.velocity, dt)
        spark.mesh.visible = spark.age < SPARKS.seconds
      }
    },
    clear() {
      for (const spark of sparks) spark.mesh.visible = false
    },
  }
}
