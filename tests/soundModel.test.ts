import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { ENGINE, ENGINE_FX, ENGINE_SOUNDS, ROAR, SOUND } from '../src/config.ts'
import { loopWeights, popCount, realRpm, skidAmount, firingHz, popPlan, popSamples } from '../src/soundModel.ts'

test('däcken skriker bara vid sladd', () => {
  assert.equal(skidAmount(0), 0)
  assert.equal(skidAmount(SOUND.skidStart), 0)
  assert.equal(skidAmount(SOUND.skidFull * 2), 1)
  assert.equal(skidAmount(-SOUND.skidFull), 1)
})

test('spelets varvtal går från tomgång till rödlinje', () => {
  assert.equal(realRpm(ENGINE.idleRpm, 900, 9000), 900)
  assert.equal(realRpm(0, 900, 9000), 900)
  assert.equal(realRpm(1, 900, 9000), 9000)
})

test('slingorna tonas över med jämn effekt', () => {
  const points = [900, 1500, 2500]
  assert.deepEqual(loopWeights(points, 900), [1, 0, 0])
  assert.equal(loopWeights(points, 9000)[2], 1)
  for (const rpm of [1000, 1500, 2000]) {
    const power = loopWeights(points, rpm).reduce((sum, w) => sum + w * w, 0)
    assert.ok(Math.abs(power - 1) < 1e-9)
  }
})

test('varje motor har alla sina ljudfiler', () => {
  for (const { id, points } of ENGINE_SOUNDS) {
    const files = ['idle', ...points.flatMap((rpm) => [`on-${rpm}`, `off-${rpm}`])]
    for (const file of files) assert.ok(existsSync(`public/audio/engine/${id}/${file}.wav`), `${id}/${file}`)
  }
  ROAR.loops.forEach((rpm, i) => {
    const file = `public/audio/engine/flat12/${i === 0 ? 'idle' : `on-${rpm}`}.wav`
    assert.ok(existsSync(file), file)
  })
})

test('det smäller när gasen släpps och vid växling på höga varv', () => {
  const gas = { throttle: true, gear: 3 }
  const lift = { throttle: false, gear: 3 }
  assert.ok(popCount(gas, lift, 1) > popCount(gas, lift, 0.7))
  assert.equal(popCount(lift, { throttle: false, gear: 2 }, 0.8), ENGINE_FX.popsOnDownshift)
  assert.equal(popCount(gas, { throttle: true, gear: 4 }, 0.8), ENGINE_FX.popsOnUpshift)
  assert.equal(popCount(gas, lift, 0.3), 0, 'inte på låga varv')
  assert.equal(popCount(gas, gas, 1), 0)
})

test('smällarna går i takt och ton med motorn', () => {
  assert.ok(firingHz(1) > firingHz(0.55))
  const gaps = (hz: number): number => popPlan(4, hz, () => 0.5)[3].time
  assert.ok(gaps(400) > gaps(900), 'lägre varv ger glesare smällar')
  const plan = popPlan(6, 800, () => 0.5)
  for (let i = 1; i < plan.length; i++) {
    assert.ok(plan[i].hz < plan[i - 1].hz, 'tonen faller med varvet')
    const firings = (plan[i].time - plan[i - 1].time) * plan[i].hz
    assert.ok(Math.abs(firings - Math.round(firings)) < 1e-6, 'mellanrummet är hela tändningar')
  }
})

test('en smäll har en vass front och klingar ut', () => {
  let seed = 1
  const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647
  const samples = popSamples(48000, random)
  const peak = (from: number, to: number): number =>
    Math.max(...samples.subarray(from * 48, to * 48).map(Math.abs))
  assert.equal(peak(0, 220), 1)
  assert.ok(peak(0, 10) > 0.6, 'fronten är stark')
  assert.ok(peak(40, 80) > 0.05, 'röret ringer kvar')
  assert.ok(peak(200, 220) < 0.05, 'slutet är tyst')
})
