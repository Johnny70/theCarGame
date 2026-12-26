import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ENGINE } from '../src/config.ts'
import { createDrivetrain, engineRpm, gearFor, isEngineRunning } from '../src/drivetrain.ts'

test('motorn går på tomgångsvarv när bilen står stilla', () => {
  assert.equal(engineRpm(0), ENGINE.idleRpm)
})

test('varvtalet faller vid uppväxling', () => {
  const shift = ENGINE.topSpeed / ENGINE.gears
  assert.ok(engineRpm(shift - 0.1) > engineRpm(shift + 0.1))
  assert.equal(gearFor(shift + 0.1), 2)
})

test('varvtal och växel håller sig inom gränserna', () => {
  for (const speed of [-ENGINE.topSpeed, -5, ENGINE.topSpeed, ENGINE.topSpeed * 2]) {
    assert.ok(engineRpm(speed) >= 0 && engineRpm(speed) <= 1)
    assert.ok(gearFor(speed) >= 1 && gearFor(speed) <= ENGINE.gears)
  }
})

test('motorn stängs av först efter en stunds stillastående', () => {
  assert.equal(isEngineRunning(0), true)
  assert.equal(isEngineRunning(ENGINE.stopDelay), false)
})

test('start/stopp: av från början, på vid gas, av igen efter väntan', () => {
  const drivetrain = createDrivetrain()
  assert.equal(drivetrain(0, false, 0.1).running, false)
  assert.equal(drivetrain(0, true, 0.1).running, true)
  assert.equal(drivetrain(-5, false, 0.1).gear, 'R')
  assert.equal(drivetrain(0, false, 0.1).running, true)
  assert.deepEqual(drivetrain(0, false, ENGINE.stopDelay), { running: false, rpm: 0, gear: 'N' })
})
