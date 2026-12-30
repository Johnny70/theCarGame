import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ADS, planAdverts } from '../src/adverts.ts'
import { buildTrack, ROAD_WIDTH } from '../src/trackBuilder.ts'
import { TRACKS } from '../src/tracks.ts'

test('alla banor har skyltar, med alla annonser, och inga skyltar står i vägen', () => {
  for (const def of TRACKS) {
    const layout = buildTrack(def)
    const boards = planAdverts(layout)
    assert.equal(new Set(boards.map((b) => b.ad)).size, ADS.length, def.name)
    for (const board of boards.filter((b) => b.height < 2)) {
      const nearest = Math.min(...layout.path.map((p) => Math.hypot(p.x - board.x, p.z - board.z)))
      assert.ok(nearest > ROAD_WIDTH / 2 - 0.5, `${def.name}: ${nearest.toFixed(1)} m från mitten`)
    }
    assert.ok(boards.some((b) => b.height < 2), `${def.name}: skyltar på sargen`)
  }
})
