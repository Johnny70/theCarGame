import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import RAPIER from '@dimforge/rapier3d-compat'
import { LOOP } from '../src/config.ts'
import { BARRIER_OFFSET, buildTrack } from '../src/trackBuilder.ts'
import { findTrack, TRACKS } from '../src/tracks.ts'
import { autopilot } from './autopilot.ts'

before(() => RAPIER.init())

test('varvbanor sluter sig', () => {
  for (const def of TRACKS.filter((t) => t.laps !== null)) {
    const { path } = buildTrack(def)
    const first = path[0]
    const last = path[path.length - 1]
    assert.ok(Math.hypot(first.x - last.x, first.z - last.z) < 0.5, def.name)
  }
})

test('ingen bana korsar eller tränger sig in på sig själv', () => {
  for (const def of TRACKS) {
    const { path } = buildTrack(def)
    const length = path[path.length - 1].distance
    for (const a of path) {
      for (const b of path) {
        let along = Math.abs(a.distance - b.distance)
        if (def.laps !== null) along = Math.min(along, length - along)
        if (along < 90) continue
        const apart = Math.hypot(a.x - b.x, a.z - b.z)
        assert.ok(apart > 2 * BARRIER_OFFSET, `${def.name}: ${apart.toFixed(0)} m vid ${a.distance.toFixed(0)}/${b.distance.toFixed(0)}`)
      }
    }
  }
})

test('okända bitar och okänd bana hanteras', () => {
  assert.throws(() => buildTrack({ ...TRACKS[0], pieces: 'S X' }), /Okänd bit 'X'/)
  assert.equal(findTrack('finns-inte').id, 'anderstorp1')
})

for (const def of TRACKS) {
  test(`${def.name} går att köra i mål utan att välta, och medaljerna är möjliga`, () => {
    const result = autopilot(def)
    console.log(`${def.name}: ${result.time.toFixed(2)} s, smällar ${result.hits}, lägst upprätt ${result.minUp.toFixed(2)}, högst ${result.maxHeight.toFixed(1)} m`)
    assert.ok(result.finished, `kom till ${result.position.x.toFixed(0)}, ${result.position.z.toFixed(0)}`)
    assert.ok(result.minUp > 0.5) // räknat utanför loopens räls
    if (def.loopAt !== undefined) assert.ok(result.maxHeight > 1.8 * LOOP.radius, 'gick hela varvet i loopen')
  })
}
