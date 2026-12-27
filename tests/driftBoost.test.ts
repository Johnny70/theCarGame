import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DRIFT_BOOST, PHYSICS_STEP } from '../src/config.ts'
import { createDriftBoost } from '../src/driftBoost.ts'

function slide(seconds: number) {
  const boost = createDriftBoost()
  for (let i = 0; i < seconds / PHYSICS_STEP; i++) assert.equal(boost.step(true, true, PHYSICS_STEP).acceleration, 0)
  return boost
}

test('längre sladd ger längre skjuts', () => {
  const short = slide(DRIFT_BOOST.fullSeconds / 2)
  const long = slide(DRIFT_BOOST.fullSeconds * 2)
  const shortRelease = short.step(false, false, PHYSICS_STEP).released
  const longRelease = long.step(false, false, PHYSICS_STEP).released
  assert.ok(shortRelease > 0.4 && shortRelease < 0.6)
  assert.equal(longRelease, 1)
})

test('ett kort knyck ger ingenting', () => {
  const boost = slide(DRIFT_BOOST.minSeconds / 2)
  assert.deepEqual(boost.step(false, false, PHYSICS_STEP), { released: 0, acceleration: 0 })
})

test('skjutsen tar slut, och en smäll tar bort laddningen', () => {
  const boost = slide(DRIFT_BOOST.fullSeconds)
  boost.step(false, false, PHYSICS_STEP)
  for (let i = 0; i < DRIFT_BOOST.seconds / PHYSICS_STEP; i++) boost.step(false, false, PHYSICS_STEP)
  assert.ok(!boost.boosting())
  const crashed = slide(DRIFT_BOOST.fullSeconds)
  crashed.reset()
  assert.equal(crashed.step(false, false, PHYSICS_STEP).released, 0)
})
