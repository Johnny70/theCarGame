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

test('motorn svarar direkt på gasen', () => {
  const drivetrain = createDrivetrain()
  const speed = (ENGINE.gearTops[1] + ENGINE.gearTops[2]) / 2
  let off = 0
  for (let i = 0; i < 120; i++) off = drivetrain(speed, false, 1 / 60).rpm
  assert.ok(drivetrain(speed, true, 0.1).rpm > off + ENGINE.flare / 2)
})

test('med gas varvar varje växel lika länge, fast farten redan är uppe', () => {
  const drivetrain = createDrivetrain()
  const shifts: number[] = []
  let gear = '1'
  for (let frame = 1; frame <= 60 * 12; frame++) {
    const state = drivetrain(ENGINE.topSpeed, true, 1 / 60)
    if (state.gear !== gear) shifts.push(frame / 60)
    gear = state.gear
  }
  assert.equal(gear, String(ENGINE.gearTops.length))
  const later = shifts.slice(2).map((time, i) => time - shifts[i + 1])
  for (const seconds of later) assert.ok(Math.abs(seconds - ENGINE.gearSeconds) < 0.1, `${seconds}`)
})

test('lådan springer inte ifrån en bil som knappt rör sig', () => {
  const drivetrain = createDrivetrain()
  let gear = ''
  for (let i = 0; i < 600; i++) gear = drivetrain(3, true, 1 / 60).gear
  assert.equal(gear, '2')
})

test('nedväxling ger en gasstöt', () => {
  const drivetrain = createDrivetrain()
  const limit = ENGINE.gearTops[2]
  for (let i = 0; i < 600; i++) drivetrain(limit + 0.1, true, 1 / 60)
  let before = 0
  for (let i = 0; i < 120; i++) before = drivetrain(limit + 0.1, false, 1 / 60).rpm
  assert.ok(drivetrain(limit - 0.1, false, 1 / 60).rpm > before + ENGINE.blip / 2)
})

test('högsta varven nås bara när hjulen är i luften', () => {
  const drivetrain = createDrivetrain()
  let highest = 0
  let rpm = 0
  for (let i = 0; i < 60 * 30; i++) {
    rpm = drivetrain(ENGINE.topSpeed, true, 1 / 60).rpm
    highest = Math.max(highest, rpm)
  }
  assert.ok(highest <= ENGINE.loadedMax, `${highest}`)
  assert.ok(Math.abs(rpm - ENGINE.cruiseMax) < 0.01, 'planar ut under taket på en lång raksträcka')
  for (let i = 0; i < 60; i++) rpm = drivetrain(ENGINE.topSpeed, true, 1 / 60, false, true).rpm
  assert.ok(rpm > ENGINE.freeMax - 0.01 && rpm <= ENGINE.freeMax, 'högre i hoppet, men inte hela vägen')
  for (let i = 0; i < 60; i++) rpm = drivetrain(ENGINE.topSpeed, true, 1 / 60).rpm
  assert.ok(rpm <= ENGINE.cruiseMax + 0.01, 'tillbaka vid landningen')
})

test('i neutralläge varvar gasen motorn utan att växla', () => {
  const drivetrain = createDrivetrain()
  for (let i = 0; i < 300; i++) drivetrain(30, true, 1 / 60)
  let state = drivetrain(0, true, 1 / 60, true)
  for (let i = 0; i < 600; i++) {
    state = drivetrain(0, true, 1 / 60, true)
    assert.equal(state.gear, 'N')
  }
  assert.ok(state.rpm > ENGINE.idleRpm)
})
