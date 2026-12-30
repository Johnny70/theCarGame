// Reklam på sargerna och på bågarna över banan. Loggorna ligger i public/images.
import * as THREE from 'three'
import { BARRIER_HALF_THICKNESS, type Gate, type Layout, ROAD_WIDTH, type Segment } from './trackBuilder.ts'

export interface Board {
  x: number
  y: number // mitten
  z: number
  turn: number // vridning runt y; skylten vänds åt +Z före vridningen
  width: number
  height: number
  ad: number // vilken skylt, index i ADS
}

interface Ad {
  logo: 'ladana' | 'idunworks'
  paper: string
  ink: string
  site: string // webbadressen
  title?: string // utan rubrik fyller loggan skylten
  text?: string
}

export const ADS: readonly Ad[] = [
  { logo: 'ladana', paper: '#ffffff', ink: '#14284b', site: 'ladana.se', title: 'Ladana AB', text: 'Systemutveckling & mjukvaruarkitektur' },
  { logo: 'idunworks', paper: '#040806', ink: '#ffb547', site: 'idunworks.com' },
  { logo: 'ladana', paper: '#10203f', ink: '#ffffff', site: 'ladana.se', title: 'Ladana AB', text: 'Mjukvaruarkitektur' },
]

const SPACING = 30 // meter mellan skyltarna längs en sarg
const RUN = 7 // meter sarg en skylt behöver
const STRAIGHT = 0.12 // radianer sargen får svänga under en skylt
const PANEL_HEIGHT = 1.15
const GROUND_Y = -0.09
// Balken på bågen, i meter. Samma i portalen vid start och vid mellantiderna.
const BEAM = { y: 12.06, halfDepth: 1.96, width: 17, height: 2.3 }

/** Skyltar på båda sidor av en båge. */
function onGate({ x, z, dx, dz }: Gate, ad: number): Board[] {
  return [1, -1].map((face) => ({
    x: x + dx * face * BEAM.halfDepth,
    y: GROUND_Y + BEAM.y,
    z: z + dz * face * BEAM.halfDepth,
    turn: Math.atan2(face * dx, face * dz),
    width: BEAM.width,
    height: BEAM.height,
    ad,
  }))
}

/** Skyltar utmed sargen, vända mot vägen, med jämna mellanrum. */
function onBarriers(layout: Layout): Board[] {
  const { walls, path } = layout
  const boards: Board[] = []
  const bend = (a: Segment, b: Segment): number => Math.acos(Math.min(1, Math.abs(a.tx * b.tx + a.tz * b.tz)))
  const touches = (a: Segment, b: Segment): boolean => Math.hypot(a.x - b.x, a.z - b.z) < (a.length + b.length) / 2 + 0.5

  let since = 0 // meter sarg sedan förra skylten
  for (let i = 0; i < walls.length; i++) {
    since += walls[i].length
    if (since < SPACING) continue
    let last = i
    let run = walls[i].length
    while (run < RUN && last + 1 < walls.length && touches(walls[last], walls[last + 1]) && bend(walls[i], walls[last + 1]) < STRAIGHT) {
      run += walls[++last].length
    }
    if (run < RUN) continue
    const [a, b] = [walls[i], walls[last]]
    const x = (a.x + b.x) / 2
    const z = (a.z + b.z) / 2
    const near = path.reduce((best, p) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(best.x - x, best.z - z) ? p : best))
    // Tvärsargar över vägen och sargar på backar får ingen skylt.
    if (Math.hypot(near.x - x, near.z - z) < ROAD_WIDTH / 2 || near.y > 0) continue
    const side = -a.tz * (near.x - x) + a.tx * (near.z - z) > 0 ? 1 : -1
    const [nx, nz] = [-a.tz * side, a.tx * side]
    const out = BARRIER_HALF_THICKNESS + 0.1
    boards.push({
      x: x + nx * out,
      y: GROUND_Y + 0.15 + PANEL_HEIGHT / 2,
      z: z + nz * out,
      turn: Math.atan2(nx, nz),
      width: RUN,
      height: PANEL_HEIGHT,
      ad: boards.length % ADS.length,
    })
    since = 0
    i = last
  }
  return boards
}

export function planAdverts(layout: Layout): Board[] {
  const gates = layout.finish === layout.startLine ? [layout.startLine] : [layout.startLine, layout.finish]
  return [...[...gates, ...layout.checkpoints].flatMap((gate, i) => onGate(gate, i % ADS.length)), ...onBarriers(layout)]
}

const CANVAS = { width: 1024, height: 140 }

async function paint({ logo, paper, ink, site, title, text }: Ad): Promise<THREE.Texture> {
  const canvas = document.createElement('canvas')
  canvas.width = CANVAS.width
  canvas.height = CANVAS.height
  const context = canvas.getContext('2d')!
  context.fillStyle = paper
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = ink
  context.textBaseline = 'middle'

  const url = `${import.meta.env.BASE_URL}images/${logo}.png`
  const image = await new THREE.ImageLoader().loadAsync(url).catch(() => null)
  if (!image) console.warn(`Kunde inte läsa ${url}, skylten visar bara text`)
  // Utan rubrik delar loggan skylten med adressen under sig.
  const tall = canvas.height * (title ? 0.86 : 0.62)
  const scale = image ? Math.min((canvas.width * 0.94) / image.width, tall / image.height) : 0
  const width = image ? image.width * scale : 0
  const top = image ? (title ? (canvas.height - image.height * scale) / 2 : canvas.height * 0.04) : 0

  if (!title) {
    if (image) context.drawImage(image, (canvas.width - width) / 2, top, width, image.height * scale)
    else {
      context.font = 'italic 800 80px system-ui, sans-serif'
      context.textAlign = 'center'
      context.fillText(logo.toUpperCase(), canvas.width / 2, canvas.height * 0.36)
    }
    context.font = '700 40px system-ui, sans-serif'
    context.textAlign = 'center'
    context.fillText(site, canvas.width / 2, canvas.height * 0.82)
  } else {
    if (image) context.drawImage(image, 22, top, width, image.height * scale)
    const left = width + 52
    const room = canvas.width - left - 20
    context.font = 'italic 800 68px system-ui, sans-serif'
    context.fillText(title, left, canvas.height * 0.34, room)
    // Adressen till höger på rubrikraden.
    const used = Math.min(context.measureText(title).width, room)
    context.font = '700 46px system-ui, sans-serif'
    context.textAlign = 'right'
    context.fillText(site, canvas.width - 24, canvas.height * 0.34, room - used - 30)
    context.textAlign = 'left'
    context.font = '600 44px system-ui, sans-serif'
    context.fillText(text ?? '', left, canvas.height * 0.76, room)
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

export async function createAdvertView(scene: THREE.Object3D, boards: readonly Board[]): Promise<void> {
  const textures = await Promise.all(ADS.map(paint))
  const plane = new THREE.PlaneGeometry(1, 1)
  const place = new THREE.Object3D()
  textures.forEach((map, ad) => {
    const mine = boards.filter((board) => board.ad === ad)
    if (!mine.length) return
    const mesh = new THREE.InstancedMesh(plane, new THREE.MeshStandardMaterial({ map, roughness: 0.7 }), mine.length)
    mine.forEach((board, i) => {
      place.position.set(board.x, board.y, board.z)
      place.rotation.set(0, board.turn, 0)
      place.scale.set(board.width, board.height, 1)
      place.updateMatrix()
      mesh.setMatrixAt(i, place.matrix)
    })
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    scene.add(mesh)
  })
}
