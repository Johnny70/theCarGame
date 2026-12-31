// Den gemensamma topplistan hos Supabase. Se supabase/leaderboard.sql.
import { parseRun, type Run, type Sample } from './ghost.ts'

export const NAME_LENGTH = 16
const TIMEOUT_MS = 10_000
const NAME_KEY = 'theCarGame.driver'
const SECRET_KEY = 'theCarGame.secret' // visar att tiden är ens egen

export interface Entry {
  id: string
  name: string
  time: number
  car: string
}

export interface Leaderboard {
  /** Förarnamnet, tomt innan man valt ett. */
  name(): string
  /** Sparar namnet, även på tider som redan ligger på listan. Falskt om det är tomt. */
  rename(name: string): Promise<boolean>
  top(board: string): Promise<Entry[]>
  /** Spöket till en rad; null om den hunnit trilla ur listan. */
  ghost(id: string): Promise<Run | null>
  /**
   * Lägger upp en tid. 'outside' om den inte räcker till topp 10, 'kept' om man redan har en
   * lika bra eller bättre där.
   */
  submit(board: string, run: Run & { car: string }): Promise<'sent' | 'outside' | 'kept'>
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem'>

const round = (value: number, decimals: number): number => Number(value.toFixed(decimals))

/** Färre decimaler gör spöket mindre än hälften så stort utan att det syns. */
const compact = (sample: Sample): Sample =>
  sample.map((value, i) => round(value, i < 4 ? 3 : 4)) as Sample

/** Spöket som sparas på servern. */
export const compactRun = ({ time, splits, samples }: Run): Run => ({
  time: round(time, 3),
  splits: splits.map((split) => round(split, 3)),
  samples: samples.map(compact),
})

const cleanName = (name: string): string =>
  // Räknar hela tecken, så att en emoji inte kapas mitt itu.
  Array.from(name.replace(/\p{Cc}/gu, '').trim()).slice(0, NAME_LENGTH).join('').trim()

function isEntry(row: unknown): row is Entry {
  const { id, name, time, car } = (row ?? {}) as Partial<Entry>
  return typeof id === 'string' && typeof name === 'string' && Number.isFinite(time) && typeof car === 'string'
}

export function createLeaderboard(
  url: string,
  key: string,
  storage: Storage = localStorage,
  send: typeof fetch = (...args) => fetch(...args),
): Leaderboard {
  async function call(name: string, args: object): Promise<unknown> {
    const response = await send(`${url}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    if (!response.ok) throw new Error(`Topplistan svarade ${response.status}: ${await response.text()}`)
    const text = await response.text() // funktioner utan svar ger en tom kropp
    return text ? JSON.parse(text) : null
  }

  function secret(): string {
    let value = storage.getItem(SECRET_KEY)
    if (!value) {
      value = Array.from(crypto.getRandomValues(new Uint8Array(24)), (byte) => byte.toString(16).padStart(2, '0')).join('')
      storage.setItem(SECRET_KEY, value)
    }
    return value
  }

  const name = (): string => cleanName(storage.getItem(NAME_KEY) ?? '')

  return {
    name,
    async rename(next) {
      const cleaned = cleanName(next)
      if (!cleaned) return false
      const changed = name() !== '' && name() !== cleaned
      storage.setItem(NAME_KEY, cleaned)
      if (changed) {
        await call('rename_driver', { p_secret: secret(), p_name: cleaned }).catch((error: unknown) =>
          console.warn('Kunde inte byta namn på topplistan', error),
        )
      }
      return true
    },
    async top(board) {
      const found = await call('top_list', { p_board: board })
      if (!Array.isArray(found)) throw new Error('Oväntat svar från topplistan')
      return found.filter(isEntry)
    },
    async ghost(id) {
      const run = await call('ghost_run', { p_id: id })
      return run ? parseRun(JSON.stringify(run)) : null
    },
    async submit(board, run) {
      if (!name()) throw new Error('Förarnamn saknas')
      const top = await this.top(board)
      if (top.length >= 10 && run.time >= top[9].time) return 'outside'
      const saved = await call('submit_time', {
        p_board: board,
        p_secret: secret(),
        p_name: name(),
        p_car: run.car,
        p_run: { ...compactRun(run), car: run.car },
      })
      return saved ? 'sent' : 'kept'
    },
  }
}
