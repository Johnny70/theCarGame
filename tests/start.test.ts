import assert from 'node:assert/strict'
import { test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { createCar } from '../src/car.ts'
import { GRAVITY, PHYSICS_STEP, RACE } from '../src/config.ts'
import { buildTrack } from '../src/trackBuilder.ts'
import { TRACKS } from '../src/tracks.ts'

test('bilen står på marken från första steget, utan att falla eller studsa', async () => {
  await RAPIER.init()
  const { start } = buildTrack(TRACKS[0])
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
  world.timestep = PHYSICS_STEP
  world.createCollider(RAPIER.ColliderDesc.cuboid(500, 1, 500).setTranslation(0, -1.07, 0)) // samma mark som i scenery.ts
  const car = createCar(world, start)
  car.reset() // som varje start i spelet
  for (let i = 0; i < 2 / PHYSICS_STEP; i++) {
    car.update({ throttle: 0, brake: 0, steer: 0, handbrake: true }, PHYSICS_STEP)
    world.step()
    const moved = Math.abs(car.body.translation().y - RACE.startHeight)
    assert.ok(moved < 0.02, `steg ${i}: ${moved.toFixed(3)} m`)
  }
})
