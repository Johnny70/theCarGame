import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RACE } from '../src/config.ts'
import { dropPose } from '../src/rideHeight.ts'

test('bilen hänger i luften före nedräkningen och står på marken en sekund före start', () => {
  for (const total of [RACE.countdownSeconds, RACE.introCountdownSeconds]) {
    assert.deepEqual(dropPose(total, total), { height: RACE.dropHeight, roll: 0 })
    assert.ok(dropPose(RACE.dropDoneBefore + 0.2, total).height > 0, 'inte nere för tidigt')
    for (const left of [RACE.dropDoneBefore, 0.5, 0]) assert.deepEqual(dropPose(left, total), { height: 0, roll: 0 })
  }
})

test('rollen är ett helt varv, utspritt över nedstigningen', () => {
  const total = 5
  const halfway = dropPose(total - (total - RACE.dropDoneBefore) / 2, total)
  assert.ok(Math.abs(halfway.roll - Math.PI) < 1e-9)
})
