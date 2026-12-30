import * as THREE from 'three'
import { type Car, WHEEL_RADIUS } from './car.ts'
import { paintCar } from './carPaint.ts'
import { AXLE_HEIGHT } from './cars/parts.ts'
import { CAR_SCALE, TAP_DRIFT } from './config.ts'
import { addSponsorDecals } from './sponsor.ts'
import type { CarModel } from './cars/index.ts'
import { bodyHeight, bodyLift, levelled, wheelHeights } from './rideHeight.ts'
import { reflect } from './sky.ts'

/** Spinnande bakhjul och vridna framhjul under däckvärmningen. */
export interface Burnout {
  spin: number // radianer bakhjulen snurrat
  steer: number // -1 till 1
  shake: number // meter
}

export interface CarView {
  group: THREE.Group
  setModel(model: CarModel): void
  /** Följer en annan fysikbil, efter banbyte. */
  setCar(next: Car): void
  capture(): void
  snap(): void
  /**
   * drift (-1 till 1) ritar bilen sned och krängande utöver vad fysiken gör.
   * height lyfter bilen ovanför marken, före start.
   */
  render(alpha: number, drift?: number, burnout?: Burnout, height?: number): void
  /** Ställer bilen för en repris; `rolled` är meter den rullat sedan förra bildrutan. */
  replay(position: THREE.Vector3, rotation: THREE.Quaternion, rolled: number): void
  /** Världsläget för vänster (1) eller höger (-1) bakhjul. */
  rearWheel(side: number, target: THREE.Vector3): THREE.Vector3
}

export function createCarView(
  scene: THREE.Scene,
  initialCar: Car,
  renderer: THREE.WebGLRenderer,
  initial: CarModel,
): CarView {
  let car = initialCar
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
  let shown = 0

  function render(alpha: number, drift = 0, burnout?: Burnout, height = 0): void {
    shown += (drift - shown) * 0.25
    group.position.lerpVectors(previousPosition, position, alpha)
    group.quaternion.slerpQuaternions(previousRotation, rotation, alpha)
    if (!car.airborne()) levelled(group.quaternion)
    // Hjulens höjd i modellens mått, räknat som för fysikens hjulradie.
    const heights = wheelHeights(
      car,
      wheels.map((node) => (node.userData as { wheel: number }).wheel),
      group.position,
      group.quaternion,
    )
    group.position.y += height // kameran följer med upp
    const lift = bodyLift(heights.map((height) => height - AXLE_HEIGHT))
    body.position.y = bodyHeight(lift, car.kart.hop())
    body.rotation.set(0, shown * TAP_DRIFT.visualAngle, shown * TAP_DRIFT.lean)
    if (burnout) {
      body.rotation.y = burnout.steer * 0.08 // nosen vickar med
      body.position.y += (Math.random() - 0.5) * burnout.shake
    }
    wheels.forEach((node, i) => {
      const { wheel, spin, drop } = node.userData as { wheel: number; spin: number; drop: number }
      node.position.y = heights[i] - drop - lift
      node.rotation.y = car.vehicle.wheelSteering(wheel)!
      node.rotation.x = car.vehicle.wheelRotation(wheel)! * spin
      if (!burnout) return
      if (wheel < 2) node.rotation.y = burnout.steer * 0.45
      else node.rotation.x += burnout.spin * spin
    })
  }

  function replay(at: THREE.Vector3, turned: THREE.Quaternion, rolled: number): void {
    group.position.copy(at)
    group.position.y = Math.max(at.y, 0) // i fart sjunker fysikens kropp; bilden ska stå på vägen
    levelled(group.quaternion.copy(turned))
    body.position.y = 0
    body.rotation.set(0, 0, 0)
    for (const node of wheels) {
      const { spin, drop } = node.userData as { spin: number; drop: number }
      node.position.y = AXLE_HEIGHT - drop
      node.rotation.y = 0
      node.rotation.x += (rolled / WHEEL_RADIUS) * spin
    }
  }

  const rearWheel = (side: number, target: THREE.Vector3): THREE.Vector3 =>
    group.localToWorld(target.set(side * 0.24 * CAR_SCALE, 0.05 * CAR_SCALE, -0.56 * CAR_SCALE))

  const setCar = (next: Car): void => {
    car = next
    snap()
  }

  return { group, setModel, setCar, capture, snap, render, replay, rearWheel }
}
