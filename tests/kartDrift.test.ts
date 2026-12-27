import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { createCar, type DriftStyle } from '../src/car.ts'
import { GRAVITY, KART, PHYSICS_STEP } from '../src/config.ts'
import { createKartDrift } from '../src/kartDrift.ts'

before(async () => RAPIER.init())

const held = { throttle: 1, steer: 1, handbrake: true }
const released = { ...held, handbrake: false }

test('sladden låses åt ett håll; ratten ändrar bara hur snäv den är', () => {
  const drift = createKartDrift()
  drift.step(held, true, 0.1)
  assert.equal(drift.direction(), 1)
  const tight = drift.turnRate()
  drift.step({ ...held, steer: -1 }, true, 0.1)
  assert.equal(drift.direction(), 1)
  assert.ok(drift.turnRate() > 0 && drift.turnRate() < tight)
})

test('turbon växer i steg och kommer först när knappen släpps', () => {
  const drift = createKartDrift()
  for (let i = 0; i < 40; i++) drift.step(held, true, 0.1)
  assert.equal(drift.level(), KART.levels.length)
  assert.equal(drift.boost(), 0)
  drift.step(released, true, 0.1)
  assert.equal(drift.boost(), KART.acceleration)
  assert.equal(drift.direction(), 0)
})

test('kort sladd, släppt gas eller sarg ger ingen turbo', () => {
  for (const [input, possible, seconds] of [[released, true, 0.2], [{ ...held, throttle: 0 }, true, 2], [held, false, 2]] as const) {
    const drift = createKartDrift()
    for (let t = 0; t < seconds; t += 0.1) drift.step(held, true, 0.1)
    drift.step(input, possible, 0.1)
    drift.step(released, true, 0.1)
    assert.equal(drift.boost(), 0)
  }
})

test('rakt fram blir det ett hopp men ingen sladd', () => {
  const drift = createKartDrift()
  drift.step({ ...held, steer: 0 }, true, 0.05)
  assert.ok(drift.hop() > 0)
  assert.equal(drift.direction(), 0)
})

test('i fysiken svänger kartsladden snävare och behåller farten', () => {
  const corner = (style: DriftStyle, handbrake: boolean): { turned: number; speed: number } => {
    const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
    world.createCollider(RAPIER.ColliderDesc.cuboid(400, 0.5, 400).setTranslation(0, -0.5, 0))
    const car = createCar(world, { x: 0, y: 1, z: 0 })
    car.setDriftStyle(style)
    const step = (input: { steer: number; handbrake: boolean }): void => {
      car.update({ throttle: 1, brake: 0, ...input }, PHYSICS_STEP)
      world.step()
    }
    for (let i = 0; i < 30; i++) step({ steer: 0, handbrake: false })
    car.body.setLinvel({ x: 0, y: 0, z: 45 }, true)
    for (let i = 0; i < 30; i++) step({ steer: 1, handbrake })
    const v = car.body.linvel()
    return { turned: Math.atan2(v.x, v.z), speed: Math.hypot(v.x, v.z) }
  }
  const plain = corner('kart', false)
  const drifted = corner('kart', true)
  assert.ok(drifted.turned > plain.turned, `${drifted.turned} mot ${plain.turned}`)
  assert.ok(drifted.speed > 45 * 0.95, `${drifted.speed} mot ingångsfarten 45`)
})
