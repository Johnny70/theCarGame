import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Run, Sample } from '../src/ghost.ts'
import { createLeaderboard, type Leaderboard } from '../src/leaderboard.ts'
import { CARS } from '../src/cars/index.ts'
import { TRACKS } from '../src/tracks.ts'
import { fakeSupabase } from './fakeSupabase.ts'

const BOARD = 'loopen1.arcade'

const memory = (): Pick<Storage, 'getItem' | 'setItem'> => {
  const values = new Map<string, string>()
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => void values.set(key, value) }
}

const record = (time: number): Run & { car: string } => {
  const sample: Sample = [0, 0, 0, 0, 0, 0, 0, 1]
  return { time, splits: [time], samples: [sample, sample], car: 'mclarenm23' }
}

test('topplistan', async (t) => {
  const { db, send } = await fakeSupabase()
  t.after(() => db.close())
  const player = async (name: string): Promise<Leaderboard> => {
    const board = createLeaderboard('http://test', 'publik', memory(), send)
    await board.rename(name)
    return board
  }
  const anna = await player('Anna')
  const times = async (): Promise<[string, number][]> => (await anna.top(BOARD)).map((e) => [e.name, e.time])

  await t.test('namnet rensas och krävs', async () => {
    const nameless = createLeaderboard('http://test', 'publik', memory(), send)
    assert.equal(await nameless.rename('  \n '), false)
    await assert.rejects(nameless.submit(BOARD, record(20)), /Förarnamn/)
    assert.equal((await player('  Bo\u0007 med ett alldeles för långt namn ')).name(), 'Bo med ett allde')
  })

  await t.test('varje bana och bil i spelet går att skicka in, även med emoji i namnet', async () => {
    const eve = await player('abcdefghijklmno🏎️x')
    for (const track of TRACKS) {
      for (const car of CARS) assert.equal(await eve.submit(`${track.id}.arcade`, { ...record(30), car: car.id }), car === CARS[0] ? 'sent' : 'kept')
      assert.equal(await eve.submit(track.id, record(30)), 'sent')
    }
    await db.query('delete from public.times')
  })

  await t.test('tiden och spöket syns direkt, och bara en bättre tid ersätter', async () => {
    assert.equal(await anna.submit(BOARD, record(20)), 'sent')
    assert.equal(await anna.submit(BOARD, record(25)), 'kept')
    assert.deepEqual(await times(), [['Anna', 20]])
    const [entry] = await anna.top(BOARD)
    assert.equal((await anna.ghost(entry.id))!.time, 20)
  })

  await t.test('namnbyte slår igenom på listan', async () => {
    await anna.rename('Anna B')
    assert.deepEqual(await times(), [['Anna B', 20]])
  })

  await t.test('listan har högst tio, och en för långsam tid skickas inte', async () => {
    for (let i = 1; i <= 11; i++) await (await player(`P${i}`)).submit(BOARD, record(20 - i / 10))
    const top = await anna.top(BOARD)
    assert.equal(top.length, 10)
    assert.equal(top[0].name, 'P11')
    assert.equal(await (await player('Sist')).submit(BOARD, record(599)), 'outside')
  })

  await t.test('med den publika nyckeln går det inte att nå tabellen direkt', async () => {
    await db.exec('set role anon')
    for (const sql of ['select * from public.times', "update public.times set name = 'Fusk'", 'delete from public.times']) {
      await assert.rejects(db.query(sql), /permission denied/, sql)
    }
    await db.exec('reset role')
  })
})
