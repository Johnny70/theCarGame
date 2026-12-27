import { MUSIC } from './config.ts'

const CHOICE_KEY = 'theCarGame.music'

export interface Music {
  setInMenu(inMenu: boolean): void
  /** Allt ljud avstängt (M), oberoende av om musiken är vald. */
  setMuted(muted: boolean): void
  toggle(): void
  playing(): boolean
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
  const audio = new Audio(`${import.meta.env.BASE_URL}music/full-speed-ahead.mp3`)
  audio.loop = true
  audio.volume = MUSIC.menuVolume
  audio.addEventListener('error', () => console.error('Kunde inte ladda musiken', audio.error))
  let enabled = loadChoice()
  let muted = false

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
