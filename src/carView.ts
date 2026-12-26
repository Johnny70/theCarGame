import * as THREE from 'three'
import type { Car } from './car.ts'
import { paintCar } from './carPaint.ts'
import { CAR_SCALE } from './config.ts'
import { addSponsorDecals } from './sponsor.ts'
import type { CarModel } from './cars/index.ts'
import { reflect } from './sky.ts'

export interface CarView {
  group: THREE.Group
  setModel(model: CarModel): void
  capture(): void
  snap(): void
  render(alpha: number): void
}

export function createCarView(
  scene: THREE.Scene,
  car: Car,
  renderer: THREE.WebGLRenderer,
  initial: CarModel,
): CarView {
  const group = new THREE.Group()
  scene.add(group)
  let wheels: THREE.Object3D[] = []

  function setModel(spec: CarModel): void {
    const model = spec.build()
    paintCar(model, renderer)
    addSponsorDecals(model, spec.decals) // före skalningen, dekalerna räknas fram i modellens koordinater
    model.scale.setScalar(CAR_SCALE)
    reflect(model, scene.background)
    wheels = model.children.filter((child) => child.userData.wheel !== undefined)
    for (const wheel of wheels) wheel.rotation.order = 'YXZ' // styr först, snurra sedan
    group.clear()
    group.add(model)
  }
  setModel(initial)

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
    for (const node of wheels) {
      const { wheel, spin, drop } = node.userData as { wheel: number; spin: number; drop: number }
      const mount = car.vehicle.wheelChassisConnectionPointCs(wheel)!
      const length = car.vehicle.wheelSuspensionLength(wheel)!
      node.position.y = (mount.y - length) / CAR_SCALE - drop
      node.rotation.y = car.vehicle.wheelSteering(wheel)!
      node.rotation.x = car.vehicle.wheelRotation(wheel)! * spin
    }
  }

  return { group, setModel, capture, snap, render }
}
