// Valen för tv-skärmen i menyn: bildtyp och analoga störningar. Sparas mellan besöken.
export const PICTURES = [
  { id: 'color', label: 'Färg-tv' },
  { id: 'bw', label: 'Svartvit' },
  { id: 'modern', label: 'Modern' },
] as const

export type Picture = (typeof PICTURES)[number]['id']

export interface Screen {
  nextPicture(): void
  toggleStatic(): void
  /** Sant när störningarna ska ritas. */
  disturbed(): boolean
}

const PICTURE_KEY = 'theCarGame.picture'
const STATIC_KEY = 'theCarGame.static'

export function createScreen(pictureButton: HTMLElement, staticButton: HTMLElement): Screen {
  let picture = PICTURES.find((p) => p.id === localStorage.getItem(PICTURE_KEY)) ?? PICTURES[0]
  // På om man inte själv stängt av.
  let disturbed = localStorage.getItem(STATIC_KEY) !== 'off'

  const show = (): void => {
    document.body.classList.toggle('crt', picture.id !== 'modern')
    document.body.classList.toggle('bw', picture.id === 'bw')
    pictureButton.textContent = `Bild: ${picture.label}`
    staticButton.textContent = `Störningar: ${disturbed ? 'på' : 'av'}`
  }
  show()

  return {
    nextPicture() {
      picture = PICTURES[(PICTURES.indexOf(picture) + 1) % PICTURES.length]
      localStorage.setItem(PICTURE_KEY, picture.id)
      show()
    },
    toggleStatic() {
      disturbed = !disturbed
      localStorage.setItem(STATIC_KEY, disturbed ? 'on' : 'off')
      show()
    },
    disturbed: () => disturbed,
  }
}
