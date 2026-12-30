import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RACE } from '../src/config.ts'
import { descentHeight } from '../src/rideHeight.ts'

test('bilen hänger i luften före nedräkningen och står på marken en sekund före start', () => {
  for (const total of [RACE.countdownSeconds, RACE.introCountdownSeconds]) {
    assert.equal(descentHeight(total, total), RACE.dropHeight)
    assert.ok(descentHeight(RACE.dropDoneBefore + 0.2, total) > 0, 'inte nere för tidigt')
    for (const left of [RACE.dropDoneBefore, 0.5, 0]) assert.equal(descentHeight(left, total), 0)
  }
})
