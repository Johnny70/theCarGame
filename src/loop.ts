// Loopen körs på räls: passerar bilen ingången tar spelet över, för den runt och släpper den
// på andra sidan i samma fart. För långsamt ger ett stycke upp i loopen och sedan rullar den
// tillbaka, så att man får ta ny sats. Geometrin är en korkskruv, så in- och utfart går fria.
import { Matrix4, Quaternion, Vector3 } from 'three'
import { LOOP } from './config.ts'

export interface LoopSpec {
  x: number // där loopen möter vägen
  z: number
  dx: number // färdriktning
  dz: number
}

const UP = new Vector3(0, 1, 0)
const ASPHALT_Y = -0.07

/** Hur långt åt vänster om vägens mitt loopens mittlinje ligger vid vinkeln. */
function centre(angle: number): number {
  const part = angle / (Math.PI * 2)
  return LOOP.shift * (part * part * (3 - 2 * part) - 0.5)
}

/** Punkten på loopens yta, `side` meter åt vänster om dess mitt, med riktning och ytans normal. */
export function loopPoint(spec: LoopSpec, angle: number, side = 0): { position: Vector3; forward: Vector3; up: Vector3 } {
  const flat = new Vector3(spec.dx, 0, spec.dz)
  const left = new Vector3(spec.dz, 0, -spec.dx)
  const sin = Math.sin(angle)
  const cos = Math.cos(angle)
  const position = new Vector3(spec.x, ASPHALT_Y + LOOP.radius * (1 - cos), spec.z)
    .addScaledVector(flat, LOOP.radius * sin)
    .addScaledVector(left, centre(angle) + side)
  const forward = flat.clone().multiplyScalar(cos).addScaledVector(UP, sin)
  const up = flat.clone().multiplyScalar(-sin).addScaledVector(UP, cos)
  return { position, forward, up }
}

/** Kameraplatsen vid sidan av loopen, därifrån hela varvet syns. */
export function loopVantage(spec: LoopSpec): { eye: Vector3; look: Vector3 } {
  const { side, height, back } = LOOP.camera
  return {
    eye: new Vector3(spec.x - spec.dz * side - spec.dx * back, height, spec.z + spec.dx * side - spec.dz * back),
    look: new Vector3(spec.x, LOOP.radius, spec.z),
  }
}

/** Sant när bilen är uppe i loopen. */
export function inLoop(spec: LoopSpec, car: { x: number; y: number; z: number }): boolean {
  return car.y > 1.5 && Math.hypot(car.x - spec.x, car.z - spec.z) < LOOP.radius + LOOP.shift
}

interface Vector {
  x: number
  y: number
  z: number
}

/** Det av fysikkroppen som rälsen behöver. */
export interface Ridden {
  translation(): Vector
  linvel(): Vector
  setTranslation(value: Vector, wake: boolean): void
  setRotation(value: { x: number; y: number; z: number; w: number }, wake: boolean): void
  setLinvel(value: Vector, wake: boolean): void
  setAngvel(value: Vector, wake: boolean): void
}

export interface LoopRide {
  active(): boolean
  /**
   * Anropas efter varje fysiksteg med läget före steget. Ger 'short' det steg bilen kör in
   * för långsamt för att komma runt.
   */
  step(body: Ridden, from: Vector, dt: number): 'short' | null
  cancel(): void
}

export function createLoopRide(spec: LoopSpec): LoopRide {
  let ride: { angle: number; speed: number; height: number; side: number; gravity: number } | null = null

  const along = (p: Vector): number => (p.x - spec.x) * spec.dx + (p.z - spec.z) * spec.dz
  const sideways = (p: Vector): number => (p.x - spec.x) * spec.dz - (p.z - spec.z) * spec.dx

  function place(body: Ridden, speed: number): void {
    const { angle, height, side } = ride!
    // Sidläget vid infarten tonas bort under första kvarten.
    const offset = side * Math.max(1 - angle / (Math.PI / 2), 0)
    const { position, forward, up } = loopPoint(spec, angle, offset)
    position.addScaledVector(up, height)
    const basis = new Matrix4().makeBasis(new Vector3().crossVectors(up, forward), up, forward)
    body.setTranslation(position, true)
    body.setRotation(new Quaternion().setFromRotationMatrix(basis), true)
    body.setLinvel(forward.multiplyScalar(speed), true)
    body.setAngvel({ x: 0, y: 0, z: 0 }, true)
  }

  function enter(body: Ridden, from: Vector): 'short' | null {
    const to = body.translation()
    if (along(from) >= 0 || along(to) < 0 || Math.abs(sideways(to)) > LOOP.catchWidth || to.y > LOOP.catchHeight) return null
    const v = body.linvel()
    let speed = v.x * spec.dx + v.z * spec.dz
    if (speed <= 0) return null
    const short = speed < LOOP.minSpeed
    // Tyngden på rälsen är vald så att lägsta farten precis når toppen.
    const gravity = short ? LOOP.minSpeed ** 2 / (4 * LOOP.radius) : 0
    // Aldrig så nära toppen att bilen blir hängande där.
    if (short) speed = Math.min(speed, LOOP.minSpeed * 0.9)
    ride = { angle: 0, speed, gravity, height: to.y - ASPHALT_Y, side: sideways(to) - centre(0) }
    place(body, speed)
    return short ? 'short' : null
  }

  return {
    active: () => ride !== null,
    step(body, from, dt) {
      if (!ride) return enter(body, from)
      ride.speed -= ride.gravity * Math.sin(ride.angle) * dt
      ride.angle += (ride.speed * dt) / LOOP.radius
      if (ride.angle >= Math.PI * 2) {
        // Ut på vägen igen, en bit förbi loopens fot.
        ride.angle = Math.PI * 2
        place(body, ride.speed)
        ride = null
      } else if (ride.angle <= 0) {
        ride.angle = 0
        place(body, ride.speed)
        const p = body.translation()
        body.setTranslation({ x: p.x - spec.dx * 0.5, y: p.y, z: p.z - spec.dz * 0.5 }, true)
        ride = null
      } else place(body, ride.speed)
      return null
    },
    cancel() {
      ride = null
    },
  }
}
