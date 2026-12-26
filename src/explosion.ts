// En enkel tecknad explosion: eldklot, ljusblixt och kringflygande bitar.
import * as THREE from 'three'
import { EXPLOSION, GRAVITY } from './config.ts'

const COLORS = [0xffd60a, 0xff9f0a, 0xff453a, 0x3a3a3c]

export interface Explosion {
  /** Bygger shaderprogrammen i förväg, så att första smällen inte hackar. */
  prepare(renderer: THREE.WebGLRenderer, camera: THREE.Camera): void
  trigger(position: { x: number; y: number; z: number }): void
  update(dt: number): void
  clear(): void
}

export function createExplosion(scene: THREE.Scene): Explosion {
  const group = new THREE.Group()
  group.visible = false
  scene.add(group)

  const shape = new THREE.TetrahedronGeometry(0.5)
  const materials = COLORS.map((color) => new THREE.MeshBasicMaterial({ color }))
  const debris = Array.from({ length: EXPLOSION.debris }, (_, i) => {
    const mesh = new THREE.Mesh(shape, materials[i % materials.length])
    group.add(mesh)
    return { mesh, velocity: new THREE.Vector3() }
  })

  const fire = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0xff9f0a, transparent: true, depthWrite: false }),
  )
  group.add(fire)
  // Ljuset ligger alltid i scenen (släckt). Ändras antalet lampor måste alla material byggas om.
  const flash = new THREE.PointLight(0xffa040, 0, 60)
  scene.add(flash)

  let age = 0

  return {
    prepare(renderer, camera) {
      group.visible = true
      renderer.compile(scene, camera)
      group.visible = false
    },
    trigger(position) {
      age = 0
      group.visible = true
      group.position.set(position.x, position.y, position.z)
      flash.position.set(position.x, position.y + 1, position.z)
      for (const { mesh, velocity } of debris) {
        mesh.position.set(0, 0.5, 0)
        mesh.scale.setScalar(0.3 + Math.random() * 1.2)
        velocity.randomDirection().multiplyScalar(6 + Math.random() * 16)
        velocity.y = Math.abs(velocity.y) + 4
      }
    },
    update(dt) {
      if (!group.visible) return
      age += dt
      if (age > EXPLOSION.seconds) {
        group.visible = false
        flash.intensity = 0
        return
      }
      const t = age / EXPLOSION.seconds
      for (const { mesh, velocity } of debris) {
        velocity.y -= GRAVITY * dt
        mesh.position.addScaledVector(velocity, dt)
        if (mesh.position.y < 0) {
          mesh.position.y = 0
          velocity.set(0, 0, 0)
        } else {
          mesh.rotation.x += dt * 8
          mesh.rotation.z += dt * 5
        }
      }
      fire.scale.setScalar(1 + 7 * Math.sqrt(t))
      fire.material.opacity = Math.max(1 - t * 2.5, 0)
      flash.intensity = Math.max(1 - t * 3, 0) * 400
    },
    clear() {
      group.visible = false
      flash.intensity = 0
    },
  }
}
