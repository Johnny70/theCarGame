import RAPIER from '@dimforge/rapier3d-compat'
import { CAR, CAR_SCALE, GRAVITY } from './config.ts'

export interface CarInput {
  throttle: boolean
  brake: boolean
  left: boolean
  right: boolean
  handbrake: boolean
}

// Hjulens lägen i modellens koordinater. Nosen pekar mot +Z, vänster är +X.
const WHEEL_X = 0.205
const WHEEL_Y = 0.1176
const FRONT_Z = 0.3277
const BACK_Z = -0.4734
export const WHEEL_RADIUS = 0.1411 * CAR_SCALE

export const WHEEL_NAMES = ['wheelFrontLeft', 'wheelFrontRight', 'wheelBackLeft', 'wheelBackRight']
const FRONT = [0, 1]
const BACK = [2, 3]

export interface Car {
  body: RAPIER.RigidBody
  vehicle: RAPIER.DynamicRayCastVehicleController
  update(input: CarInput, dt: number): void
  reset(): void
  /** Skjuter på bilen framåt med extra acceleration, bara när hjulen har kontakt. */
  push(acceleration: number, dt: number): void
  /** Fart i bilens färdriktning, m/s. Negativ vid backning. */
  forwardSpeed(): number
  /** Fart i sidled, m/s. Noll när inga hjul har markkontakt. */
  slipSpeed(): number
}

/** isDrivable avgör vilka kolliderare hjulen får stå på. */
export function createCar(
  world: RAPIER.World,
  start: { x: number; y: number; z: number },
  isDrivable?: (collider: RAPIER.Collider) => boolean,
): Car {
  const body = world.createRigidBody(
    RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(start.x, start.y, start.z)
      // Massan sätts för hand för att få en låg tyngdpunkt så bilen inte välter.
      .setAdditionalMassProperties(
        CAR.mass,
        { x: 0, y: 0.35, z: -0.2 },
        { x: 190, y: 220, z: 90 },
        { x: 0, y: 0, z: 0, w: 1 },
      )
      .setCanSleep(false)
      .setCcdEnabled(true),
  )
  world.createCollider(
    RAPIER.ColliderDesc.cuboid(1.1, 0.3, 1.9).setTranslation(0, 0.75, -0.05).setDensity(0),
    body,
  )

  const vehicle = world.createVehicleController(body)
  vehicle.setIndexForwardAxis = 2

  // Fjädringen trycks ihop så här mycket när bilen står stilla.
  const sag = GRAVITY / (4 * CAR.suspensionStiffness)
  const mountY = WHEEL_Y * CAR_SCALE + CAR.suspensionRest - sag

  const wheels = [
    [WHEEL_X, FRONT_Z],
    [-WHEEL_X, FRONT_Z],
    [WHEEL_X, BACK_Z],
    [-WHEEL_X, BACK_Z],
  ]
  wheels.forEach(([x, z], i) => {
    vehicle.addWheel(
      { x: x * CAR_SCALE, y: mountY, z: z * CAR_SCALE },
      { x: 0, y: -1, z: 0 },
      { x: -1, y: 0, z: 0 },
      CAR.suspensionRest,
      WHEEL_RADIUS,
    )
    vehicle.setWheelSuspensionStiffness(i, CAR.suspensionStiffness)
    vehicle.setWheelSuspensionCompression(i, CAR.suspensionCompression)
    vehicle.setWheelSuspensionRelaxation(i, CAR.suspensionRelaxation)
    vehicle.setWheelSideFrictionStiffness(i, CAR.sideStiffness)
  })

  let steering = 0

  function forwardSpeed(): number {
    const q = body.rotation()
    const v = body.linvel()
    return (
      v.x * 2 * (q.x * q.z + q.w * q.y) +
      v.y * 2 * (q.y * q.z - q.w * q.x) +
      v.z * (1 - 2 * (q.x * q.x + q.y * q.y))
    )
  }

  function isGrounded(): boolean {
    return [...FRONT, ...BACK].some((i) => vehicle.wheelIsInContact(i))
  }

  function slipSpeed(): number {
    if (!isGrounded()) return 0
    const q = body.rotation()
    const v = body.linvel()
    return Math.abs(
      v.x * (1 - 2 * (q.y * q.y + q.z * q.z)) +
        v.y * 2 * (q.x * q.y + q.w * q.z) +
        v.z * 2 * (q.x * q.z - q.w * q.y),
    )
  }

  function update(input: CarInput, dt: number): void {
    const speed = forwardSpeed()
    const ratio = Math.min(Math.abs(speed) / CAR.topSpeed, 1)

    const maxSteer = CAR.steerLow + (CAR.steerHigh - CAR.steerLow) * Math.sqrt(ratio)
    const target = (Number(input.left) - Number(input.right)) * maxSteer
    const step = CAR.steerSpeed * dt
    steering += Math.max(-step, Math.min(step, target - steering))

    let engine = 0
    let brake = 0
    if (input.throttle) {
      if (speed < -1) brake = CAR.brakeImpulse
      else engine = CAR.engineForce * (1 - ratio * ratio)
    } else if (input.brake) {
      if (speed > 1) brake = CAR.brakeImpulse
      else if (speed > -CAR.reverseTopSpeed) engine = -CAR.reverseForce
    } else {
      brake = CAR.rollingBrake
    }

    for (const i of FRONT) {
      vehicle.setWheelSteering(i, steering)
      vehicle.setWheelBrake(i, brake)
      vehicle.setWheelFrictionSlip(i, CAR.grip)
    }
    for (const i of BACK) {
      // Rapier bromsar bara hjul som saknar motorkraft.
      vehicle.setWheelEngineForce(i, input.handbrake ? 0 : engine)
      vehicle.setWheelBrake(i, input.handbrake ? CAR.brakeImpulse * 0.5 : brake)
      vehicle.setWheelFrictionSlip(i, input.handbrake ? CAR.handbrakeRearGrip : CAR.grip)
    }

    vehicle.updateVehicle(dt, undefined, undefined, isDrivable)

    // Nedåtkraft längs bilens egen ned-riktning, bara när hjulen har kontakt.
    if (isGrounded()) {
      const q = body.rotation()
      const force = CAR.downforce * Math.abs(speed) * CAR.mass * dt
      body.applyImpulse(
        {
          x: -2 * (q.x * q.y - q.w * q.z) * force,
          y: -(1 - 2 * (q.x * q.x + q.z * q.z)) * force,
          z: -2 * (q.y * q.z + q.w * q.x) * force,
        },
        true,
      )
    }
  }

  function push(acceleration: number, dt: number): void {
    if (acceleration <= 0 || !isGrounded()) return
    const q = body.rotation()
    const impulse = CAR.mass * acceleration * dt
    body.applyImpulse(
      {
        x: 2 * (q.x * q.z + q.w * q.y) * impulse,
        y: 2 * (q.y * q.z - q.w * q.x) * impulse,
        z: (1 - 2 * (q.x * q.x + q.y * q.y)) * impulse,
      },
      true,
    )
  }

  function reset(): void {
    steering = 0
    body.setTranslation(start, true)
    body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
    body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    body.setAngvel({ x: 0, y: 0, z: 0 }, true)
  }

  return { body, vehicle, update, reset, push, forwardSpeed, slipSpeed }
}
