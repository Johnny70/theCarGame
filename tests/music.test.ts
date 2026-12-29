import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { MUSIC } from '../src/config.ts'
import { shuffled } from '../src/music.ts'

test('varje låt i listan finns i public/music', () => {
  assert.ok(MUSIC.tracks.length > 0)
  for (const file of MUSIC.tracks) assert.ok(existsSync(`public/music/${file}`), file)
})

test('alla låtar spelas en gång per varv, och aldrig samma två gånger i rad', () => {
  for (let i = 0; i < 200; i++) {
    const last = i % 3
    const order = shuffled(3, last)
    assert.deepEqual([...order].sort(), [0, 1, 2])
    assert.notEqual(order[0], last)
  }
  assert.deepEqual(shuffled(1, 0), [0])
})
