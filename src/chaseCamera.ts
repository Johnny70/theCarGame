import * as THREE from 'three'

export interface ChaseCamera {
  camera: THREE.PerspectiveCamera
  update(car: THREE.Object3D, dt: number, snap?: boolean): void
}

export function createChaseCamera(): ChaseCamera {
  const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 1500)
  const heading = new THREE.Vector3(0, 0, 1)
  const forward = new THREE.Vector3()
  const target = new THREE.Vector3()

  function update(car: THREE.Object3D, dt: number, snap = false): void {
    // Följ bara bilens kurs i planet, så att kameran inte rullar med i hopp.
    forward.set(0, 0, 1).applyQuaternion(car.quaternion).setY(0)
    if (forward.lengthSq() > 0.01) {
      heading.lerp(forward.normalize(), snap ? 1 : 1 - Math.exp(-6 * dt)).normalize()
    }
    camera.position.copy(car.position).addScaledVector(heading, -8)
    camera.position.y += 3.5
    target.copy(car.position).addScaledVector(heading, 4)
    target.y += 1
    camera.lookAt(target)
  }

  return { camera, update }
}
