// Ger bilen blank lack, metallfälgar och speglande glas. Lackens färg sätts av bilmodellen.
import * as THREE from 'three'
import { weather } from './carWear.ts'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

/** Inställningar per materialnamn i bilmodellen. envMapIntensity styr hur mycket materialet speglar. */
export const FINISHES: Record<string, THREE.MeshPhysicalMaterialParameters> = {
  paint: { metalness: 0.55, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.45 },
  yellow: { metalness: 0.2, roughness: 0.3, clearcoat: 1, envMapIntensity: 0.4 },
  white: { roughness: 0.3, clearcoat: 1, envMapIntensity: 0.4 },
  gold: { metalness: 0.8, roughness: 0.3, envMapIntensity: 0.6 },
  green: { roughness: 0.3, clearcoat: 1, envMapIntensity: 0.4 },
  grey: { color: 0xb9c0c9, metalness: 0.95, roughness: 0.22, envMapIntensity: 0.6 },
  glass: { color: 0x14223a, metalness: 0.9, roughness: 0.05, envMapIntensity: 1 },
  headlight: { color: 0xeef4ff, emissive: 0xbfd4ff, emissiveIntensity: 0.6, roughness: 0.1 },
  taillight: { color: 0x7a0000, emissive: 0xff1a1a, emissiveIntensity: 0.9, roughness: 0.2 },
  carTire: { color: 0x1c1c1e, roughness: 0.85, envMapIntensity: 0.05 },
}

// Lackerade och blanka delar får repor och smuts; däck, glas och lyktor lämnas.
const WEATHERED = new Set(['paint', 'yellow', 'white', 'gold', 'green', 'grey'])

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
      if (WEATHERED.has(name)) weather(result as THREE.MeshPhysicalMaterial)
      finished.set(material, result)
    }
    return result
  }

  car.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    o.material = Array.isArray(o.material) ? o.material.map(finish) : finish(o.material)
  })
}
