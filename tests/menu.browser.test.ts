// Styr den riktiga menyn med en låtsaskontroll i Chrome. Hoppas över om Chrome saknas.
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { createServer } from 'vite'

const chrome = ['google-chrome', 'chromium'].find((name) => spawnSync(name, ['--version']).status === 0)

const SETUP = `
  window.pad = { axes: [0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) }
  navigator.getGamepads = () => [window.pad]
  const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))))
  window.stick = async (x, y) => { pad.axes = [x, y]; await frames() }
  window.button = async (i) => {
    pad.buttons[i] = { pressed: true, value: 1 }; await frames()
    pad.buttons[i] = { pressed: false, value: 0 }; await frames()
  }
  window.buttons = () => [...document.querySelectorAll('#menu button')].filter((b) => !b.hidden && !b.hasAttribute('data-mouse'))
`

// Körs i sidan: stäng startskärmen, gå igenom alla knappar och starta loppet.
const WALK = `(async () => {
  await button(0)
  const all = buttons()
  const reached = new Set([all.indexOf(document.activeElement)])
  const queue = [...reached]
  while (queue.length) {
    const from = queue.pop()
    for (const [x, y] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      // Vänster och höger på banvalet byter bana, det prövas för sig.
      if (all[from].id === 'menu-track' && x !== 0) continue
      all[from].focus()
      await stick(x, y); await stick(0, 0)
      const to = all.indexOf(document.activeElement)
      if (!reached.has(to)) { reached.add(to); queue.push(to) }
    }
  }
  const selector = document.querySelector('#menu-track')
  const trackBefore = selector.textContent
  selector.focus()
  await stick(1, 0); await stick(0, 0)
  while (selector.textContent === trackBefore) await frames()
  const switched = document.activeElement === selector
  await stick(-1, 0); await stick(0, 0)
  while (selector.textContent !== trackBefore) await frames()
  all[1].focus()
  await stick(0.6, 0.72)
  const first = document.activeElement.textContent
  for (const [x, y] of [[0.74, 0.72], [0.7, 0.73], [0.78, 0.7]]) await stick(x, y)
  const after = document.activeElement.textContent
  await stick(0, 0)
  document.querySelector('#menu-start').focus()
  await button(0)
  const started = document.querySelector('#menu').hidden
  // Även med mobilens stilmall ska en stängd meny verkligen försvinna.
  document.body.classList.add('touch', 'short')
  const shownOnPhone = getComputedStyle(document.querySelector('#menu')).display
  document.body.classList.remove('touch', 'short')
  await button(9)
  const reopened = !document.querySelector('#menu').hidden
  // Utan webbläsarens fokus ska det ändå synas vilken knapp kontrollen står på.
  document.activeElement.blur()
  const marked = document.querySelectorAll('#menu button.chosen').length
  document.querySelector('#menu-tyres').focus()
  await button(0)
  await frames()
  const warming = !document.querySelector('#warmup').hidden
  return { count: all.length, reached: reached.size, first, after, started, reopened, warming, switched, marked, shownOnPhone }
})()`

test('hela menyn går att styra med spaken', { skip: !chrome && 'Chrome saknas', timeout: 90_000 }, async (t) => {
  // Egen server, så att testet går att köra bredvid en öppen dev-server.
  const server = await createServer({ logLevel: 'silent', server: { port: 0, host: '127.0.0.1', hmr: false } })
  const profile = await mkdtemp(join(tmpdir(), 'menytest-'))
  await server.listen()
  const browser = spawn(chrome!, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--window-size=1400,800', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', 'about:blank'])
  t.after(async () => {
    const closed = new Promise((done) => browser.once('exit', done))
    browser.kill()
    await closed
    await server.close()
    await rm(profile, { recursive: true, force: true, maxRetries: 5 })
  })
  const port = await new Promise<string>((done) => {
    browser.stderr.on('data', (data) => {
      const found = /ws:\/\/127\.0\.0\.1:(\d+)\//.exec(String(data))
      if (found) done(found[1])
    })
  })
  const targets = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()) as { type: string; webSocketDebuggerUrl: string }[]
  const socket = new WebSocket(targets.find((target) => target.type === 'page')!.webSocketDebuggerUrl)
  t.after(() => socket.close())
  await new Promise((done) => (socket.onopen = done))
  let id = 0
  const waiting = new Map<number, (result: any) => void>()
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(String(data))
    waiting.get(message.id)?.(message.result)
  }
  const send = (method: string, params: object = {}): Promise<any> =>
    new Promise((done) => {
      waiting.set(++id, done)
      socket.send(JSON.stringify({ id, method, params }))
    })
  const run = async (expression: string): Promise<any> => {
    const reply = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    assert.ok(!reply.exceptionDetails, reply.exceptionDetails?.exception?.description)
    return reply.result.value
  }

  await send('Page.enable')
  await send('Page.addScriptToEvaluateOnNewDocument', { source: SETUP })
  await send('Page.navigate', { url: `${server.resolvedUrls!.local[0]}?bana=oval4` }) // liten bana, så testet hinner i tid
  // Menyn är klar när banorna fyllts i.
  while (!(await run(`!!document.querySelector('#menu-track').textContent`))) await sleep(500)
  await sleep(1000)
  const result = await run(WALK)

  assert.equal(result.reached, result.count, 'alla knappar går att nå')
  assert.ok(result.switched, 'spaken byter bana och markeringen står kvar på banvalet')
  assert.equal(result.after, result.first, 'darr i spaken flyttar inte markeringen')
  assert.ok(result.started, 'A på Kör startar loppet')
  assert.ok(result.reopened, 'menyknappen öppnar menyn igen')
  assert.equal(result.shownOnPhone, 'none', 'stängd meny syns inte på telefon')
  assert.equal(result.marked, 1, 'en knapp är markerad även utan fokus')
  assert.ok(result.warming, 'A på Värm däcken startar värmningen')
})
