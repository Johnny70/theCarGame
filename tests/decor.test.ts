import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { planDecor, straights } from '../src/decorPlan.ts'
import { BARRIER_OFFSET, buildTrack } from '../src/trackBuilder.ts'
import { TRACKS } from '../src/tracks.ts'

test('varje raka har en läktare om banan inte begränsar antalet', () => {
  for (const def of TRACKS.filter((t) => t.stands === undefined)) {
    const layout = buildTrack(def)
    const stands = planDecor(layout).filter((d) => d.model.startsWith('grandStand'))
    for (const straight of straights(layout.path)) {
      const near = straight.some((p) => stands.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < 40))
      assert.ok(near, `${def.name}: rakan vid ${straight[0].distance.toFixed(0)} m`)
    }
  }
})

test('kulisserna står utanför banan, finns som modell och ligger likadant varje gång', () => {
  for (const def of TRACKS) {
    const layout = buildTrack(def)
    const decor = planDecor(layout)
    assert.deepEqual(planDecor(layout), decor)
    for (const d of decor) {
      assert.ok(existsSync(`public/models/${d.model}.glb`), d.model)
      assert.ok(layout.path.every((p) => Math.hypot(p.x - d.x, p.z - d.z) > BARRIER_OFFSET + d.radius))
    }
  }
})

test('Anderstorp har bara läktare vid start och mål och en raka till', () => {
  const layout = buildTrack(TRACKS.find((t) => t.id === 'anderstorp1')!)
  const stands = planDecor(layout).filter((d) => d.model.startsWith('grandStand'))
  assert.ok(stands.length > 0 && stands.length <= 8, `${stands.length} sektioner`)
  const { x, z } = layout.startLine
  assert.ok(stands.some((s) => Math.hypot(s.x - x, s.z - z) < 80), 'ingen vid start')
})
