import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { createCar } from '../src/car.ts'
import { GRAVITY, PHYSICS_STEP } from '../src/config.ts'

before(() => RAPIER.init())

/** Fullt rattutslag med handbroms. Ger största vinkeln mot färdriktningen i grader, och vinkeln efteråt. */
function drift(speed: number, hold: number, handbrake = true) {
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
  world.timestep = PHYSICS_STEP
  world.createCollider(RAPIER.ColliderDesc.cuboid(5000, 1, 5000).setTranslation(0, -1.07, 0))
  const car = createCar(world, { x: 0, y: 0.1, z: 0 })
  const step = (throttle: number, steer: number, handbrake: boolean): void => {
    car.update({ throttle, brake: 0, steer, handbrake }, PHYSICS_STEP)
    world.step()
  }
  const angle = (): number => {
    const q = car.body.rotation()
    const v = car.body.linvel()
    const heading = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y))
    const difference = heading - Math.atan2(v.x, v.z)
    return (Math.abs(Math.atan2(Math.sin(difference), Math.cos(difference))) * 180) / Math.PI
  }
  for (let i = 0; i < 60; i++) step(0, 0, false)
  while (car.forwardSpeed() < speed) step(1, 0, false)
  let most = 0
  for (let i = 0; i < hold / PHYSICS_STEP; i++) {
    step(1, 1, handbrake)
    most = Math.max(most, angle())
  }
  const v = car.body.linvel()
  const turned = (Math.abs(Math.atan2(v.x, v.z)) * 180) / Math.PI
  const speedAfter = car.forwardSpeed()
  for (let i = 0; i < 1 / PHYSICS_STEP; i++) step(1, 0, false)
  return { most, after: angle(), turned, speedAfter }
}

test('handbromsen ger en sladd, inte en snurr', () => {
  for (const speed of [30, 60]) {
    for (const hold of [0.5, 1.5]) {
      const { most, after } = drift(speed, hold)
      assert.ok(most > 12 && most < 35, `fart ${speed}, ${hold} s: sladdade ${most.toFixed(0)}°`)
      assert.ok(after < 5, `fart ${speed}, ${hold} s: fortfarande sned ${after.toFixed(0)}°`)
    }
  }
})

test('driften svänger skarpare än vanlig styrning, utan att tappa mycket fart', () => {
  for (const speed of [30, 60]) {
    const sliding = drift(speed, 1)
    const normal = drift(speed, 1, false)
    console.log(`fart ${speed}: drift svängde ${sliding.turned.toFixed(0)}° och har ${sliding.speedAfter.toFixed(0)} m/s, ` +
      `utan ${normal.turned.toFixed(0)}° och ${normal.speedAfter.toFixed(0)} m/s`)
    assert.ok(sliding.turned > normal.turned * 1.15, 'ingen skarpare sväng')
    assert.ok(sliding.speedAfter > speed * 0.85, 'för stor fartförlust')
  }
})
