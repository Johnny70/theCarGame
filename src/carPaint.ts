// Ger Kenney-bilen blank lack, metallfälgar och speglande glas. Modellen är från början helt matt.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

/** Inställningar per materialnamn i bilmodellen. envMapIntensity styr hur mycket materialet speglar. */
export const FINISHES: Record<string, THREE.MeshPhysicalMaterialParameters> = {
  red: { color: 0xb80710, metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.45 },
  grey: { color: 0xb9c0c9, metalness: 0.95, roughness: 0.22, envMapIntensity: 0.6 },
  glass: { color: 0x14223a, metalness: 0.9, roughness: 0.05, envMapIntensity: 1 },
  carTire: { color: 0x1c1c1e, roughness: 0.85, envMapIntensity: 0.05 },
}

/** Byter bilens material. Speglingarna läggs bara på bilen, så att resten av scenen ser ut som förut. */
export function paintCar(car: THREE.Object3D, renderer: THREE.WebGLRenderer): void {
  const generator = new THREE.PMREMGenerator(renderer)
  const envMap = generator.fromScene(new RoomEnvironment(), 0.04).texture
  generator.dispose()

  const finished = new Map<THREE.Material, THREE.Material>()
  const finish = (material: THREE.Material): THREE.Material => {
    let result = finished.get(material)
    if (!result) {
      const { color, name } = material as THREE.MeshStandardMaterial
      result = new THREE.MeshPhysicalMaterial({
        name,
        color,
        envMap,
        ...FINISHES[name],
      })
      finished.set(material, result)
    }
    return result
  }

  car.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    o.material = Array.isArray(o.material) ? o.material.map(finish) : finish(o.material)
  })
}
