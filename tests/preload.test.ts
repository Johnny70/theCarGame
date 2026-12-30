import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { test } from 'node:test'
import { preload, PRELOAD } from '../src/preload.ts'

test('allt som förladdas finns och har ungefär den angivna storleken', () => {
  for (const [file, size] of PRELOAD) {
    const actual = statSync(new URL(`../public/${file}`, import.meta.url)).size / 1000
    assert.ok(Math.abs(actual - size) < Math.max(actual * 0.25, 2), `${file}: ${size} kB i listan, ${actual} på disk`)
  }
})

test('förloppet växer till 1, även när en fil saknas', async (t) => {
  t.mock.method(console, 'warn', () => {})
  t.mock.method(globalThis, 'fetch', async (url: string) => new Response('x', { status: url.endsWith('saknas') ? 404 : 200 }))
  const seen: number[] = []
  await preload([['a', 3], ['saknas', 1]], '/', (part) => seen.push(part))
  assert.equal(seen.length, 2)
  assert.ok(seen[0] > 0 && seen[0] < 1)
  assert.equal(seen[1], 1)
})
