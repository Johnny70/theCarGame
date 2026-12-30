import { MUSIC } from './config.ts'

const CHOICE_KEY = 'theCarGame.music'

export interface Music {
  setInMenu(inMenu: boolean): void
  /** Allt ljud avstängt (M), oberoende av om musiken är vald. */
  setMuted(muted: boolean): void
  toggle(): void
  playing(): boolean
}

/**
 * Låtarnas nummer i slumpad ordning, så att alla spelas innan någon kommer igen.
 * `last` spelades nyss och får därför inte komma först.
 */
export function shuffled(count: number, last = -1, random: () => number = Math.random): number[] {
  const order = Array.from({ length: count }, (_, i) => i)
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  if (count > 1 && order[0] === last) order.push(order.shift()!)
  return order
}

function loadChoice(): boolean {
  try {
    return localStorage.getItem(CHOICE_KEY) !== 'off'
  } catch (error) {
    console.warn('Kunde inte läsa musikvalet', error)
    return true
  }
}

/**
 * Spelmusiken. Webbläsaren tillåter ljud först efter en tangent- eller
 * musnedtryckning, så den startar vid den första.
 */
export function createMusic(onChange: (enabled: boolean) => void): Music {
  const url = (index: number): string => `${import.meta.env.BASE_URL}music/${encodeURIComponent(MUSIC.tracks[index])}`
  let queue = shuffled(MUSIC.tracks.length)
  let track = queue.shift()!
  const audio = new Audio(url(track))
  audio.volume = MUSIC.menuVolume
  audio.addEventListener('error', () => console.error('Kunde inte ladda musiken', audio.error))
  let enabled = loadChoice()
  let muted = false
  // Nästa låt när en tar slut, och en ny blandning när alla spelats.
  audio.addEventListener('ended', () => {
    if (!queue.length) queue = shuffled(MUSIC.tracks.length, track)
    track = queue.shift()!
    audio.src = url(track)
    sync()
  })

  function sync(): void {
    const wanted = enabled && !muted && !document.hidden
    if (wanted && audio.paused) {
      audio.play().catch((error) => console.warn('Kunde inte spela musiken', error))
    } else if (!wanted && !audio.paused) {
      audio.pause()
    }
  }
  // Spärrar webbläsaren ljudet vid start lyckas uppspelningen vid första klicket eller tangenten.
  addEventListener('keydown', sync)
  addEventListener('pointerdown', sync)
  addEventListener('pointerup', sync)
  document.addEventListener('visibilitychange', sync)
  onChange(enabled)
  sync()

  return {
    playing: () => !audio.paused,
    setInMenu(inMenu) {
      const volume = inMenu ? MUSIC.menuVolume : MUSIC.raceVolume
      if (audio.volume !== volume) audio.volume = volume
    },
    setMuted(value) {
      muted = value
      sync()
    },
    toggle() {
      enabled = !enabled
      try {
        localStorage.setItem(CHOICE_KEY, enabled ? 'on' : 'off')
      } catch (error) {
        console.warn('Kunde inte spara musikvalet', error)
      }
      sync()
      onChange(enabled)
    },
  }
}
