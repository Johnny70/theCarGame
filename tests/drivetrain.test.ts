import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ENGINE } from '../src/config.ts'
import { createDrivetrain, engineRpm, gearFor, isEngineRunning } from '../src/drivetrain.ts'

test('motorn går på tomgångsvarv när bilen står stilla', () => {
  assert.equal(engineRpm(0), ENGINE.idleRpm)
})

test('varvtalet faller vid uppväxling', () => {
  const shift = ENGINE.gearTops[0]
  assert.ok(engineRpm(shift - 0.1) > engineRpm(shift + 0.1))
  assert.equal(gearFor(shift + 0.1), 2)
})

test('varvtal och växel håller sig inom gränserna', () => {
  for (const speed of [-ENGINE.topSpeed, -5, ENGINE.topSpeed, ENGINE.topSpeed * 2]) {
    assert.ok(engineRpm(speed) >= 0 && engineRpm(speed) <= 1)
    assert.ok(gearFor(speed) >= 1 && gearFor(speed) <= ENGINE.gearTops.length)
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

test('motorn svarar på gasen även vid samma fart', () => {
  const drivetrain = createDrivetrain()
  const speed = (ENGINE.gearTops[1] + ENGINE.gearTops[2]) / 2 // mitt i trean
  const settle = (pedal: boolean) => {
    let rpm = 0
    for (let i = 0; i < 120; i++) rpm = drivetrain(speed, pedal, 1 / 60).rpm
    return rpm
  }
  const on = settle(true)
  const off = settle(false)
  assert.ok(on - off > 0.1)
  const first = drivetrain(speed, true, 0.1).rpm
  assert.ok(first - off > (on - off) / 2, 'varvtalet ska stiga direkt')
})

test('nedväxling ger en gasstöt', () => {
  const drivetrain = createDrivetrain()
  const shift = ENGINE.gearTops[2]
  for (let i = 0; i < 120; i++) drivetrain(shift + 0.1, false, 1 / 60)
  const before = drivetrain(shift + 0.1, false, 1 / 60).rpm
  assert.ok(drivetrain(shift - 0.1, false, 1 / 60).rpm > before + ENGINE.blip / 2)
})
