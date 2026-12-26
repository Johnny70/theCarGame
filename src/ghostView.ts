import * as THREE from 'three'
import { CAR_SCALE } from './config.ts'
import { type Ghost, sampleAt } from './ghost.ts'
import { loadModel } from './models.ts'

const OPACITY = 0.4

export interface GhostView {
  /** Visar spöket vid varvtiden, eller gömmer det om time är null. */
  render(ghost: Ghost | null, time: number | null): void
}

export async function createGhostView(scene: THREE.Scene): Promise<GhostView> {
  const model = await loadModel('raceCarWhite')
  model.scale.setScalar(CAR_SCALE)
  model.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    o.castShadow = o.receiveShadow = false
    const ghostly = (material: THREE.Material): THREE.Material =>
      Object.assign(material.clone(), { transparent: true, opacity: OPACITY, depthWrite: false })
    o.material = Array.isArray(o.material) ? o.material.map(ghostly) : ghostly(o.material)
  })
  const group = new THREE.Group()
  group.add(model)
  group.visible = false
  scene.add(group)

  const next = new THREE.Vector3()
  const nextRotation = new THREE.Quaternion()

  return {
    render(ghost, time) {
      const found = ghost && time !== null ? sampleAt(ghost, time) : null
      group.visible = found !== null
      if (!found) return
      const { from, to, alpha } = found
      group.position.set(from[1], from[2], from[3]).lerp(next.set(to[1], to[2], to[3]), alpha)
      group.quaternion
        .set(from[4], from[5], from[6], from[7])
        .slerp(nextRotation.set(to[4], to[5], to[6], to[7]), alpha)
    },
  }
}
