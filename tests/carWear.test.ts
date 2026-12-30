import assert from 'node:assert/strict'
import { test } from 'node:test'
import { wearPixels } from '../src/carWear.ts'

test('slitaget är glest: det mesta av lacken är hel och ren', () => {
  let seed = 1
  const data = wearPixels(128, () => (seed = (seed * 48271) % 2147483647) / 2147483647)
  const share = (channel: number): number => data.filter((v, i) => i % 4 === channel && v > 64).length / (128 * 128)
  assert.ok(share(1) > 0.01 && share(1) < 0.4, `smuts ${share(1)}`)
  assert.ok(share(0) > 0.02, 'repor finns')
})
