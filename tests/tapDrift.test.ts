import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { createCar } from '../src/car.ts'
import { GRAVITY, PHYSICS_STEP, TAP_DRIFT } from '../src/config.ts'
import { createTapDrift } from '../src/tapDrift.ts'

before(async () => RAPIER.init())

const gas = { throttle: 1, brake: 0, steer: 1 }
const tap = { throttle: 1, brake: 1, steer: 1 }

test('en nudd i en sväng startar sladden, som håller tills ratten eller gasen släpps', () => {
  const drift = createTapDrift()
  assert.equal(drift.step(gas, true, 0.1), 0)
  assert.equal(drift.step(tap, true, 0.1), 1)
  assert.equal(drift.step(gas, true, 2), 1)
  assert.equal(drift.step({ ...gas, steer: 0 }, true, 0.1), 0)
  drift.step(tap, true, 0.1)
  assert.equal(drift.step({ ...gas, throttle: 0 }, true, 0.1), 0)
})

test('rakt fram eller en riktig inbromsning ger ingen sladd', () => {
  const drift = createTapDrift()
  assert.equal(drift.step({ ...tap, steer: 0 }, true, 0.1), 0)
  drift.step(gas, true, 0.1)
  for (let i = 0; i < 10; i++) drift.step({ throttle: 0, brake: 1, steer: 1 }, true, 0.1)
  assert.equal(drift.step(gas, true, 0.1), 0)
})

test('nudda bromsen utan gas och gasa sedan: sladden kommer', () => {
  const drift = createTapDrift()
  drift.step({ throttle: 0, brake: 1, steer: -1 }, true, 0.1)
  assert.equal(drift.step({ throttle: 0, brake: 0, steer: -1 }, true, 0.2), 0)
  assert.equal(drift.step({ throttle: 1, brake: 0, steer: -1 }, true, 0.1), -1)
})

/** En sekunds sväng från given fart, med eller utan nudd. */
function corner(speed: number, withTap: boolean) {
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
  world.createCollider(RAPIER.ColliderDesc.cuboid(400, 0.5, 400).setTranslation(0, -0.5, 0))
  const car = createCar(world, { x: 0, y: 1, z: 0 })
  const step = (brake: number, steer: number): void => {
    car.update({ throttle: 1, brake, steer, handbrake: false }, PHYSICS_STEP)
    world.step()
  }
  for (let i = 0; i < 30; i++) step(0, 0)
  car.body.setLinvel({ x: 0, y: 0, z: speed }, true)
  let most = 0
  for (let i = 0; i < 60; i++) {
    step(withTap && i < 6 ? 1 : 0, 1)
    most = Math.max(most, car.slideAngle())
  }
  const v = car.body.linvel()
  return { turned: (Math.atan2(v.x, v.z) * 180) / Math.PI, speed: Math.hypot(v.x, v.z), angle: (most * 180) / Math.PI }
}

test('sladden står ungefär tio grader och svänger snävare utan att tappa fart', () => {
  for (const speed of [25, 45, 70]) {
    const plain = corner(speed, false)
    const tapped = corner(speed, true)
    console.log(`fart ${speed}: ${plain.turned.toFixed(0)}° → ${tapped.turned.toFixed(0)}°, vinkel ${tapped.angle.toFixed(0)}°, ${plain.speed.toFixed(0)} → ${tapped.speed.toFixed(0)} m/s`)
    assert.ok(tapped.turned > plain.turned * 1.1, 'snävare')
    assert.ok(Math.abs(tapped.angle - (TAP_DRIFT.angle * 180) / Math.PI) < 4, 'ungefär tio grader')
    assert.ok(tapped.speed > plain.speed * 0.95, 'farten kvar')
  }
})

test('start och slut går att ställa om', () => {
  const before = { ...TAP_DRIFT }
  Object.assign(TAP_DRIFT, { needSteer: 0, needGas: 0, maxSeconds: 1 })
  const drift = createTapDrift()
  drift.step(tap, true, 0.1)
  assert.equal(drift.step({ throttle: 0, brake: 0, steer: 0 }, true, 0.5), 1, 'håller utan ratt och gas')
  assert.equal(drift.step(gas, true, 0.6), 0, 'slut efter längsta tiden')
  drift.step(tap, true, 0.1)
  assert.equal(drift.step({ ...gas, steer: -1 }, true, 0.1), 0, 'motstyrning avslutar')
  Object.assign(TAP_DRIFT, before)
})

test('under lägsta farten ger nudden ingen sladd', () => {
  const before = TAP_DRIFT.minSpeed
  TAP_DRIFT.minSpeed = 100
  try {
    assert.deepEqual(corner(30, true), corner(30, false))
  } finally {
    TAP_DRIFT.minSpeed = before
  }
})
