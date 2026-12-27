import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createProjection } from '../src/minimapProjection.ts'
import { buildTrack } from '../src/trackBuilder.ts'
import { TRACKS } from '../src/tracks.ts'

test('alla banor ryms på kartan', () => {
  for (const def of TRACKS) {
    const { path } = buildTrack(def)
    const project = createProjection(path, 180, 18)
    for (const p of path) {
      const { x, y } = project(p.x, p.z)
      assert.ok(x >= 17.9 && x <= 162.1 && y >= 17.9 && y <= 162.1, `${def.name}: ${x}, ${y}`)
    }
  }
})

test('kartan är inte spegelvänd: +Z är uppåt och +X åt vänster', () => {
  const project = createProjection([{ x: -10, z: -10 }, { x: 10, z: 10 }], 100, 0)
  assert.deepEqual(project(10, 10), { x: 0, y: 0 })
  assert.deepEqual(project(-10, -10), { x: 100, y: 100 })
})
