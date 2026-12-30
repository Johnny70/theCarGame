// Repris av det senaste loppet ur de sparade lägena, med valbar kameravinkel.
import * as THREE from 'three'
import { type Run, sampleAt } from './ghost.ts'
import { CAMERA_LABELS, CAMERAS, type CameraName, directed, frame, tvCameras } from './replayCameras.ts'
import { inLoop, type LoopSpec, loopVantage } from './loop.ts'
import type { Layout } from './trackBuilder.ts'

const END_PAUSE = 1.5 // sekunder på sista bilden innan det börjar om

export interface ReplayFrame {
  position: THREE.Vector3
  rotation: THREE.Quaternion
  speed: number // m/s
}

export interface Replay {
  active(): boolean
  start(run: Run, layout: Pick<Layout, 'path' | 'loop'>): void
  stop(): void
  nextCamera(by: number): void
  /** Spelar fram reprisen och ger bilens läge, eller null om ingen visas. */
  step(dt: number): ReplayFrame | null
  /** Ställer kameran för bildrutan. */
  aim(camera: THREE.PerspectiveCamera): void
}

export function createReplay(element: HTMLElement): Replay {
  const label = element.querySelector<HTMLElement>('#replay-camera')!
  let run: Run | null = null
  let cameras: THREE.Vector3[] = []
  let loop: LoopSpec | null = null
  let time = 0
  let choice: CameraName = 'auto'
  const shown: ReplayFrame = { position: new THREE.Vector3(), rotation: new THREE.Quaternion(), speed: 0 }
  const heading = new THREE.Vector3(0, 0, 1)
  const forward = new THREE.Vector3()
  const next = new THREE.Vector3()
  const turn = new THREE.Quaternion()

  function show(visible: boolean): void {
    element.hidden = !visible
    document.body.classList.toggle('replaying', visible)
    label.textContent = CAMERA_LABELS[choice]
  }

  return {
    active: () => run !== null,
    start(recorded, layout) {
      run = recorded
      loop = layout.loop
      cameras = tvCameras(layout.path)
      time = 0
      choice = 'auto'
      show(true)
    },
    stop() {
      run = null
      show(false)
    },
    nextCamera(by) {
      choice = CAMERAS[(CAMERAS.indexOf(choice) + by + CAMERAS.length) % CAMERAS.length]
      label.textContent = CAMERA_LABELS[choice]
    },
    step(dt) {
      if (!run) return null
      time += dt
      if (time > run.time + END_PAUSE) time = 0
      const { from, to, alpha } = sampleAt(run, Math.min(time, run.time))!
      next.set(to[1], to[2], to[3])
      shown.position.set(from[1], from[2], from[3])
      shown.speed = to[0] > from[0] && time < run.time ? shown.position.distanceTo(next) / (to[0] - from[0]) : 0
      shown.position.lerp(next, alpha)
      shown.rotation.set(from[4], from[5], from[6], from[7]).slerp(turn.set(to[4], to[5], to[6], to[7]), alpha)
      forward.set(0, 0, 1).applyQuaternion(shown.rotation).setY(0)
      // I loopen pekar nosen uppåt eller bakåt; då behålls kursen.
      if (forward.lengthSq() > 0.25 && forward.normalize().dot(heading) > -0.5) heading.lerp(forward, 1 - Math.exp(-6 * dt)).normalize()
      else if (time < 0.1) heading.copy(forward.normalize())
      return shown
    },
    aim(camera) {
      if (!run) return
      const angle = directed(choice, time)
      let { eye, look, up, fov } = frame(angle, shown.position, shown.rotation, heading, cameras)
      // Uppe i loopen skymmer vägbanan sikten för alla utom ombordkameran.
      if (loop && angle !== 'onboard' && inLoop(loop, shown.position)) {
        ;({ eye, look } = loopVantage(loop))
        up = new THREE.Vector3(0, 1, 0)
        fov = 65
      }
      camera.clearViewOffset()
      camera.position.copy(eye)
      camera.up.copy(up)
      camera.lookAt(look)
      camera.fov = fov
      camera.updateProjectionMatrix()
    },
  }
}
