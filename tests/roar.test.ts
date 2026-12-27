import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createFilter, createRoar } from '../src/roarCore.ts'

const RATE = 44100
const sine = (hz: number): Float32Array => Float32Array.from({ length: RATE }, (_, i) => 0.5 * Math.sin((2 * Math.PI * hz * i) / RATE))
const rms = (x: Float32Array): number => Math.sqrt(x.reduce((sum, v) => sum + v * v, 0) / x.length)

function render(rev: number, load: number): Float32Array {
  const roar = createRoar(RATE, [{ rpm: 3500, data: sine(350) }, { rpm: 8000, data: sine(800) }, { rpm: 12000, data: sine(1200) }])
  const out = new Float32Array(RATE / 2)
  roar.render(out, { rev, load, pitch: 1 })
  return out.subarray(RATE / 4)
}

test('högpassfiltret tar bort botten men släpper igenom diskanten', () => {
  for (const [hz, passes] of [[50, false], [3000, true]] as const) {
    const filter = createFilter(RATE, 'highpass', 350)
    const out = sine(hz).map(filter)
    assert.equal(rms(out.subarray(RATE / 2)) > 0.2, passes, `${hz} Hz`)
  }
})

test('ljudet hörs och håller sig inom gränserna på alla varv', () => {
  for (const [rev, load] of [[0, 0], [0.5, 1], [1, 1], [1, 0]]) {
    const out = render(rev, load)
    assert.ok(rms(out) > 0.05, `varv ${rev}`)
    assert.ok(out.every((v) => Math.abs(v) <= 1))
  }
})
