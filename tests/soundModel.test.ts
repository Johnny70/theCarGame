import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { ENGINE, ENGINE_SOUND, ENGINE_SOUNDS, SOUND } from '../src/config.ts'
import { loopWeights, realRpm, skidAmount } from '../src/soundModel.ts'

test('däcken skriker bara vid sladd', () => {
  assert.equal(skidAmount(0), 0)
  assert.equal(skidAmount(SOUND.skidStart), 0)
  assert.equal(skidAmount(SOUND.skidFull * 2), 1)
  assert.equal(skidAmount(-SOUND.skidFull), 1)
})

test('spelets varvtal går från tomgång till rödlinje', () => {
  assert.equal(realRpm(ENGINE.idleRpm, 900), 900)
  assert.equal(realRpm(0, 900), 900)
  assert.equal(realRpm(1, 900), ENGINE_SOUND.redlineRpm)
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
  for (const { folder } of ENGINE_SOUNDS) {
    const files = ['idle', ...ENGINE_SOUND.points.flatMap((rpm) => [`on-${rpm}`, `off-${rpm}`])]
    for (const file of files) assert.ok(existsSync(`public/audio/engine/${folder}/${file}.wav`), `${folder}/${file}`)
  }
})
