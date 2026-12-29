import * as THREE from 'three'
import type { Car } from './car.ts'
import { paintCar } from './carPaint.ts'
import { AXLE_HEIGHT } from './cars/parts.ts'
import { CAR_SCALE, RACE, TAP_DRIFT } from './config.ts'
import { addSponsorDecals } from './sponsor.ts'
import type { CarModel } from './cars/index.ts'
import { bodyHeight, bodyLift, type Drop } from './rideHeight.ts'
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
   * drop lyfter bilen och snurrar den runt sin längdaxel, före start.
   */
  render(alpha: number, drift?: number, burnout?: Burnout, drop?: Drop): void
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

  function render(alpha: number, drift = 0, burnout?: Burnout, { height, roll }: Drop = { height: 0, roll: 0 }): void {
    shown += (drift - shown) * 0.25
    group.position.lerpVectors(previousPosition, position, alpha)
    group.quaternion.slerpQuaternions(previousRotation, rotation, alpha)
    group.position.y += height // kameran följer med upp
    // Hjulens höjd i modellens mått, räknat som för fysikens hjulradie.
    const heights = wheels.map((node) => {
      const { wheel } = node.userData as { wheel: number }
      const mount = car.vehicle.wheelChassisConnectionPointCs(wheel)!
      return (mount.y - car.vehicle.wheelSuspensionLength(wheel)!) / CAR_SCALE
    })
    const lift = bodyLift(heights.map((height) => height - AXLE_HEIGHT))
    // Modellens nollpunkt ligger vid marken; flytta den så att bilen snurrar runt sin mitt.
    body.position.x = RACE.dropRollPivot * Math.sin(roll)
    body.position.y = bodyHeight(lift, car.kart.hop()) + RACE.dropRollPivot * (1 - Math.cos(roll))
    body.rotation.set(0, shown * TAP_DRIFT.visualAngle, shown * TAP_DRIFT.lean + roll)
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

  const rearWheel = (side: number, target: THREE.Vector3): THREE.Vector3 =>
    group.localToWorld(target.set(side * 0.24 * CAR_SCALE, 0.05 * CAR_SCALE, -0.56 * CAR_SCALE))

  const setCar = (next: Car): void => {
    car = next
    snap()
  }

  return { group, setModel, setCar, capture, snap, render, rearWheel }
}
