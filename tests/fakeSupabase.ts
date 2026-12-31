// Den riktiga SQL-filen i en Postgres i minnet, bakom de anrop klienten gör mot Supabase.
import { readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'

export async function fakeSupabase(): Promise<{ db: PGlite; send: typeof fetch }> {
  const db = new PGlite()
  await db.exec('create role anon; create role authenticated;')
  await db.exec(await readFile(new URL('../supabase/leaderboard.sql', import.meta.url), 'utf8'))

  /** Kör med den publika nyckelns rättigheter. */
  const send = (async (input: string | URL, init?: RequestInit): Promise<Response> => {
    try {
      await db.exec('set role anon')
      const name = new URL(input).pathname.split('/rpc/')[1]
      const args = Object.entries(JSON.parse(String(init?.body)) as Record<string, unknown>)
      const call = `public.${name}(${args.map(([arg], i) => `${arg} => $${i + 1}`).join(', ')})`
      const values = args.map(([, value]) => (typeof value === 'object' && value !== null ? JSON.stringify(value) : value))
      const { rows } = await db.query<Record<string, unknown>>(`select * from ${call}`, values)
      // Som PostgREST: tabellfunktioner ger rader, övriga sitt värde.
      return Response.json(name === 'top_list' ? rows : rows[0][name])
    } catch (error) {
      return new Response(String(error), { status: 400 })
    } finally {
      await db.exec('reset role')
    }
  }) as typeof fetch
  return { db, send }
}
