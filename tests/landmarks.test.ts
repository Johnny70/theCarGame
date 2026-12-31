import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CLEAR_HEIGHT, distanceTo, planLandmarks } from '../src/landmarks.ts'
import { BARRIER_OFFSET, buildTrack } from '../src/trackBuilder.ts'
import { TRACKS } from '../src/tracks.ts'

for (const def of TRACKS.filter((t) => t.landscape)) {
  test(`${def.name}: landmärken finns och inget av dem står på banan`, () => {
    const layout = buildTrack(def)
    const parts = planLandmarks(layout)
    assert.ok(parts.length > 20, `${parts.length} delar`)
    for (const part of parts) {
      if (part.y >= CLEAR_HEIGHT) continue
      const nearest = Math.min(...layout.path.map((p) => distanceTo(part, p.x, p.z)))
      assert.ok(nearest > BARRIER_OFFSET, `del vid ${part.x.toFixed(0)}, ${part.z.toFixed(0)}: ${nearest.toFixed(1)} m`)
    }
  })
}

test('Monzas doserade kurva får plats', () => {
  const parts = planLandmarks(buildTrack(TRACKS.find((t) => t.landscape === 'monza')!))
  assert.equal(parts.filter((p) => p.tilt > 0).length, 24)
})

test('Visbys ringmur står nästan hel, på insidan av banan', () => {
  const layout = buildTrack(TRACKS.find((t) => t.landscape === 'visby')!)
  const walls = planLandmarks(layout).filter((p) => p.h === 8 && p.finish === 'limestone')
  const built = walls.reduce((sum, p) => sum + p.w, 0)
  assert.ok(built > 3000, `${built.toFixed(0)} m mur`)
})

test('bara ett av Visbys torn har tegeltak', () => {
  const parts = planLandmarks(buildTrack(TRACKS.find((t) => t.landscape === 'visby')!))
  assert.equal(parts.filter((p) => p.finish === 'roof' && p.shape === 'gable').length, 1)
})

test('inget av Visbys murverk svävar', () => {
  const parts = planLandmarks(buildTrack(TRACKS.find((t) => t.landscape === 'visby')!))
  const stone = parts.filter((p) => p.finish === 'limestone')
  const bases = stone.filter((p) => p.y === 0)
  for (const p of stone) {
    assert.ok(bases.some((b) => distanceTo(b, p.x, p.z) < 0.5), `svävar vid ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`)
  }
})

test('påhittade banor får inga landmärken', () => {
  assert.equal(planLandmarks(buildTrack(TRACKS[0])).length, 0)
})
