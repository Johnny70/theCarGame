import assert from 'node:assert/strict'
import { test } from 'node:test'
import { type PadSnapshot, readPad } from '../src/gamepad.ts'

function pad(values: Record<number, number> = {}, axes = [0, 0]): PadSnapshot {
  const buttons = Array.from({ length: 17 }, (_, i) => ({ value: values[i] ?? 0, pressed: (values[i] ?? 0) > 0.5 }))
  return { axes, buttons }
}

test('vilande kontroll med lite glapp ger ingenting', () => {
  const state = readPad(pad({ 6: 0.03, 7: 0.03 }, [0.08, -0.08]))
  assert.deepEqual([state.throttle, state.brake, state.steer], [0, 0, 0])
})

test('spaken styr steglöst, vänster är positivt', () => {
  const half = readPad(pad({}, [-0.6, 0])).steer
  assert.ok(half > 0.2 && half < 0.6, `halvt utslag gav ${half}`)
  assert.equal(readPad(pad({}, [-1, 0])).steer, 1)
  assert.equal(readPad(pad({}, [1, 0])).steer, -1)
})

test('avtryckarna gasar och bromsar steglöst', () => {
  const state = readPad(pad({ 7: 0.5, 6: 1 }))
  assert.ok(state.throttle > 0.4 && state.throttle < 0.55)
  assert.equal(state.brake, 1)
})

test('styrkorset styr fullt ut och flyttar i menyn', () => {
  const state = readPad(pad({ 15: 1 }))
  assert.equal(state.steer, -1)
  assert.ok(state.right && !state.left)
})

test('spaken fladdrar inte vid tröskeln, och bara en axel räknas', () => {
  const pushed = readPad(pad({}, [0, 0.7]))
  assert.ok(pushed.down)
  assert.ok(readPad(pad({}, [0, 0.5]), pushed).down, 'fortfarande hållen')
  assert.ok(!readPad(pad({}, [0, 0.5])).down, 'inte ett nytt tryck')
  assert.ok(!readPad(pad({}, [0, 0.2]), pushed).down)
  const diagonal = readPad(pad({}, [0.7, 0.9]))
  assert.ok(diagonal.down && !diagonal.right)
})

test('en sned spak som darrar ger ett enda steg i menyn', () => {
  let before = readPad(pad({}, [0.6, 0.72]))
  assert.ok(before.down)
  for (const axes of [[0.74, 0.72], [0.7, 0.73], [0.78, 0.7], [0.69, 0.72]]) {
    before = readPad(pad({}, axes), before)
    assert.ok(before.down && !before.right, `spaken vid ${axes}`)
  }
  const released = readPad(pad({}, [0, 0]), before)
  assert.ok(readPad(pad({}, [0.9, 0]), released).right, 'efter släpp går det att byta riktning')
})
