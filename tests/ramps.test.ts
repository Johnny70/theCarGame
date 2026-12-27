import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { createCar } from '../src/car.ts'
import { GRAVITY, PHYSICS_STEP } from '../src/config.ts'
import { createRampColliders } from '../src/rampColliders.ts'
import { buildTrack } from '../src/trackBuilder.ts'
import { TRACKS } from '../src/tracks.ts'

before(() => RAPIER.init())

const MAX_LOSS_PER_STEP = 10 // m/s; en landning tar några få, en fastkörning nästan allt

// Regression: bilen tvärstannade vid rampens fot mitt på vägen i hög fart.
test('man kan köra över varje ramp i alla farter utan att fastna', () => {
  for (const def of TRACKS) {
    const layout = buildTrack(def)
    for (const ramp of layout.pieces.filter((p) => p.model === 'roadRamp')) {
      for (const speed of [15, 30, 45, 55, 65, 78]) {
        for (const side of [-6, -1, 0, 1, 6]) {
          const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 })
          world.timestep = PHYSICS_STEP
          world.createCollider(RAPIER.ColliderDesc.cuboid(1500, 1, 1500).setTranslation(0, -1.07, 0))
          createRampColliders(world, layout)
          // Alla ramper på dagens banor körs mot +Z.
          const car = createCar(world, { x: ramp.x + side, y: 0.1, z: ramp.z - 50 })
          car.body.setLinvel({ x: 0, y: 0, z: speed }, true)
          let previous = speed
          let worst = 0
          for (let i = 0; i < 10 / PHYSICS_STEP && car.body.translation().z < ramp.z + 130; i++) {
            const throttle = car.forwardSpeed() < speed
            car.update({ throttle: Number(throttle), brake: 0, steer: 0, handbrake: false }, PHYSICS_STEP)
            world.step()
            const v = car.body.linvel()
            const now = Math.hypot(v.x, v.z)
            worst = Math.max(worst, previous - now)
            previous = now
          }
          assert.ok(worst < MAX_LOSS_PER_STEP, `${def.name}, fart ${speed}, sida ${side}: tappade ${worst.toFixed(0)} m/s`)
          assert.ok(car.body.translation().z > ramp.z + 40, `${def.name}, fart ${speed}: kom inte över`)
        }
      }
    }
  }
})
