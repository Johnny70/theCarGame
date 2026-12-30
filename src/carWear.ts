// Slitage på lacken: tunna repor, matta smutsfläckar och vägsmuts längst ner. Mönstret ritas i
// kod och läggs efter läget på bildelen, eftersom delarna saknar gemensamma UV-koordinater.
import * as THREE from 'three'
import { WEAR } from './config.ts'

/** RGBA där röd är repor och grön är smuts, 0–255. Mönstret går att lägga kant i kant. */
export function wearPixels(size: number, random: () => number): Uint8Array {
  const data = new Uint8Array(size * size * 4)
  const at = (x: number, y: number): number => ((((y % size) + size) % size) * size + (((x % size) + size) % size)) * 4

  // Smuts: två lager mjukt brus. Bara topparna blir fläckar.
  const layers = [8, 32].map((cells) => {
    const values = Array.from({ length: cells * cells }, random)
    return (x: number, y: number): number => {
      const u = (x / size) * cells
      const v = (y / size) * cells
      const value = (i: number, j: number): number => values[(j % cells) * cells + (i % cells)]
      const [i, j] = [Math.floor(u), Math.floor(v)]
      const [a, b] = [u - i, v - j]
      const top = value(i, j) * (1 - a) + value(i + 1, j) * a
      return top * (1 - b) + (value(i, j + 1) * (1 - a) + value(i + 1, j + 1) * a) * b
    }
  })
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const noise = layers[0](x, y) * 0.65 + layers[1](x, y) * 0.35
      data[at(x, y) + 1] = Math.max(noise - 0.45, 0) * 2.2 * 255
      data[at(x, y) + 3] = 255
    }
  }

  // Repor: korta streck, mest längs samma håll som fartvinden.
  for (let n = 0; n < WEAR.scratches; n++) {
    const angle = random() < 0.75 ? (random() - 0.5) * 0.35 : random() * Math.PI
    const length = 6 + random() * random() * 70
    const strength = 90 + random() * 165
    const [x, y] = [random() * size, random() * size]
    for (let step = 0; step < length; step++) {
      const fade = Math.sin((Math.PI * (step + 0.5)) / length) // tunnare mot ändarna
      const i = at(Math.round(x + Math.cos(angle) * step), Math.round(y + Math.sin(angle) * step))
      data[i] = Math.max(data[i], strength * fade)
    }
  }
  return data
}

let shared: THREE.DataTexture | null = null

function wearTexture(): THREE.DataTexture {
  if (shared) return shared
  let seed = 1977 // samma repor varje gång
  const random = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647
  shared = new THREE.DataTexture(wearPixels(WEAR.size, random), WEAR.size, WEAR.size)
  shared.wrapS = shared.wrapT = THREE.RepeatWrapping
  shared.magFilter = THREE.LinearFilter
  shared.minFilter = THREE.LinearMipmapLinearFilter
  shared.generateMipmaps = true
  shared.anisotropy = 8
  shared.needsUpdate = true
  return shared
}

const f = (value: number): string => value.toFixed(3)

/** Lägger slitaget på ett av bilens lackmaterial. */
export function weather(material: THREE.MeshStandardMaterial): void {
  const map = wearTexture()
  material.onBeforeCompile = (shader) => {
    shader.uniforms.wearMap = { value: map }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWearAt;\nvarying vec3 vWearSide;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWearAt = position;\nvWearSide = normal;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D wearMap;
        varying vec3 vWearAt;
        varying vec3 vWearSide;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // Lagt från tre håll, så att mönstret inte dras ut på sidor och gavlar.
        vec3 wearBlend = pow(abs(normalize(vWearSide)), vec3(4.0));
        wearBlend /= wearBlend.x + wearBlend.y + wearBlend.z;
        vec3 wearAt = vWearAt / ${f(WEAR.tile)};
        vec2 wear = texture2D(wearMap, wearAt.zy).rg * wearBlend.x
          + texture2D(wearMap, wearAt.zx).rg * wearBlend.y
          + texture2D(wearMap, wearAt.xy).rg * wearBlend.z;
        float roadDirt = 1.0 - smoothstep(0.02, ${f(WEAR.dirtHeight)}, vWearAt.y);
        float grime = clamp(wear.g + roadDirt * (0.4 + wear.g), 0.0, 1.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.13, 0.1), grime * ${f(WEAR.grime)});
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62), wear.r * ${f(WEAR.scratch)});`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + grime * 0.35 + wear.r * 0.3, 0.0, 1.0);`,
      )
      .replace(
        '#include <lights_physical_fragment>',
        `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= 1.0 - clamp(grime * 0.7 + wear.r, 0.0, 1.0);
        #endif`,
      )
  }
  material.customProgramCacheKey = () => 'car-wear'
}
