import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { createCar, type DriftStyle } from '../src/car.ts'
import { DRIFT_ASSIST, GRAVITY, PHYSICS_STEP } from '../src/config.ts'
import { createDriftAssist } from '../src/driftAssist.ts'
import { type PathPoint, ROAD_WIDTH } from '../src/trackBuilder.ts'

before(() => RAPIER.init())

const ENTRY = 250 // meter raksträcka före kurvan

/** Raksträcka längs +Z, en vänsterkurva på 90° med given radie och sedan raksträcka längs +X. */
function corner(radius: number): PathPoint[] {
  const path: PathPoint[] = []
  const add = (x: number, z: number, dx: number, dz: number, distance: number): void => {
    path.push({ x, y: 0, z, dx, dz, distance })
  }
  const arc = (radius * Math.PI) / 2
  for (let s = 0; s < ENTRY; s += 2) add(0, s, 0, 1, s)
  for (let s = 0; s < arc; s += 2) {
    const a = s / radius
    add(radius * (1 - Math.cos(a)), ENTRY + radius * Math.sin(a), Math.sin(a), Math.cos(a), ENTRY + s)
  }
  for (let s = 0; s < 200; s += 2) add(radius + s, ENTRY + radius, 1, 0, ENTRY + arc + s)
  return path
}

/** Sladdar genom kurvan med spaken i ett fast läge. Ger största avståndet från vägens mitt. */
function slide(how: 'tap' | 'handbrake' | 'kart', radius: number, speed: number, steer: number): number {
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
  world.timestep = PHYSICS_STEP
  world.createCollider(RAPIER.ColliderDesc.cuboid(5000, 1, 5000).setTranslation(0, -1.07, 0))
  const path = corner(radius)
  const car = createCar(world, { x: 0, y: 0.1, z: 0 }, undefined, createDriftAssist(path, false))
  const style: DriftStyle = how === 'kart' ? 'kart' : 'classic'
  car.setDriftStyle(style)
  const step = (brake: number, steering: number, handbrake: boolean, throttle = brake ? 0 : 1): void => {
    car.update({ throttle, brake, steer: steering, handbrake }, PHYSICS_STEP)
    world.step()
  }
  // Håller farten in mot kurvan med korta gaspådrag.
  while (car.body.translation().z < ENTRY) step(0, 0, false, car.forwardSpeed() < speed ? 1 : 0)
  assert.ok(car.forwardSpeed() > speed - 2, `hann upp i ${speed} m/s`)
  if (how === 'tap') for (let i = 0; i < 6; i++) step(1, 1, false)

  let worst = 0
  for (let i = 0; i < 6 / PHYSICS_STEP; i++) {
    step(0, steer, how !== 'tap')
    const { x, z } = car.body.translation()
    if (x > radius + 20) return worst
    worst = Math.max(worst, Math.min(...path.map((p) => Math.hypot(p.x - x, p.z - z))))
  }
  return Infinity // kom aldrig ur kurvan
}

for (const how of ['tap', 'handbrake', 'kart'] as const) {
  test(`${how}: bilen stannar på vägen genom kurvan även med spaken helt inåt`, () => {
    for (const radius of [30, 60]) {
      const worst = slide(how, radius, 28, 1)
      // Bilen är drygt 2 m bred, så mitten måste hålla sig en bit in från kanten.
      assert.ok(worst < ROAD_WIDTH / 2 - 1, `radie ${radius}: ${worst.toFixed(1)} m från mitten`)
    }
  })
}

test('utan sladdhjälp går samma sladd av vägen', () => {
  const { strength } = DRIFT_ASSIST
  DRIFT_ASSIST.strength = 0
  try {
    assert.ok(slide('handbrake', 60, 28, 1) > ROAD_WIDTH / 2)
  } finally {
    DRIFT_ASSIST.strength = strength
  }
})

/** Kör rakt tills farten är nådd och håller sedan ett rattläge med gas och eventuell handbroms. */
function enkel(steer: number, handbrake: boolean): { most: number; end: number; speed: number } {
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
  world.timestep = PHYSICS_STEP
  world.createCollider(RAPIER.ColliderDesc.cuboid(5000, 1, 5000).setTranslation(0, -1.07, 0))
  const car = createCar(world, { x: 0, y: 0.1, z: 0 })
  car.setDriftStyle('auto')
  const step = (steering: number, brake: boolean): void => {
    car.update({ throttle: 1, brake: 0, steer: steering, handbrake: brake }, PHYSICS_STEP)
    world.step()
  }
  while (car.forwardSpeed() < 30) step(0, false)
  let most = 0
  for (let i = 0; i < 2 / PHYSICS_STEP; i++) {
    step(steer, handbrake)
    most = Math.max(most, car.slideAngle())
  }
  const speed = car.forwardSpeed()
  for (let i = 0; i < 1 / PHYSICS_STEP; i++) step(0, false)
  return { most, end: car.slideAngle(), speed }
}

test('enkel: full ratt och gas ger en mild sladd som rätar upp sig, även med A intryckt', () => {
  for (const handbrake of [false, true]) {
    const { most, end, speed } = enkel(1, handbrake)
    assert.ok(most > 0.25 && most < 0.7, `sladdvinkel ${most.toFixed(2)}`)
    assert.ok(end < 0.08, `kvar efteråt ${end.toFixed(2)}`)
    assert.ok(speed > 20, `fart ${speed.toFixed(0)}`)
  }
})

test('enkel: liten rattrörelse sladdar inte', () => {
  assert.ok(enkel(0.3, false).most < 0.15)
})

/** Enkel sladd genom en lång kurva med gas och ett fast rattläge. Vinklar efter 0,6 och 2,5 s. */
function enkelKurva(steer: number): { early: number; late: number; off: number } {
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
  world.timestep = PHYSICS_STEP
  world.createCollider(RAPIER.ColliderDesc.cuboid(5000, 1, 5000).setTranslation(0, -1.07, 0))
  const radius = 80
  const path = corner(radius)
  const car = createCar(world, { x: 0, y: 0.1, z: 0 }, undefined, createDriftAssist(path, false))
  car.setDriftStyle('auto')
  const step = (throttle: number, steering: number): void => {
    car.update({ throttle, brake: 0, steer: steering, handbrake: false }, PHYSICS_STEP)
    world.step()
  }
  // Rakan körs utan ratt, och där får ingen sladd börja.
  while (car.body.translation().z < ENTRY - 10) step(car.forwardSpeed() < 28 ? 1 : 0, 0)
  assert.ok(car.slideAngle() < 0.05, 'ingen sladd på rakan')
  let seconds = 0
  let early = 0
  let off = 0
  while (seconds < 2.5) {
    step(1, steer)
    seconds += PHYSICS_STEP
    if (seconds <= 0.6) early = car.slideAngle()
    const { x, z } = car.body.translation()
    off = Math.max(off, Math.min(...path.map((p) => Math.hypot(p.x - x, p.z - z))))
  }
  return { early, late: car.slideAngle(), off }
}

test('enkel: sladden växer av sig själv och man håller emot med ratten', () => {
  const free = enkelKurva(0)
  const held = enkelKurva(-0.3)
  const fed = enkelKurva(0.6)
  assert.ok(free.late > free.early + 0.15, `växer ${free.early.toFixed(2)} → ${free.late.toFixed(2)}`)
  assert.ok(held.late < free.late - 0.2, `hållen ${held.late.toFixed(2)} mot ${free.late.toFixed(2)}`)
  assert.ok(held.late > 0.05, `men sladdar fortfarande ${held.late.toFixed(2)}`)
  assert.ok(fed.early > free.early + 0.04, `inåt går fortare ${fed.early.toFixed(2)} mot ${free.early.toFixed(2)}`)
  for (const { off } of [free, held, fed]) assert.ok(off < ROAD_WIDTH / 2 - 1, `${off.toFixed(1)} m från mitten`)
})
