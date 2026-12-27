// Däckrök: mjuka bollar som sväller, stiger och tunnas ut.
import * as THREE from 'three'
import { SMOKE } from './config.ts'

export interface Smoke {
  /** `dark` för brända däck. */
  puff(position: THREE.Vector3, dark?: boolean): void
  update(dt: number): void
  clear(): void
}

function puffTexture(): THREE.Texture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const context = canvas.getContext('2d')!
  const fade = context.createRadialGradient(32, 32, 4, 32, 32, 32)
  fade.addColorStop(0, '#ffffffff')
  fade.addColorStop(1, '#ffffff00')
  context.fillStyle = fade
  context.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(canvas)
}

export function createSmoke(scene: THREE.Scene): Smoke {
  const map = puffTexture()
  const puffs = Array.from({ length: SMOKE.puffs }, () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }))
    sprite.visible = false
    scene.add(sprite)
    return { sprite, age: 0, drift: new THREE.Vector3() }
  })
  let next = 0

  return {
    puff(position, dark = false) {
      const puff = puffs[next]
      next = (next + 1) % puffs.length // den äldsta återanvänds
      puff.age = 0
      puff.sprite.visible = true
      puff.sprite.position.copy(position)
      puff.sprite.material.color.set(dark ? 0x333338 : 0xe8e8ec)
      puff.sprite.material.rotation = Math.random() * Math.PI
      puff.drift.set(Math.random() - 0.5, 0.6 + Math.random() * 0.8, Math.random() - 0.5)
    },
    update(dt) {
      for (const puff of puffs) {
        if (!puff.sprite.visible) continue
        puff.age += dt
        const part = puff.age / SMOKE.seconds
        if (part >= 1) {
          puff.sprite.visible = false
          continue
        }
        puff.sprite.position.addScaledVector(puff.drift, dt)
        puff.sprite.scale.setScalar(SMOKE.size * (0.3 + part))
        puff.sprite.material.opacity = SMOKE.opacity * (1 - part)
      }
    },
    clear() {
      for (const puff of puffs) puff.sprite.visible = false
    },
  }
}
