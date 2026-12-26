// Himlen: en 360-bild (equirectangular) ur public/textures, per bana.
import * as THREE from 'three'

export interface Sky {
  file: string
  sunColor: number // solljuset anpassas efter himlen
}

export const SKIES = {
  day: { file: 'sky-day.jpg', sunColor: 0xffffff },
  sunset: { file: 'sky-sunset.jpg', sunColor: 0xffc488 },
  clear: { file: 'sky-clear.jpg', sunColor: 0xfff4e0 },
} satisfies Record<string, Sky>

/** Medelfärgen strax ovanför horisonten, så att marken kan tona in i himlen. */
function horizonColor(image: HTMLImageElement): THREE.Color {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 32
  const context = canvas.getContext('2d')!
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  const { data } = context.getImageData(0, canvas.height / 2 - 1, canvas.width, 1)
  const sum = [0, 0, 0]
  for (let i = 0; i < data.length; i += 4) for (let c = 0; c < 3; c++) sum[c] += data[i + c]
  const [r, g, b] = sum.map((s) => s / canvas.width / 255)
  return new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace)
}

/** Låter de blanka materialen i `shiny` spegla himlen, om den är en bild. */
export function reflect(shiny: THREE.Object3D, sky: unknown): void {
  if (!(sky instanceof THREE.Texture)) return
  shiny.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshPhysicalMaterial)) return
    o.material.envMap = sky
    o.material.needsUpdate = true
  })
}

/**
 * Byter den enfärgade himlen mot bilden och låter de blanka materialen i `shiny` spegla den.
 * Saknas bilden behålls den enfärgade himlen.
 */
export function applySky(scene: THREE.Scene, sky: Sky, shiny: THREE.Object3D): void {
  new THREE.TextureLoader().load(
    `${import.meta.env.BASE_URL}textures/${sky.file}`,
    (texture) => {
      texture.mapping = THREE.EquirectangularReflectionMapping
      texture.colorSpace = THREE.SRGBColorSpace
      scene.background = texture
      scene.fog?.color.copy(horizonColor(texture.image as HTMLImageElement))
      reflect(shiny, texture)
    },
    undefined,
    (error) => console.error('Kunde inte ladda himlen', error),
  )
}
