import RAPIER from '@dimforge/rapier3d-compat'
import { ARCADE, AUTO_DRIFT, CAR, CAR_SCALE, DRIFT, GRAVITY, KART, PEDAL_PRESSED, RACE, TAP_DRIFT } from './config.ts'
import type { DriftAssist } from './driftAssist.ts'
import { createKartDrift, type KartDrift } from './kartDrift.ts'
import { createTapDrift } from './tapDrift.ts'

export interface CarInput {
  throttle: number // 0–1
  brake: number // 0–1, backar när bilen står
  steer: number // -1 till 1, positivt åt vänster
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

/** 'arcade': ratten styr bilen direkt, utan däckfysik. 'auto': sladdar av sig själv i kurvor. 'classic': handbromsdrift och bromsnudd. 'kart': hopp, låst sladd och turbo. */
export type DriftStyle = 'auto' | 'arcade' | 'classic' | 'kart'

export interface Car {
  setDriftStyle(style: DriftStyle): void
  kart: Pick<KartDrift, 'direction' | 'level' | 'charge' | 'boost' | 'hop'>
  body: RAPIER.RigidBody
  vehicle: RAPIER.DynamicRayCastVehicleController
  update(input: CarInput, dt: number): void
  reset(): void
  /** Skjuter på bilen framåt med extra acceleration, bara när hjulen har kontakt. */
  push(acceleration: number, dt: number): void
  /** Däckens grepp i förhållande till kalla däck, 1 = som vanligt. */
  setTyres(grip: number): void
  /** Sant när inget hjul har markkontakt. */
  airborne(): boolean
  /** Fart i bilens färdriktning, m/s. Negativ vid backning. */
  forwardSpeed(): number
  /** Fart i sidled, m/s. Noll när inga hjul har markkontakt. */
  slipSpeed(): number
  /** Vinkeln mellan nos och färdriktning i radianer, 0 när bilen går rakt. */
  slideAngle(): number
  /** Bromssladden: -1 till 1 med håll, 0 när bilen går rakt. Till bild och ljud. */
  tapAmount(): number
  /** Stänger av driften en kort stund, t.ex. vid sargkontakt. */
  blockDrift(seconds: number): void
}

/** isDrivable avgör vilka kolliderare hjulen får stå på. */
export function createCar(
  world: RAPIER.World,
  start: { x: number; y: number; z: number },
  isDrivable?: (collider: RAPIER.Collider) => boolean,
  assist?: DriftAssist,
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
  let driftBlocked = 0 // sekunder kvar
  const tapDrift = createTapDrift()
  const kart = createKartDrift()
  let style: DriftStyle = 'classic'
  let tyres = 1
  let tapAmount = 0 // tonas ut efter sladden
  let tapKick = 0
  let tapSeconds = 0
  let exitLeft = 0
  let autoSide = 0 // den enkla sladdens håll, 0 utan sladd
  let autoSize = 0 // hur stor den vuxit, 0–1
  let arcadeSteer = 0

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

    driftBlocked = Math.max(driftBlocked - dt, 0)
    const classic = style === 'classic'
    const drifting = classic && input.handbrake && input.throttle > 0 && speed > DRIFT.minSpeed && driftBlocked === 0 && isGrounded()
    const canTap = classic && speed > TAP_DRIFT.minSpeed && driftBlocked === 0 && isGrounded() && !input.handbrake
    const tap = tapDrift.step(input, canTap, dt)
    const auto = style === 'auto'
    if (auto) {
      const possible = speed > AUTO_DRIFT.minSpeed && input.throttle > PEDAL_PRESSED && driftBlocked === 0 && isGrounded()
      const needed = autoSide && Math.sign(input.steer) === autoSide ? AUTO_DRIFT.steerOut : AUTO_DRIFT.steerIn
      const { x, z } = body.translation()
      const v = body.linvel()
      const road = assist?.bend({ x, z, vx: v.x, vz: v.z }) ?? 0
      // Vägens kurva väljer hållet; annars räcker det att svänga rejält.
      const side = !possible ? 0 : Math.abs(road) > AUTO_DRIFT.bend ? Math.sign(road) : Math.abs(input.steer) > needed ? Math.sign(input.steer) : 0
      if (side !== autoSide) autoSize = AUTO_DRIFT.base
      autoSide = side
      // Sladden växer av sig själv. Ratten utåt håller emot, inåt skyndar på.
      autoSize = Math.max(AUTO_DRIFT.least, Math.min(1, autoSize + (AUTO_DRIFT.grow + AUTO_DRIFT.control * input.steer * side) * dt))
      const amount = side * autoSize
      // Tonar in och ut mellan -1 och 1, som allt som syns och hörs följer.
      const change = autoSide ? AUTO_DRIFT.attack * dt : dt / AUTO_DRIFT.release
      tapAmount += Math.max(-change, Math.min(change, amount - tapAmount))
      tapKick = tapSeconds = 0
    } else if (tap) {
      if (tapSeconds === 0) tapKick = TAP_DRIFT.kick
      tapSeconds += dt
      tapAmount = tap
    } else {
      if (tapSeconds > 0.3) exitLeft = TAP_DRIFT.exitSeconds
      tapSeconds = 0
      const fade = TAP_DRIFT.release > 0 && input.handbrake === false && driftBlocked === 0 ? dt / TAP_DRIFT.release : 1
      tapAmount = Math.sign(tapAmount) * Math.max(Math.abs(tapAmount) - fade, 0)
    }
    tapKick *= Math.exp(-6 * dt)
    if (style === 'kart') kart.step(input, speed > KART.minSpeed && driftBlocked === 0 && isGrounded(), dt)
    const kartSide = kart.direction()
    exitLeft = Math.max(exitLeft - dt, 0)
    // Varma däck märks mest i att bilen svänger in villigare.
    const maxSteer = (CAR.steerLow + (CAR.steerHigh - CAR.steerLow) * Math.sqrt(ratio)) * (1 + (tyres - 1) * 0.6)
    const target = input.steer * maxSteer
    // Mjuk insvängning men snabb upprätning, så att bilen är lätt att hålla rak.
    const returning = Math.abs(target) < Math.abs(steering) || target * steering < 0
    const step = (returning ? CAR.steerReturn : CAR.steerSpeed) * dt
    steering += Math.max(-step, Math.min(step, target - steering))

    let engine = 0
    let brake = 0
    // I den enkla sladden finns ingen handbroms i farten; den skulle bara slänga ut bakändan.
    const handbrake = input.handbrake && !(auto && Math.abs(speed) > 1)
    if (input.throttle > 0) {
      if (speed < -1) brake = CAR.brakeImpulse * input.throttle
      else engine = CAR.engineForce * (1 - ratio * ratio) * input.throttle
    } else if (input.brake > 0) {
      if (speed > 1) brake = CAR.brakeImpulse * input.brake
      else if (speed > -CAR.reverseTopSpeed) engine = -CAR.reverseForce * input.brake
    } else {
      brake = CAR.rollingBrake
    }

    for (const i of [...FRONT, ...BACK]) {
      vehicle.setWheelSideFrictionStiffness(i, drifting ? DRIFT.sideStiffness : kartSide ? KART.sideStiffness : tapAmount ? TAP_DRIFT.sideStiffness : CAR.sideStiffness * tyres)
    }
    for (const i of FRONT) {
      vehicle.setWheelSteering(i, steering)
      vehicle.setWheelBrake(i, brake)
      vehicle.setWheelFrictionSlip(i, CAR.grip * tyres)
    }
    for (const i of BACK) {
      // Rapier bromsar bara hjul som saknar motorkraft.
      vehicle.setWheelEngineForce(i, handbrake && input.throttle === 0 ? 0 : engine)
      // Med gas låses inte bakhjulen, annars snurrar bilen. Utan gas håller handbromsen den stilla.
      vehicle.setWheelBrake(i, handbrake && input.throttle === 0 ? CAR.brakeImpulse * 0.5 : brake)
      vehicle.setWheelFrictionSlip(i, CAR.grip * tyres)
    }
    // Arkadkörningen sätter själv farten; hjulen bär bara upp bilen.
    if (style === 'arcade') {
      for (const i of [...FRONT, ...BACK]) {
        vehicle.setWheelEngineForce(i, 0)
        vehicle.setWheelBrake(i, 0)
        vehicle.setWheelFrictionSlip(i, 0)
        vehicle.setWheelSideFrictionStiffness(i, 0)
      }
    }

    vehicle.updateVehicle(dt, undefined, undefined, isDrivable)
    if (style === 'arcade' && isGrounded()) arcade(input, dt)

    const alongRoad = (turn: number): number => {
      const { x, z } = body.translation()
      const v = body.linvel()
      return assist ? assist({ x, z, vx: v.x, vz: v.z }, input.steer, turn) : turn
    }
    if (drifting) drift(alongRoad(input.steer * DRIFT.turnRate), input.steer * DRIFT.angle, DRIFT.response, dt)
    else if (kartSide) drift(alongRoad(kart.turnRate()), kartSide * KART.angle, KART.response, dt)
    else if (auto && tapAmount && isGrounded()) {
      drift(alongRoad(tapAmount * AUTO_DRIFT.turnRate), tapAmount * AUTO_DRIFT.angle, AUTO_DRIFT.attack, dt)
      const excess = Math.max(Math.abs(tapAmount) - AUTO_DRIFT.dragFrom, 0) / (1 - AUTO_DRIFT.dragFrom)
      push(-AUTO_DRIFT.drag * excess, dt)
    } else if (tapAmount && isGrounded()) {
      const side = Math.sign(tapAmount)
      const along = Math.max(input.steer * side, 0)
      const turn = tap ? side * TAP_DRIFT.turnRate * (1 - TAP_DRIFT.steerControl * (1 - along)) : input.steer * TAP_DRIFT.turnRate * Math.abs(tapAmount)
      drift(alongRoad(turn), tapAmount * TAP_DRIFT.angle, TAP_DRIFT.attack, dt, side * tapKick)
      if (tap) push(TAP_DRIFT.speedChange, dt)
    }
    limitSlide(tapAmount ? Math.max(auto ? AUTO_DRIFT.angle : TAP_DRIFT.angle, DRIFT.maxAngle) : DRIFT.maxAngle)
    push(exitLeft > 0 ? TAP_DRIFT.exitBoost : 0, dt)
    push(kart.boost(), dt)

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

  /** Farten följer pedalerna, ratten vrider nosen och färdriktningen glider efter. */
  function arcade({ throttle, brake, steer, handbrake }: CarInput, dt: number): void {
    const q = body.rotation()
    const v = body.linvel()
    const heading = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y))
    const flat = Math.hypot(v.x, v.z)
    let speed = v.x * Math.sin(heading) + v.z * Math.cos(heading) < 0 ? -flat : flat

    const toward = (target: number, rate: number): number => speed + Math.max(-rate * dt, Math.min(rate * dt, target - speed))
    const ratio = Math.min(Math.abs(speed) / CAR.topSpeed, 1)
    const power = (2 * CAR.engineForce) / CAR.mass
    if (throttle > 0) speed = speed < -0.5 ? toward(0, ARCADE.brake * throttle) : speed + power * (1 - ratio * ratio) * throttle * dt
    else if (brake > 0) speed = speed > 0.5 ? toward(0, ARCADE.brake * brake) : toward(-CAR.reverseTopSpeed, (CAR.reverseForce / CAR.mass) * 2 * brake)
    else speed = toward(0, ARCADE.coast)

    arcadeSteer += (steer - arcadeSteer) * Math.min(1, ARCADE.response * dt)
    const moving = Math.min(Math.abs(speed) / ARCADE.fullTurnSpeed, 1) * Math.sign(speed)
    const sharper = (handbrake ? ARCADE.slideTurn : 1) * (1 + (tyres - 1) * 0.6)
    const spin = body.angvel()
    body.setAngvel({ x: spin.x, y: arcadeSteer * ARCADE.turn * moving * (1 - ARCADE.highSpeedCalm * ratio) * sharper, z: spin.z }, true)

    const nose = speed < 0 ? heading + Math.PI : heading
    const travel = flat > 0.5 ? Math.atan2(v.x, v.z) : nose
    const lag = Math.atan2(Math.sin(nose - travel), Math.cos(nose - travel))
    const course = travel + lag * Math.min(1, (handbrake ? ARCADE.slideGrip : ARCADE.grip) * dt)
    body.setLinvel({ x: Math.abs(speed) * Math.sin(course), y: v.y, z: Math.abs(speed) * Math.cos(course) }, true)
  }

  /** Vinkeln från färdriktningen till nosen, med tecken. Noll i luften, vid backning och i krypfart. */
  function signedSlide(): number {
    if (!isGrounded() || forwardSpeed() <= 0) return 0
    const q = body.rotation()
    const v = body.linvel()
    if (Math.hypot(v.x, v.z) < DRIFT.minSpeed) return 0
    const heading = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y))
    const difference = heading - Math.atan2(v.x, v.z)
    return Math.atan2(Math.sin(difference), Math.cos(difference))
  }

  /**
   * Sladden styrs av spelet, inte av däcken: färdriktningen svänger med ratten och nosen
   * ställs snett inåt. Farten behålls.
   */
  function drift(turn: number, angle: number, response: number, dt: number, kick = 0): void {
    const v = body.linvel()
    const cos = Math.cos(turn * dt)
    const sin = Math.sin(turn * dt)
    body.setLinvel({ x: v.x * cos + v.z * sin, y: v.y, z: v.z * cos - v.x * sin }, true)
    const spin = body.angvel()
    const correction = (angle - signedSlide()) * response
    body.setAngvel({ x: spin.x, y: turn + correction + kick, z: spin.z }, true)
  }

  /** Vrider tillbaka bilen när den står snedare än tillåtet. */
  function limitSlide(maxAngle: number): void {
    const slide = signedSlide()
    const excess = Math.abs(slide) - maxAngle
    if (excess <= 0) return
    const side = Math.sign(slide)
    const spin = body.angvel()
    const limit = -excess * DRIFT.correction // vridning bort från färdriktningen räknas positiv
    if (spin.y * side > limit) body.setAngvel({ x: spin.x, y: limit * side, z: spin.z }, true)
  }

  function push(acceleration: number, dt: number): void {
    if (acceleration === 0 || !isGrounded()) return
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
    driftBlocked = 0
    tapDrift.reset()
    kart.reset()
    autoSide = autoSize = arcadeSteer = 0
    tapAmount = tapKick = tapSeconds = exitLeft = 0
    body.setTranslation({ x: start.x, y: RACE.startHeight, z: start.z }, true)
    body.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
    body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    body.setAngvel({ x: 0, y: 0, z: 0 }, true)
  }

  function setDriftStyle(next: DriftStyle): void {
    if (next === style) return
    style = next
    kart.reset()
    tapDrift.reset()
    autoSide = autoSize = tapAmount = 0
  }

  return { kart, setDriftStyle, body, vehicle, update, reset, push, forwardSpeed, slipSpeed, slideAngle: () => Math.abs(signedSlide()),
    airborne: () => !isGrounded(),
    setTyres: (grip) => {
      tyres = grip
    },
    tapAmount: () => tapAmount,
    blockDrift: (seconds) => {
      driftBlocked = seconds
    },
  }
}
