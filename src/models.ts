import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const loader = new GLTFLoader()

/** Laddar en Kenney-modell och returnerar dess rotnod, nollställd. */
export async function loadModel(name: string): Promise<THREE.Object3D> {
  const gltf = await loader.loadAsync(`${import.meta.env.BASE_URL}models/${name}.glb`)
  const root = gltf.scene.children[0]
  root.position.set(0, 0, 0)
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true
  })
  return root
}

/** Lägger modellen i en grupp så att gruppens origo hamnar mitt under den. */
export function centered(model: THREE.Object3D): THREE.Group {
  const box = new THREE.Box3().setFromObject(model)
  const center = box.getCenter(new THREE.Vector3())
  model.position.set(-center.x, -box.min.y, -center.z)
  const group = new THREE.Group()
  group.add(model)
  return group
}
