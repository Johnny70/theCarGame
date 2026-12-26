import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SOUND } from '../src/config.ts'
import { skidAmount } from '../src/soundModel.ts'

test('däcken skriker bara vid sladd', () => {
  assert.equal(skidAmount(0), 0)
  assert.equal(skidAmount(SOUND.skidStart), 0)
  assert.equal(skidAmount(SOUND.skidFull * 2), 1)
  assert.equal(skidAmount(-SOUND.skidFull), 1)
})
