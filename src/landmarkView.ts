// Ritar landmärkena. Delar med samma färg i samma område slås ihop till en form, så att
// tusentals träd och hus ändå blir få ritanrop och kan sorteras bort när de inte syns.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Finish, Part } from './landmarks.ts'

// Fotot och hur många meter en platta täcker, i sidled och på höjden.
const FINISHES: Record<Finish, { photo: string; meters: [number, number]; brightness: number; relief?: boolean; normal?: string }> = {
  cottage: { photo: 'facade-cottage', meters: [5, 3.5], brightness: 1.1 },
  ground: { photo: 'facade-ground', meters: [7, 3.5], brightness: 1.1 }, // butik och port
  wall: { photo: 'facade-upper', meters: [7, 3.5], brightness: 1.1 }, // fönster och balkongdörr
  roof: { photo: 'roof-tiles', meters: [3, 3], brightness: 1, relief: true },
  stone: { photo: 'castle-stone', meters: [6, 6], brightness: 1.1, relief: true },
  metal: { photo: 'hangar-metal', meters: [4, 4], brightness: 1, relief: true },
  concrete: { photo: 'concrete', meters: [6, 6], brightness: 1, relief: true },
  limestone: { photo: 'limestone', meters: [6, 6], brightness: 1.05, relief: true, normal: 'castle-stone' },
  boatHull: { photo: 'boat-hull', meters: [3, 1.6], brightness: 1 },
  boatCabin: { photo: 'boat-cabin', meters: [2.5, 1.4], brightness: 1 },
  boatDeck: { photo: 'boat-deck', meters: [1.5, 1.5], brightness: 1 },
  leaves: { photo: 'treeCrown', meters: [5, 5], brightness: 1.5 }, // fotot är mörkare än resten
}

const CELL = 300 // meter

function shape({ shape, w, h, d }: Part): THREE.BufferGeometry {
  if (shape === 'box') return new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0)
  if (shape === 'cylinder') return new THREE.CylinderGeometry(w / 2, w / 2, h, 8).translate(0, h / 2, 0)
  // Halv cylinder på längden; med bara två sidor blir den ett sadeltak.
  if (shape === 'vault' || shape === 'gable') {
    return new THREE.CylinderGeometry(0.5, 0.5, 1, shape === 'vault' ? 16 : 2, 1, false, -Math.PI / 2, Math.PI)
      .rotateX(-Math.PI / 2)
      .scale(w, 2 * h, d)
  }
  if (shape === 'cone') return new THREE.ConeGeometry(w / 2, h, 7).translate(0, h / 2, 0)
  return new THREE.SphereGeometry(0.5, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(w, 2 * h, d)
}

/** Hur brett och högt, i meter, varje yta är. Ordningen för klossar följer BoxGeometry. */
function faceSizes({ shape, w, h, d }: Part): [number, number][] {
  if (shape === 'box') return [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
  if (shape === 'vault' || shape === 'gable') return [[(Math.PI * w) / 2, d]]
  return [[Math.PI * w, shape === 'dome' ? (Math.PI * h) / 2 : h]]
}

/** Skalar UV så att fotot upprepas efter delens storlek, alltid ett helt antal plattor. */
function tile(geometry: THREE.BufferGeometry, part: Part, [across, up]: [number, number]): THREE.BufferGeometry {
  const uv = geometry.getAttribute('uv')
  const sizes = faceSizes(part)
  const perFace = uv.count / sizes.length
  for (let i = 0; i < uv.count; i++) {
    const [width, height] = sizes[Math.floor(i / perFace)]
    const repeat = (size: number, meters: number): number => Math.max(1, Math.round(size / meters))
    uv.setXY(i, uv.getX(i) * repeat(width, across), uv.getY(i) * repeat(height, up))
  }
  return geometry
}

async function loadPhoto(name: string, isColor = true): Promise<THREE.Texture | null> {
  const url = `${import.meta.env.BASE_URL}textures/${name}.jpg`
  const texture = await new THREE.TextureLoader().loadAsync(url).catch(() => null)
  if (!texture) {
    console.warn(`Kunde inte läsa ${url}, ritar enfärgat i stället`)
    return null
  }
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  if (isColor) texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

export async function createLandmarkView(parts: readonly Part[], ground: number): Promise<THREE.Group> {
  const used = [...new Set(parts.flatMap((p) => p.finish ?? []))]
  const photos = new Map(await Promise.all(used.map(async (f) => [f, await loadPhoto(FINISHES[f].photo)] as const)))
  const reliefs = new Map(
    await Promise.all(
      used.filter((f) => FINISHES[f].relief).map(async (f) => [f, await loadPhoto(`${FINISHES[f].normal ?? FINISHES[f].photo}-normal`, false)] as const),
    ),
  )
  const batches = new Map<string, { color: number; finish?: Finish; geometries: THREE.BufferGeometry[] }>()
  for (const part of parts) {
    const key = `${part.color}|${part.finish}|${Math.round(part.x / CELL)}|${Math.round(part.z / CELL)}`
    let batch = batches.get(key)
    if (!batch) batches.set(key, (batch = { color: part.color, finish: part.finish, geometries: [] }))
    batch.geometries.push(
      (part.finish ? tile(shape(part), part, FINISHES[part.finish].meters) : shape(part))
        .rotateZ(part.tilt).rotateY(part.turn).translate(part.x, ground + part.y, part.z),
    )
  }
  const group = new THREE.Group()
  const materials = new Map<string, THREE.Material>()
  for (const { color, finish, geometries } of batches.values()) {
    const key = `${color}|${finish}`
    let material = materials.get(key)
    if (!material) {
      const map = finish ? photos.get(finish) : null
      const standard = new THREE.MeshStandardMaterial({ color, map, flatShading: true })
      if (finish && map) standard.color.multiplyScalar(FINISHES[finish].brightness)
      if (finish) standard.normalMap = reliefs.get(finish) ?? null
      materials.set(key, (material = standard))
    }
    const mesh = new THREE.Mesh(mergeGeometries(geometries), material)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    for (const geometry of geometries) geometry.dispose()
  }
  return group
}
