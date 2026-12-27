// Startskärmen. Ligger över menyn tills man trycker på något.
export interface Splash {
  visible(): boolean
  close(): void
}

/** `closed` anropas när skärmen försvinner. */
export function createSplash(element: HTMLElement, closed: () => void): Splash {
  const close = (): void => {
    if (element.hidden) return
    element.hidden = true
    removeEventListener('keyup', close)
    closed()
  }
  // När tangenten släpps, så att trycket inte också träffar en knapp i menyn.
  addEventListener('keyup', close)
  element.addEventListener('click', close)
  return { visible: () => !element.hidden, close }
}
