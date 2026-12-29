import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CAR_SCALE, KART, RIDE } from '../src/config.ts'
import { bodyHeight, bodyLift } from '../src/rideHeight.ts'

test('karossen står kvar när hjulen har plats', () => {
  assert.equal(bodyLift([0, -0.02, RIDE.maxWheelRise]), 0)
})

test('hopptryckt fjädring lyfter karossen så att inget hjul går längre upp än tillåtet', () => {
  const rises = [0.054, 0.03, 0.05, -0.01]
  const lift = bodyLift(rises)
  for (const rise of rises) assert.ok(rise - lift <= RIDE.maxWheelRise + 1e-9)
})

test('hoppet skriver inte över fjädringens lyft', () => {
  assert.equal(bodyHeight(0.1, 0), 0.1 * CAR_SCALE)
  assert.equal(bodyHeight(0.1, 1), 0.1 * CAR_SCALE + KART.hopHeight)
})
