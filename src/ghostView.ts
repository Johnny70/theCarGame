import * as THREE from 'three'
import { CAR_SCALE } from './config.ts'
import { type Run, sampleAt } from './ghost.ts'
import { type CarModel, findCar } from './cars/index.ts'
import { levelled } from './rideHeight.ts'

const OPACITY = 0.4

export interface GhostView {
  /**
   * Visar spöket vid varvtiden, eller gömmer det om time är null. Det ser ut som bilen
   * som satte tiden; `selected` används för rekord där bilen inte sparats.
   */
  render(ghost: Run | null, time: number | null, selected: CarModel): void
}

export function createGhostView(scene: THREE.Scene): GhostView {
  const group = new THREE.Group()
  let shown = '' // id för bilen som är byggd

  function setModel(spec: CarModel): void {
    const model = spec.build() // bilens egna färger, så att den känns igen
    model.scale.setScalar(CAR_SCALE)
    model.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      o.castShadow = o.receiveShadow = false
      const ghostly = (material: THREE.Material): THREE.Material =>
        Object.assign(material.clone(), { transparent: true, opacity: OPACITY, depthWrite: false })
      o.material = Array.isArray(o.material) ? o.material.map(ghostly) : ghostly(o.material)
    })
    group.clear()
    group.add(model)
    shown = spec.id
  }
  group.visible = false
  scene.add(group)

  const next = new THREE.Vector3()
  const nextRotation = new THREE.Quaternion()

  return {
    render(ghost, time, selected) {
      const found = ghost && time !== null ? sampleAt(ghost, time) : null
      group.visible = found !== null
      if (!found) return
      const spec = ghost?.car ? findCar(ghost.car) : selected
      if (spec.id !== shown) setModel(spec)
      const { from, to, alpha } = found
      group.position.set(from[1], from[2], from[3]).lerp(next.set(to[1], to[2], to[3]), alpha)
      group.position.y = Math.max(group.position.y, 0)
      levelled(
        group.quaternion
          .set(from[4], from[5], from[6], from[7])
          .slerp(nextRotation.set(to[4], to[5], to[6], to[7]), alpha),
      )
    },
  }
}
