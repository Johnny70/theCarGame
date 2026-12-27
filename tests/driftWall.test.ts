import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { createBarriers } from '../src/barriers.ts'
import { createCar } from '../src/car.ts'
import { DRIFT, GRAVITY, PHYSICS_STEP } from '../src/config.ts'
import { buildTrack } from '../src/trackBuilder.ts'
import { TRACKS } from '../src/tracks.ts'

before(() => RAPIER.init())

test('en drift som går in i sargen fastnar inte där', () => {
  const layout = buildTrack(TRACKS[0])
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
  world.timestep = PHYSICS_STEP
  world.createCollider(RAPIER.ColliderDesc.cuboid(1500, 1, 1500).setTranslation(0, -1.07, 0))
  const barriers = createBarriers(world, layout.walls)
  const car = createCar(world, layout.start, (collider) => !barriers.isBarrier(collider))
  let touched = false
  for (let i = 0; i < 3 / PHYSICS_STEP; i++) {
    const turning = i >= 90
    car.update({ throttle: 1, brake: 0, steer: turning ? 0.3 : 0, handbrake: turning }, PHYSICS_STEP)
    const velocity = car.body.linvel()
    world.step()
    if (barriers.apply(car.body, velocity, PHYSICS_STEP).touching) {
      touched = true
      car.blockDrift(DRIFT.wallPause)
    }
  }
  assert.ok(touched, 'testet ska gå in i sargen')
  assert.ok(car.forwardSpeed() > 15, `bara ${car.forwardSpeed().toFixed(0)} m/s kvar`)
})
