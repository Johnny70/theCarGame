import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { type CarInput, createCar } from '../src/car.ts'
import { CAR, GRAVITY, PHYSICS_STEP } from '../src/config.ts'
import { buildTrack } from '../src/trackBuilder.ts'
import { TRACKS } from '../src/tracks.ts'

before(() => RAPIER.init())

const START = buildTrack(TRACKS[0]).start
const IDLE: CarInput = { throttle: 0, brake: 0, steer: 0, handbrake: false }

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
  drive(10, { throttle: 1 })
  assert.ok(car.forwardSpeed() > CAR.topSpeed * 0.9)
  assert.ok(car.forwardSpeed() <= CAR.topSpeed + 1)
  assert.ok(car.slipSpeed() < 0.5)
})

test('vänsterstyrning svänger åt vänster', () => {
  const { car, drive } = setup()
  drive(1.5, { throttle: 1, steer: 1 })
  assert.ok(car.body.angvel().y > 0.5)
})

test('broms från stillastående backar bilen', () => {
  const { car, drive } = setup()
  drive(2, { brake: 1 })
  assert.ok(car.forwardSpeed() < -1)
})

test('halv gas och halv styrning ger mindre än full', () => {
  const full = setup()
  const half = setup()
  full.drive(3, { throttle: 1 })
  half.drive(3, { throttle: 0.5 })
  assert.ok(half.car.forwardSpeed() < full.car.forwardSpeed() * 0.8)
  full.drive(1, { throttle: 0.5, steer: 1 })
  half.drive(1, { throttle: 0.5, steer: 0.3 })
  assert.ok(half.car.body.angvel().y < full.car.body.angvel().y)
})

test('omstart ställer bilen stilla vid start', () => {
  const { car, drive } = setup()
  drive(3, { throttle: 1 })
  car.reset()
  assert.equal(car.body.translation().z, START.z)
  assert.equal(car.forwardSpeed(), 0)
})


test('hjulens markkontakt ligger kvar i vägytan även i hög fart, för sladdspåren', () => {
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
  world.timestep = PHYSICS_STEP
  world.createCollider(RAPIER.ColliderDesc.cuboid(1500, 1, 1500).setTranslation(0, -1.07, 0))
  const car = createCar(world, { x: 0, y: 0.5, z: 0 }, () => true)
  for (let i = 0; i < 8 / PHYSICS_STEP; i++) {
    car.update({ throttle: 1, brake: 0, steer: 0, handbrake: false }, PHYSICS_STEP)
    world.step()
  }
  assert.ok(car.forwardSpeed() > 50)
  for (const wheel of [2, 3]) assert.ok(Math.abs(car.vehicle.wheelContactPoint(wheel)!.y + 0.07) < 0.005)
})
