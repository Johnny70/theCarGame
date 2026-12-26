// Reklam på bilen. Lägg en egen bild i public/textures/sponsor.png (helst 4:1, t.ex. 1024×256).
import * as THREE from 'three'

const WIDTH = 512
const HEIGHT = 128
// Påhittade sponsorer.
const WING_SPONSOR = 'TURBOÄLGEN'
const SIDE_SPONSOR = 'SLADD & CO'
const LIFT = 0.002 // så att dekalen inte flimrar mot lacken

type Vector = [number, number, number]

/** Dekalernas lägen i bilmodellens koordinater. `right` är textens läsriktning. */
const DECALS: { center: Vector; right: Vector; normal: Vector; width: number; text: string }[] = [
  { center: [0, 0.3565, -0.636], right: [-1, 0, 0], normal: [0, 0.97, 0.243], width: 0.38, text: WING_SPONSOR }, // bakvingen
  // Sidolådornas sneda ovankanter.
  { center: [0.2525, 0.1505, -0.086], right: [0, 0, -1], normal: [1, 1, 0], width: 0.24, text: SIDE_SPONSOR },
  { center: [-0.2525, 0.1505, -0.086], right: [0, 0, 1], normal: [-1, 1, 0], width: 0.24, text: SIDE_SPONSOR },
]

function createSign(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const context = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8

  const clear = (): void => {
    context.fillStyle = '#fff'
    context.fillRect(0, 0, WIDTH, HEIGHT)
  }
  clear()
  context.fillStyle = '#10141c'
  context.font = `italic 800 72px system-ui, sans-serif`
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text, WIDTH / 2, HEIGHT / 2, WIDTH * 0.9)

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

export function addSponsorDecals(car: THREE.Object3D): void {
  // Ett material per sponsor, delat mellan dekalerna.
  const materials = new Map<string, THREE.Material>()
  const materialFor = (text: string): THREE.Material => {
    let material = materials.get(text)
    if (!material) {
      material = new THREE.MeshPhysicalMaterial({ map: createSign(text), roughness: 0.3, clearcoat: 1 })
      materials.set(text, material)
    }
    return material
  }

  for (const { center, right, normal, width, text } of DECALS) {
    const decal = new THREE.Mesh(new THREE.PlaneGeometry(width, width / (WIDTH / HEIGHT)), materialFor(text))
    const x = new THREE.Vector3(...right)
    const z = new THREE.Vector3(...normal).normalize()
    decal.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z))
    decal.position.set(...center).addScaledVector(z, LIFT)
    decal.receiveShadow = true
    car.add(decal)
  }
}
