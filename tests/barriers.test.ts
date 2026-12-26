import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { createBarriers, impactLoss } from '../src/barriers.ts'
import { createCar } from '../src/car.ts'
import { BARRIER, CAR, GRAVITY, PHYSICS_STEP } from '../src/config.ts'
import { BARRIER_OFFSET, buildTrack, ROAD_WIDTH } from '../src/trackBuilder.ts'
import { TRACKS } from '../src/tracks.ts'

before(() => RAPIER.init())

const OVAL = buildTrack(TRACKS[0])
const WALL_DISTANCE = 8 // meter från testbilens start till innersargens mitt

/** Ställer bilen på startrakan, vriden `angle` radianer mot innersargen, och kör med full gas. */
function driveIntoWall(angle: number, speed: number, seconds: number) {
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
  world.timestep = PHYSICS_STEP
  world.createCollider(RAPIER.ColliderDesc.cuboid(500, 1, 500).setTranslation(0, -1.07, 0))
  const barriers = createBarriers(world, OVAL.walls)
  const car = createCar(world, OVAL.start, (collider) => !barriers.isBarrier(collider))
  car.body.setTranslation({ x: BARRIER_OFFSET - WALL_DISTANCE, y: 0.5, z: 0 }, true)
  car.body.setRotation({ x: 0, y: Math.sin(angle / 2), z: 0, w: Math.cos(angle / 2) }, true)
  car.body.setLinvel({ x: Math.sin(angle) * speed, y: 0, z: Math.cos(angle) * speed }, true)

  let impact = 0
  let farthest = 0
  for (let i = 0; i < seconds / PHYSICS_STEP; i++) {
    car.update({ throttle: true, brake: false, left: false, right: false, handbrake: false }, PHYSICS_STEP)
    const velocity = car.body.linvel()
    world.step()
    impact = Math.max(impact, barriers.apply(car.body, velocity, PHYSICS_STEP).impact)
    farthest = Math.max(farthest, Math.abs(car.body.translation().x))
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

test('sargerna ligger utanför asfalten på alla banor', () => {
  for (const def of TRACKS) {
    const { path, walls } = buildTrack(def)
    // Sträckornas ändar är stängda tvärs över vägen; de räknas inte här.
    const ends = def.laps === null ? [path[0], path[path.length - 1]] : []
    for (const wall of walls.filter((w) => ends.every((e) => Math.hypot(e.x - w.x, e.z - w.z) > 1))) {
      const nearest = Math.min(...path.map((p) => Math.hypot(p.x - wall.x, p.z - wall.z)))
      assert.ok(nearest > ROAD_WIDTH / 2, `${def.name}: sarg ${nearest.toFixed(1)} m från mitten vid ${wall.x}, ${wall.z}`)
    }
  }
})

test('bara väggen efter mål räknas som slutvägg', () => {
  for (const def of TRACKS) {
    const { path, walls } = buildTrack(def)
    const ends = walls.filter((w) => w.end)
    assert.equal(ends.length, def.laps === null ? 1 : 0, def.name)
    const last = path[path.length - 1]
    for (const wall of ends) assert.ok(Math.hypot(wall.x - last.x, wall.z - last.z) < 1)
  }
})
