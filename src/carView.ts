import * as THREE from 'three'
import { type Car, WHEEL_NAMES } from './car.ts'
import { paintCar } from './carPaint.ts'
import { CAR_SCALE } from './config.ts'
import { loadModel } from './models.ts'
import { addSponsorDecals } from './sponsor.ts'

export interface CarView {
  group: THREE.Group
  capture(): void
  snap(): void
  render(alpha: number): void
}

export async function createCarView(
  scene: THREE.Scene,
  car: Car,
  renderer: THREE.WebGLRenderer,
): Promise<CarView> {
  const model = await loadModel('raceCarRed')
  model.scale.setScalar(CAR_SCALE)
  paintCar(model, renderer)
  addSponsorDecals(model)
  const group = new THREE.Group()
  group.add(model)
  scene.add(group)

  const wheels = WHEEL_NAMES.map((name) => {
    const wheel = model.getObjectByName(name)
    if (!wheel) throw new Error(`Hjulet ${name} saknas i bilmodellen`)
    wheel.rotation.order = 'YXZ' // styr först, snurra sedan
    return wheel
  })

  const position = new THREE.Vector3()
  const rotation = new THREE.Quaternion()
  const previousPosition = new THREE.Vector3()
  const previousRotation = new THREE.Quaternion()

  /** Anropas efter varje fysiksteg. */
  function capture(): void {
    previousPosition.copy(position)
    previousRotation.copy(rotation)
    position.copy(car.body.translation())
    rotation.copy(car.body.rotation())
  }

  /** Hoppa direkt till bilens läge, utan interpolering. */
  function snap(): void {
    capture()
    capture()
  }
  snap()

  /** alpha anger hur långt vi kommit mellan två fysiksteg, 0–1. */
  function render(alpha: number): void {
    group.position.lerpVectors(previousPosition, position, alpha)
    group.quaternion.slerpQuaternions(previousRotation, rotation, alpha)
    wheels.forEach((wheel, i) => {
      const mount = car.vehicle.wheelChassisConnectionPointCs(i)!
      const length = car.vehicle.wheelSuspensionLength(i)!
      wheel.position.y = (mount.y - length) / CAR_SCALE
      wheel.rotation.y = car.vehicle.wheelSteering(i)!
      wheel.rotation.x = car.vehicle.wheelRotation(i)!
    })
  }

  return { group, capture, snap, render }
}
