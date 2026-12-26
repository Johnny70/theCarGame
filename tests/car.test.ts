import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { type CarInput, createCar } from '../src/car.ts'
import { CAR, GRAVITY, PHYSICS_STEP } from '../src/config.ts'
import { createRace } from '../src/race.ts'
import { BACK_STRAIGHT_X, CHECKPOINTS, START_GATE, START_POSITION, STRAIGHT_END, STRAIGHT_START, TURN_RADIUS } from '../src/track.ts'

before(() => RAPIER.init())

const IDLE: CarInput = { throttle: false, brake: false, left: false, right: false, handbrake: false }

function setup() {
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
  world.timestep = PHYSICS_STEP
  world.createCollider(RAPIER.ColliderDesc.cuboid(2000, 1, 2000).setTranslation(0, -1.07, 0))
  const car = createCar(world)
  const drive = (seconds: number, input: Partial<CarInput> = {}): void => {
    for (let i = 0; i < seconds / PHYSICS_STEP; i++) {
      car.update({ ...IDLE, ...input }, PHYSICS_STEP)
      world.step()
    }
  }
  drive(1)
  return { car: { ...car, world }, drive }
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
  assert.equal(car.body.translation().z, START_POSITION.z)
  assert.equal(car.forwardSpeed(), 0)
})

test('det går att köra ett helt lopp på ovalen', () => {
  const { car } = setup()
  car.reset()
  const world = car.world
  const race = createRace(START_GATE, CHECKPOINTS)
  // Banans mittlinje som punkter.
  const path: [number, number][] = []
  const turn = (z: number, from: number) => {
    for (let i = 0; i <= 24; i++) {
      const a = from + (i / 24) * Math.PI
      path.push([TURN_RADIUS - Math.cos(a) * TURN_RADIUS, z + Math.sin(a) * TURN_RADIUS])
    }
  }
  for (let z = START_POSITION.z + 8; z < STRAIGHT_END; z += 8) path.push([0, z])
  turn(STRAIGHT_END, 0)
  for (let z = STRAIGHT_END; z > STRAIGHT_START; z -= 8) path.push([BACK_STRAIGHT_X, z])
  turn(STRAIGHT_START, Math.PI)
  for (let z = STRAIGHT_START; z < START_POSITION.z + 8; z += 8) path.push([0, z])

  let target = 0
  for (let i = 0; i < 120 / PHYSICS_STEP && race.state().phase !== 'finished'; i++) {
    const p = car.body.translation()
    while (Math.hypot(path[target][0] - p.x, path[target][1] - p.z) < 18) target = (target + 1) % path.length
    const q = car.body.rotation()
    const heading = Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y))
    const wanted = Math.atan2(path[target][0] - p.x, path[target][1] - p.z)
    const error = Math.atan2(Math.sin(wanted - heading), Math.cos(wanted - heading))
    const racing = race.state().phase === 'racing'
    car.update(
      { ...IDLE, throttle: racing, left: error > 0.04, right: error < -0.04 },
      PHYSICS_STEP,
    )
    const from = car.body.translation()
    world.step()
    const to = car.body.translation()
    race.step(from, to, [to.x, to.y, to.z, q.x, q.y, q.z, q.w], PHYSICS_STEP)
  }
  assert.equal(race.state().phase, 'finished')
  console.log(`autopilotens tid: ${race.state().time.toFixed(2)} s`)
})
