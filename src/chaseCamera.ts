import * as THREE from 'three'
import { type CameraPose, CHASE_POSE } from './cameraPose.ts'

export interface ChaseCamera {
  camera: THREE.PerspectiveCamera
  update(car: THREE.Object3D, dt: number, snap?: boolean, pose?: CameraPose): void
}

export function createChaseCamera(): ChaseCamera {
  const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 1500)
  const heading = new THREE.Vector3(0, 0, 1)
  const forward = new THREE.Vector3()
  const offset = new THREE.Vector3()
  const target = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)

  function update(car: THREE.Object3D, dt: number, snap = false, pose = CHASE_POSE): void {
    // Följ bara bilens kurs i planet, så att kameran inte rullar med i hopp.
    forward.set(0, 0, 1).applyQuaternion(car.quaternion).setY(0)
    if (forward.lengthSq() > 0.01) {
      heading.lerp(forward.normalize(), snap ? 1 : 1 - Math.exp(-6 * dt)).normalize()
    }
    offset.copy(heading).applyAxisAngle(up, pose.angle)
    camera.position.copy(car.position).addScaledVector(offset, pose.distance)
    camera.position.y += pose.height
    target.copy(car.position).addScaledVector(heading, pose.lookAhead)
    target.y += 1
    camera.lookAt(target)
  }

  return { camera, update }
}
