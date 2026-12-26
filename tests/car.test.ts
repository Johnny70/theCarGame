import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { type CarInput, createCar } from '../src/car.ts'
import { CAR, GRAVITY, PHYSICS_STEP } from '../src/config.ts'
import { buildTrack } from '../src/trackBuilder.ts'
import { TRACKS } from '../src/tracks.ts'

before(() => RAPIER.init())

const START = buildTrack(TRACKS[0]).start
const IDLE: CarInput = { throttle: false, brake: false, left: false, right: false, handbrake: false }

function setup() {
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
  world.timestep = PHYSICS_STEP
  world.createCollider(RAPIER.ColliderDesc.cuboid(2000, 1, 2000).setTranslation(0, -1.07, 0))
  const car = createCar(world, START)
  const drive = (seconds: number, input: Partial<CarInput> = {}): void => {
    for (let i = 0; i < seconds / PHYSICS_STEP; i++) {
      car.update({ ...IDLE, ...input }, PHYSICS_STEP)
      world.step()
    }
  }
  drive(1)
  return { car, drive }
}

test('står stilla utan gas', () => {
  const { car } = setup()
  assert.ok(Math.abs(car.forwardSpeed()) < 0.1)
})

test('gas ger fart framåt upp till toppfarten', () => {
  const { car, drive } = setup()
  drive(10, { throttle: true })
  assert.ok(car.forwardSpeed() > CAR.topSpeed * 0.9)
  assert.ok(car.forwardSpeed() <= CAR.topSpeed + 1)
  assert.ok(car.slipSpeed() < 0.5)
})

test('vänsterstyrning svänger åt vänster', () => {
  const { car, drive } = setup()
  drive(1.5, { throttle: true, left: true })
  assert.ok(car.body.angvel().y > 0.5)
})

test('broms från stillastående backar bilen', () => {
  const { car, drive } = setup()
  drive(2, { brake: true })
  assert.ok(car.forwardSpeed() < -1)
})

test('omstart ställer bilen stilla vid start', () => {
  const { car, drive } = setup()
  drive(3, { throttle: true })
  car.reset()
  assert.equal(car.body.translation().z, START.z)
  assert.equal(car.forwardSpeed(), 0)
})

