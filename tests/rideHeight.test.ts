import assert from 'node:assert/strict'
import { test } from 'node:test'
import { RIDE } from '../src/config.ts'
import { bodyLift } from '../src/rideHeight.ts'

test('karossen står kvar när hjulen har plats', () => {
  assert.equal(bodyLift([0, -0.02, RIDE.maxWheelRise]), 0)
})

test('hopptryckt fjädring lyfter karossen så att inget hjul går längre upp än tillåtet', () => {
  const rises = [0.054, 0.03, 0.05, -0.01]
  const lift = bodyLift(rises)
  for (const rise of rises) assert.ok(rise - lift <= RIDE.maxWheelRise + 1e-9)
})
