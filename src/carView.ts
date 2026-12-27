import * as THREE from 'three'
import type { Car } from './car.ts'
import { paintCar } from './carPaint.ts'
import { AXLE_HEIGHT } from './cars/parts.ts'
import { CAR_SCALE } from './config.ts'
import { addSponsorDecals } from './sponsor.ts'
import type { CarModel } from './cars/index.ts'
import { bodyLift } from './rideHeight.ts'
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
  let body = new THREE.Group()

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
    body = model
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
    // Hjulens höjd i modellens mått, räknat som för fysikens hjulradie.
    const heights = wheels.map((node) => {
      const { wheel } = node.userData as { wheel: number }
      const mount = car.vehicle.wheelChassisConnectionPointCs(wheel)!
      return (mount.y - car.vehicle.wheelSuspensionLength(wheel)!) / CAR_SCALE
    })
    const lift = bodyLift(heights.map((height) => height - AXLE_HEIGHT))
    body.position.y = lift * CAR_SCALE
    wheels.forEach((node, i) => {
      const { wheel, spin, drop } = node.userData as { wheel: number; spin: number; drop: number }
      node.position.y = heights[i] - drop - lift
      node.rotation.y = car.vehicle.wheelSteering(wheel)!
      node.rotation.x = car.vehicle.wheelRotation(wheel)! * spin
    })
  }

  return { group, setModel, capture, snap, render }
}
