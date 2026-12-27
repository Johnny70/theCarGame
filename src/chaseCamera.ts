import * as THREE from 'three'
import { type CameraPose, CHASE_POSE } from './cameraPose.ts'
import { CAR, DASHBOARD, SPEED_FEEL, TAP_DRIFT } from './config.ts'

export interface ChaseCamera {
  camera: THREE.PerspectiveCamera
  update(car: THREE.Object3D, dt: number, snap?: boolean, pose?: CameraPose, speed?: number, drift?: number): void
}

const BASE_FOV = 65

export function createChaseCamera(): ChaseCamera {
  const camera = new THREE.PerspectiveCamera(BASE_FOV, innerWidth / innerHeight, 0.1, 1500)
  const heading = new THREE.Vector3(0, 0, 1)
  const forward = new THREE.Vector3()
  const offset = new THREE.Vector3()
  const target = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)

  let swing = 0
  let lift = 0

  function update(car: THREE.Object3D, dt: number, snap = false, pose = CHASE_POSE, speed = 0, drift = 0): void {
    swing += (-drift * TAP_DRIFT.cameraSwing - swing) * (snap ? 1 : 1 - Math.exp(-5 * dt))
    // Fartkänsla: vidare synfält och lätt skakning ju fortare det går.
    const ratio = Math.min(Math.abs(speed) / CAR.topSpeed, 1)
    const fov = BASE_FOV + SPEED_FEEL.extraFov * ratio * ratio
    camera.fov += (fov - camera.fov) * (snap ? 1 : 1 - Math.exp(-4 * dt))
    // Under körning lyfts bilden utan att perspektivet ändras; i menyn och nedräkningen inte.
    lift += ((pose === CHASE_POSE ? DASHBOARD.liftView : 0) - lift) * (snap ? 1 : 1 - Math.exp(-4 * dt))
    camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * lift, innerWidth, innerHeight)
    // Följ bara bilens kurs i planet, så att kameran inte rullar med i hopp.
    forward.set(0, 0, 1).applyQuaternion(car.quaternion).setY(0)
    if (forward.lengthSq() > 0.01) {
      heading.lerp(forward.normalize(), snap ? 1 : 1 - Math.exp(-6 * dt)).normalize()
    }
    offset.copy(heading).applyAxisAngle(up, pose.angle + swing)
    camera.position.copy(car.position).addScaledVector(offset, pose.distance)
    const shake =
      (SPEED_FEEL.shake * Math.max(ratio - SPEED_FEEL.from, 0)) / (1 - SPEED_FEEL.from) + TAP_DRIFT.shake * Math.abs(drift)
    camera.position.y += pose.height + (Math.random() - 0.5) * shake
    camera.position.x += (Math.random() - 0.5) * shake
    target.copy(car.position).addScaledVector(offset.copy(heading).applyAxisAngle(up, swing), pose.lookAhead)
    target.y += 1
    camera.lookAt(target)
  }

  return { camera, update }
}
