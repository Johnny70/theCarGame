// Topp 10 i menyn och namnfrågan efter målgång.
import { findCar } from './cars/index.ts'
import { formatTime } from './formatTime.ts'
import type { Run } from './ghost.ts'
import type { Entry, Leaderboard } from './leaderboard.ts'
import type { Rival } from './race.ts'

export interface Board {
  id: string
  title: string
  /** Eget rekord på banan, om det finns. */
  own: (Run & { car: string }) | null
}

export interface LeaderboardView {
  isOpen(): boolean
  close(): void
  /** Efter målgång: skickar in det egna rekordet, eller frågar först efter namnet. */
  finished(board: Board): void
  /** Efter målgång: säger varför loppet inte skickas. */
  refused(reason: string): void
  /** Gömmer namnfrågan och beskedet när ett nytt försök börjar. */
  clearResult(): void
}

const OUTCOMES = {
  sent: 'Tiden ligger på topplistan',
  kept: 'Din bästa tid ligger redan på topplistan',
  outside: 'Utanför topp 10',
}

interface Actions {
  /** Banan och körsättet som är valda just nu. */
  board(): Board
  rival(): Rival | null
  /** Startar ett lopp mot spöket, eller mot det egna om rival är null. */
  race(rival: Rival | null): void
  /** Sätter markeringen på en knapp när listan öppnas eller stängs. */
  focus(button: HTMLElement): void
}

export function createLeaderboardView(service: Leaderboard, actions: Actions): LeaderboardView {
  const element = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T
  const menu = element('menu')
  const opener = element('menu-top')
  const panel = element('top-list')
  const title = element('top-title')
  const rows = element('top-rows')
  const status = element('top-status')
  const own = element('top-own')
  const back = element('top-back')
  const listForm = element<HTMLFormElement>('top-name')
  const resultForm = element<HTMLFormElement>('result-name')
  const place = element('result-place')
  let visit = 0 // svar som kommer efter att man gått vidare kastas

  opener.hidden = false

  const fail = (where: HTMLElement, text: string, error: unknown): void => {
    console.warn(text, error)
    where.textContent = text
  }

  function row(entry: Entry, index: number, pick: () => void): HTMLButtonElement {
    const button = document.createElement('button')
    button.type = 'button'
    for (const text of [`${index + 1}.`, entry.name, formatTime(entry.time), findCar(entry.car).name]) {
      const cell = document.createElement('span')
      cell.textContent = text // namnen kommer från andra spelare och tolkas aldrig som HTML
      button.append(cell)
    }
    button.addEventListener('click', pick)
    return button
  }

  async function load(): Promise<void> {
    const current = ++visit
    const board = actions.board()
    title.textContent = board.title
    rows.replaceChildren()
    status.textContent = 'Hämtar…'
    let unsent = false
    try {
      // Skickar in det egna rekordet om det inte kommit upp, t.ex. när nätet låg nere.
      if (service.name() && board.own) await service.submit(board.id, board.own)
    } catch (error) {
      console.warn('Kunde inte skicka rekordet till topplistan', error)
      unsent = true
    }
    try {
      const entries = await service.top(board.id)
      if (current !== visit) return
      const hint = entries.length ? 'Välj en förare att köra mot' : 'Ingen tid än. Bli först!'
      status.textContent = unsent ? `Ditt rekord kunde inte skickas, öppna listan igen. ${hint}` : hint
      rows.replaceChildren(...entries.map((entry, i) => row(entry, i, () => void pick(entry))))
      if (entries.length) actions.focus(rows.querySelector('button')!)
    } catch (error) {
      if (current === visit) fail(status, 'Topplistan går inte att nå just nu', error)
    }
  }

  async function pick(entry: Entry): Promise<void> {
    const current = ++visit
    status.textContent = `Hämtar ${entry.name}s spöke…`
    try {
      const run = await service.ghost(entry.id)
      if (current !== visit) return
      if (!run) return void load() // någon annan har tagit platsen
      close()
      actions.race({ name: entry.name, run })
    } catch (error) {
      if (current === visit) fail(status, 'Kunde inte hämta spöket, försök igen', error)
    }
  }

  function open(): void {
    menu.classList.add('listing')
    panel.hidden = false
    own.hidden = actions.rival() === null
    listForm.querySelector('input')!.value = service.name()
    actions.focus(back)
    void load()
  }

  function close(): void {
    if (panel.hidden) return
    visit++
    panel.hidden = true
    menu.classList.remove('listing')
    actions.focus(opener)
  }

  opener.addEventListener('click', open)
  back.addEventListener('click', close)
  own.addEventListener('click', () => {
    close()
    actions.race(null)
  })

  /** Sparar namnet ur ett formulär; falskt om fältet är tomt. */
  function onName(form: HTMLFormElement, saved: () => void): void {
    const input = form.querySelector('input')!
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      void service.rename(input.value).then((named) => {
        if (!named) return input.focus()
        input.blur()
        saved()
      })
    })
  }
  onName(listForm, () => void load())
  listForm.querySelector('input')!.addEventListener('keydown', (event) => {
    if (event.code === 'Escape') close()
  })

  async function send(board: Board): Promise<void> {
    if (!board.own) return
    const current = visit
    resultForm.hidden = true
    place.textContent = 'Skickar till topplistan…'
    try {
      const outcome = await service.submit(board.id, board.own)
      if (current === visit) place.textContent = OUTCOMES[outcome]
    } catch (error) {
      if (current === visit) fail(place, 'Tiden kom inte upp på topplistan. Öppna Topp 10 för att försöka igen.', error)
    }
  }
  let pending: Board | null = null
  onName(resultForm, () => {
    if (pending) void send(pending)
  })

  return {
    isOpen: () => !panel.hidden,
    close,
    finished(board) {
      if (!board.own) return
      pending = board
      if (!service.name()) resultForm.hidden = false
      else void send(board)
    },
    refused(reason) {
      place.textContent = `Skickas inte till topplistan: ${reason}`
    },
    clearResult() {
      visit++
      pending = null
      resultForm.hidden = true
      place.textContent = ''
    },
  }
}
