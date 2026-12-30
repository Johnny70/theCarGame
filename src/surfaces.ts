// Texturer för banornas asfalt och gräs, båda foton. Saknas filerna ritas en kornig yta i gråskala
// som multipliceras med materialets färg.
import * as THREE from 'three'

const SIZE = 256
const GRASS_PHOTO = 'textures/spring-grass-2k.jpg'
const PHOTO_SIZE = 2048
const PHOTO_REPEATS = 2 // fotot läggs 2×2 gånger per randpar
const ASPHALT_PHOTOS = ['asphalt-color', 'asphalt-normal', 'asphalt-roughness']
const STRIPE_SHADE = 'rgba(0, 0, 0, 0.16)'
const GRASS_BRIGHTNESS = 1.35 // fotot är mörkt för en arkadbana

interface Surface {
  meters: number // hur stor yta en textur täcker
  shade(x: number, y: number): number // ljushet 0–255
}

const speckle = (strength: number): number => (Math.random() - 0.5) * strength

export const SURFACES: Record<'road' | 'grass', Surface> = {
  road: { meters: 6, shade: () => 225 + speckle(60) },
  // Klippta ränder tvärs över färdriktningen gör att farten syns.
  grass: { meters: 16, shade: (_x, y) => (y < SIZE / 2 ? 240 : 212) + speckle(30) },
}

function createTexture({ shade }: Surface): THREE.Texture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const context = canvas.getContext('2d')!
  const image = context.createImageData(SIZE, SIZE)
  for (let i = 0; i < SIZE * SIZE; i++) {
    const value = shade(i % SIZE, Math.floor(i / SIZE))
    image.data.set([value, value, value, 255], i * 4)
  }
  context.putImageData(image, 0, 0)
  return toTexture(canvas)
}

function toTexture(canvas: HTMLCanvasElement): THREE.Texture {
  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** Gräsfotot med klippta ränder, eller null om filen saknas. */
async function loadGrassPhoto(): Promise<THREE.Texture | null> {
  const url = `${import.meta.env.BASE_URL}${GRASS_PHOTO}`
  const photo = await new THREE.ImageLoader().loadAsync(url).catch(() => null)
  if (!photo) {
    console.warn(`Kunde inte läsa ${url}, ritar gräset i stället`)
    return null
  }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = PHOTO_SIZE
  const context = canvas.getContext('2d')!
  const tile = PHOTO_SIZE / PHOTO_REPEATS
  for (let x = 0; x < PHOTO_REPEATS; x++) {
    for (let y = 0; y < PHOTO_REPEATS; y++) context.drawImage(photo, x * tile, y * tile, tile, tile)
  }
  context.fillStyle = STRIPE_SHADE
  context.fillRect(0, PHOTO_SIZE / 2, PHOTO_SIZE, PHOTO_SIZE / 2)
  return toTexture(canvas)
}

interface Maps {
  map: THREE.Texture
  normalMap?: THREE.Texture
  roughnessMap?: THREE.Texture
}

/** Asfaltens färg, kornighet och blankhet, eller null om någon fil saknas. */
async function loadAsphaltPhotos(): Promise<Maps | null> {
  const loader = new THREE.TextureLoader()
  const load = (name: string): Promise<THREE.Texture> => loader.loadAsync(`${import.meta.env.BASE_URL}textures/${name}.jpg`)
  const textures = await Promise.all(ASPHALT_PHOTOS.map(load)).catch(() => null)
  if (!textures) {
    console.warn('Kunde inte läsa asfaltens bilder, ritar asfalten i stället')
    return null
  }
  for (const texture of textures) {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.anisotropy = 8
  }
  const [map, normalMap, roughnessMap] = textures
  map.colorSpace = THREE.SRGBColorSpace
  return { map, normalMap, roughnessMap }
}

/**
 * Lägger texturen utifrån läget i världen i stället för modellens UV-koordinater,
 * så att mönstret går obrutet över skarvarna mellan bitar och mark.
 */
function applySurface(material: THREE.MeshStandardMaterial, surface: Surface, maps: Maps): void {
  Object.assign(material, maps)
  material.onBeforeCompile = (shader) => {
    const uv = `(modelMatrix * vec4(transformed, 1.0)).xz / ${surface.meters.toFixed(1)}`
    shader.vertexShader = shader.vertexShader.replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
      vMapUv = ${uv};
      #ifdef USE_NORMALMAP
        vNormalMapUv = ${uv};
      #endif
      #ifdef USE_ROUGHNESSMAP
        vRoughnessMapUv = ${uv};
      #endif`,
    )
  }
  material.customProgramCacheKey = () => `surface-${surface.meters}`
  material.needsUpdate = true
}

/** Returnerar en funktion som klär alla material med namnen 'road' och 'grass' i en modell. */
export async function createSurfacer(): Promise<(object: THREE.Object3D) => void> {
  const [grass, asphalt] = await Promise.all([loadGrassPhoto(), loadAsphaltPhotos()])
  const maps = {
    road: asphalt ?? { map: createTexture(SURFACES.road) },
    grass: { map: grass ?? createTexture(SURFACES.grass) },
  }
  return (object) => {
    object.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      for (const material of [o.material].flat() as THREE.MeshStandardMaterial[]) {
        const name = material.name
        if (name !== 'road' && name !== 'grass') continue
        // Fotona har sin egen färg, så materialets får inte tona dem.
        if (name === 'grass' && grass) material.color.setScalar(GRASS_BRIGHTNESS)
        if (name === 'road' && asphalt) material.color.setScalar(1)
        applySurface(material, SURFACES[name], maps[name])
      }
    })
  }
}
