import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { type CarInput, createCar } from '../src/car.ts'
import { GRAVITY, PHYSICS_STEP } from '../src/config.ts'

before(() => RAPIER.init())

function setup() {
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
  world.timestep = PHYSICS_STEP
  world.createCollider(RAPIER.ColliderDesc.cuboid(5000, 1, 5000).setTranslation(0, -1.07, 0))
  const car = createCar(world, { x: 0, y: 0.1, z: 0 })
  car.setDriftStyle('arcade')
  const drive = (seconds: number, input: Partial<CarInput>): void => {
    for (let i = 0; i < seconds / PHYSICS_STEP; i++) {
      car.update({ throttle: 0, brake: 0, steer: 0, handbrake: false, ...input }, PHYSICS_STEP)
      world.step()
    }
  }
  /** Lutningen i sidled, radianer. */
  const roll = (): number => {
    const q = car.body.rotation()
    return Math.abs(Math.asin(2 * (q.x * q.y + q.w * q.z)))
  }
  drive(1, {})
  return { car, drive, roll }
}

test('arkad: full ratt ger en mild sladd utan att bilen lutar, och den rätar upp sig', () => {
  const { car, drive, roll } = setup()
  drive(3, { throttle: 1 })
  const before = car.forwardSpeed()
  assert.ok(before > 40, `fart ${before.toFixed(0)}`)
  drive(1, { throttle: 1, steer: 1 })
  assert.ok(car.slideAngle() > 0.1 && car.slideAngle() < 0.45, `sladd ${car.slideAngle().toFixed(2)}`)
  assert.ok(car.forwardSpeed() > before * 0.85, 'farten hålls')
  assert.ok(roll() < 0.08, `lutning ${roll().toFixed(2)}`)
  drive(1, { throttle: 1 })
  assert.ok(car.slideAngle() < 0.03)
})

test('arkad: handbromsen ger större sladd, aldrig en snurr', () => {
  const plain = setup()
  const held = setup()
  for (const one of [plain, held]) one.drive(2.5, { throttle: 1 })
  plain.drive(0.8, { throttle: 1, steer: 1 })
  held.drive(0.8, { throttle: 1, steer: 1, handbrake: true })
  assert.ok(held.car.slideAngle() > plain.car.slideAngle() + 0.08)
  assert.ok(held.car.slideAngle() < 0.6)
})

test('arkad: bromsen stannar bilen och backar sedan', () => {
  const { car, drive } = setup()
  drive(2, { throttle: 1 })
  drive(3, { brake: 1 })
  assert.ok(car.forwardSpeed() < -5, `fart ${car.forwardSpeed().toFixed(1)}`)
})
