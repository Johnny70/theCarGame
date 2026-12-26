// Lägger lövtexturen i public/textures på trädkronorna.
import * as THREE from 'three'

const METERS_PER_TILE = 8
const BRIGHTNESS = 1.5 // fotot är mörkare än resten av scenen

/**
 * Kronan saknar UV-koordinater, så varje triangel får dem från den sida den mest vetter mot.
 * `scale` är meter per modellenhet.
 */
export function boxProject(geometry: THREE.BufferGeometry, scale: number): THREE.BufferGeometry {
  const result = geometry.index ? geometry.toNonIndexed() : geometry.clone()
  const position = result.getAttribute('position')
  const uv = new Float32Array(position.count * 2)
  const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  const normal = new THREE.Vector3()
  const triangle = new THREE.Triangle()

  for (let i = 0; i < position.count; i += 3) {
    corners.forEach((corner, c) => corner.fromBufferAttribute(position, i + c))
    triangle.set(corners[0], corners[1], corners[2]).getNormal(normal)
    const x = Math.abs(normal.x)
    const y = Math.abs(normal.y)
    const z = Math.abs(normal.z)
    corners.forEach((p, c) => {
      const [u, v] = y > x && y > z ? [p.x, p.z] : x > z ? [p.z, p.y] : [p.x, p.y]
      uv.set([(u * scale) / METERS_PER_TILE, (v * scale) / METERS_PER_TILE], (i + c) * 2)
    })
  }
  result.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return result
}

/** Klär materialet 'grass' i en trädmodell. Saknas bilden behålls den enfärgade kronan. */
export function textureTreeCrown(tree: THREE.Object3D, scale: number): void {
  const crowns: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = []
  tree.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material.name === 'grass') crowns.push(o)
  })

  new THREE.TextureLoader().load(
    `${import.meta.env.BASE_URL}textures/treeCrown.jpg`,
    (texture) => {
      texture.wrapS = texture.wrapT = THREE.RepeatWrapping
      texture.colorSpace = THREE.SRGBColorSpace
      texture.anisotropy = 8
      for (const crown of crowns) {
        crown.material.map = texture
        crown.material.color.setScalar(BRIGHTNESS)
        crown.material.needsUpdate = true
      }
    },
    undefined,
    (error) => console.error('Kunde inte ladda trädtexturen', error),
  )

  for (const crown of crowns) crown.geometry = boxProject(crown.geometry, scale)
}
