// Reklam på bilen. Lägg en egen bild i public/textures/sponsor.png (helst 4:1, t.ex. 1024×256).
import * as THREE from 'three'
import { weather } from './carWear.ts'
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js'

const WIDTH = 1024 // upplösning, så att även små texter blir skarpa
const HEIGHT = 256
/** En dekal i bilens koordinater. Den formas efter ytan den hamnar på. */
export interface Decal {
  target: string // namnet på delen av bilen
  position: [number, number, number]
  rotation: [number, number, number]
  size: [number, number] // bredd och höjd
  depth?: number // hur långt dekalen når in mot ytan; större på sluttande ytor
  text: string // radbrytning med \n
  number?: boolean // startnummer: kvadratiskt och utan egen bild
  ink?: string // textens färg
  paper?: string // bakgrundens färg; startnummer har ingen om den inte anges
  fixed?: boolean // texten byts inte ut mot en egen bild
}

function createSign({ text, number, fixed, size, ink, paper }: Decal): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = number ? HEIGHT : WIDTH
  canvas.height = number ? HEIGHT : Math.round((WIDTH * size[1]) / size[0])
  const context = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8

  const clear = (): void => {
    if (number && !paper) return // bara siffran, lacken syns runt om
    context.fillStyle = paper ?? '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
  }
  clear()
  context.fillStyle = ink ?? (number ? '#ffd21f' : '#10141c')
  const lines = text.split('\n')
  const lineHeight = canvas.height / lines.length
  const fontSize = Math.round(Math.min(number ? 240 : 144, lineHeight * 0.8))
  context.font = `italic 800 ${fontSize}px system-ui, sans-serif`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  lines.forEach((line, i) => context.fillText(line, canvas.width / 2, lineHeight * (i + 0.5), canvas.width * 0.92))
  if (number || fixed) return texture

  // Finns en egen bild ersätter den texten, inpassad utan att dras ut.
  const image = new Image()
  image.onload = () => {
    const scale = Math.min(WIDTH / image.width, HEIGHT / image.height)
    const width = image.width * scale
    const height = image.height * scale
    clear()
    context.drawImage(image, (WIDTH - width) / 2, (HEIGHT - height) / 2, width, height)
    texture.needsUpdate = true
  }
  image.onerror = () => console.info('Ingen public/textures/sponsor.png, visar sponsornamnen')
  image.src = `${import.meta.env.BASE_URL}textures/sponsor.png`
  return texture
}

export function addSponsorDecals(car: THREE.Object3D, decals: Decal[]): void {
  // Ett material per text och färg, delat mellan dekalerna.
  const materials = new Map<string, THREE.Material>()
  const materialFor = (spec: Decal): THREE.Material => {
    const key = `${spec.text}|${spec.ink}|${spec.paper}`
    let material = materials.get(key)
    if (!material) {
      material = new THREE.MeshPhysicalMaterial({
        map: createSign(spec),
        transparent: spec.number === true && !spec.paper,
        roughness: 0.3,
        clearcoat: 1,
        polygonOffset: true, // så att dekalen inte flimrar mot lacken
        polygonOffsetFactor: -4,
      })
      weather(material as THREE.MeshPhysicalMaterial) // reklamen är lika sliten som lacken
      materials.set(key, material)
    }
    return material
  }

  car.updateMatrixWorld(true)
  for (const spec of decals) {
    const surface = car.getObjectByName(spec.target)
    if (!(surface instanceof THREE.Mesh)) throw new Error(`Ytan ${spec.target} saknas på bilen`)
    const geometry = new DecalGeometry(
      surface,
      new THREE.Vector3(...spec.position),
      new THREE.Euler(...spec.rotation),
      new THREE.Vector3(...spec.size, spec.depth ?? 0.08),
    )
    const decal = new THREE.Mesh(geometry, materialFor(spec))
    decal.receiveShadow = true
    car.add(decal)
  }
}
