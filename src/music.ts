import { MUSIC } from './config.ts'

const CHOICE_KEY = 'theCarGame.music'

export interface Music {
  setInMenu(inMenu: boolean): void
  /** Allt ljud avstängt (M), oberoende av om musiken är vald. */
  setMuted(muted: boolean): void
  toggle(): void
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
  let unlocked = false

  function sync(): void {
    const wanted = unlocked && enabled && !muted && !document.hidden
    if (wanted && audio.paused) {
      audio.play().catch((error) => console.warn('Kunde inte spela musiken', error))
    } else if (!wanted && !audio.paused) {
      audio.pause()
    }
  }
  const unlock = (): void => {
    unlocked = true
    sync()
  }
  addEventListener('keydown', unlock)
  addEventListener('pointerdown', unlock)
  document.addEventListener('visibilitychange', sync)
  onChange(enabled)

  return {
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
