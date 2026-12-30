import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createQuality, LEVELS } from '../src/quality.ts'

/** Kör i 40 s; bildfrekvensen beror på steget. Ger stegen som valts, i ordning. */
function run(fps: (level: number) => number): number[] {
  const quality = createQuality()
  const changes: number[] = []
  let level = 0
  for (let time = 0; time < 40; time += 1 / fps(level)) {
    const next = quality(1 / fps(level))
    if (next !== null) changes.push((level = next))
  }
  return changes
}

test('en snabb dator behåller full kvalitet', () => {
  assert.deepEqual(run(() => 60), [])
})

test('en trög dator sänks tills det går fort nog och stannar där', () => {
  assert.deepEqual(run((level) => [30, 40, 58, 60][level]), [1, 2])
})

test('en mycket trög dator stannar på lägsta steget', () => {
  assert.deepEqual(run((level) => [12, 16, 22, 34][level]), [1, 2, 3])
})

test('begränsad bildfrekvens ger tillbaka full kvalitet', () => {
  assert.deepEqual(run(() => 30), [1, 2, 3, 0])
  assert.equal(LEVELS.length, 4)
})

test('ett avbrott, t.ex. ett flikbyte, räknas inte', () => {
  const quality = createQuality()
  for (let i = 0; i < 100; i++) assert.equal(quality(2), null)
})
