import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { barrierSegments, BARRIER_OFFSET } from '../src/barrierLayout.ts'
import { createBarriers, impactLoss } from '../src/barriers.ts'
import { createCar } from '../src/car.ts'
import { BARRIER, CAR, GRAVITY, PHYSICS_STEP } from '../src/config.ts'
import { outwardNormal, ROAD_WIDTH } from '../src/track.ts'

before(() => RAPIER.init())

const WALL_DISTANCE = 8 // meter från testbilens start till innersargens mitt

/** Ställer bilen på startrakan, vriden `angle` radianer mot innersargen, och kör med full gas. */
function driveIntoWall(angle: number, speed: number, seconds: number) {
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
  world.timestep = PHYSICS_STEP
  world.createCollider(RAPIER.ColliderDesc.cuboid(500, 1, 500).setTranslation(0, -1.07, 0))
  const barriers = createBarriers(world)
  const car = createCar(world, (collider) => !barriers.isBarrier(collider))
  car.body.setTranslation({ x: BARRIER_OFFSET - WALL_DISTANCE, y: 0.5, z: 0 }, true)
  car.body.setRotation({ x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2) }, true)
  car.body.setLinvel({ x: Math.sin(angle) * speed, y: 0, z: Math.cos(angle) * speed }, true)

  let impact = 0
  let farthest = 0
  for (let i = 0; i < seconds / PHYSICS_STEP; i++) {
    car.update({ throttle: true, brake: false, left: false, right: false, handbrake: false }, PHYSICS_STEP)
    const velocity = car.body.linvel()
    world.step()
    impact = Math.max(impact, barriers.apply(car.body, velocity, PHYSICS_STEP))
    farthest = Math.max(farthest, Math.abs(outwardNormal(car.body.translation().x, car.body.translation().z).offset))
  }
  const v = car.body.linvel()
  return { impact, farthest, speed: Math.hypot(v.x, v.z), up: 1 - 2 * (car.body.rotation().x ** 2 + car.body.rotation().z ** 2) }
}

test('sargen stoppar bilen även i toppfart', () => {
  for (const angle of [0.2, 0.7, Math.PI / 2, -0.7]) {
    const result = driveIntoWall(angle, CAR.topSpeed, 1)
    assert.ok(result.farthest < BARRIER_OFFSET, `vinkel ${angle} kom ${result.farthest} m ut`)
    assert.ok(result.up > 0.7, `vinkel ${angle} välte bilen`)
  }
})

test('en smäll kostar fart, mer ju rakare träffen är', () => {
  const free = driveIntoWall(0, 30, 1)
  const glancing = driveIntoWall(0.2, 30, 1)
  const hard = driveIntoWall(0.8, 30, 1)
  assert.equal(free.impact, 0)
  assert.ok(glancing.impact > 0)
  assert.ok(glancing.speed < free.speed - 3, `${glancing.speed} mot ${free.speed}`)
  assert.ok(hard.speed < glancing.speed, `${hard.speed} mot ${glancing.speed}`)
})

test('fartförlusten är begränsad', () => {
  assert.equal(impactLoss(-5), 0)
  assert.equal(impactLoss(1000), BARRIER.maxImpactLoss)
})

test('sargerna ligger utanför asfalten på båda sidor', () => {
  const offsets = barrierSegments().map((s) => outwardNormal(s.x, s.z).offset)
  assert.ok(offsets.every((o) => Math.abs(o) > ROAD_WIDTH / 2))
  assert.ok(offsets.some((o) => o > 0) && offsets.some((o) => o < 0))
})
