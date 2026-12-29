// Analog sändning: skev överkant, ryckiga rader, färgsöm, brus och ett band som rullar uppåt.
// Den färdiga bilden kopieras och ritas om, så att färgerna i övrigt blir exakt desamma.
import * as THREE from 'three'
import { ANALOG } from './config.ts'

const vertexShader = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

const fragmentShader = `
  uniform sampler2D picture;
  uniform float time, skew, skewFrom, jitter, fringe, grain, band, bandSeconds, tearSeconds;
  varying vec2 vUv;

  float noise(vec2 at) {
    return fract(sin(dot(at, vec2(12.9898, 78.233))) * 43758.5453);
  }

  void main() {
    float line = floor(gl_FragCoord.y / 2.0);
    float top = smoothstep(skewFrom, 1.0, vUv.y);
    float shift = top * top * skew * (1.0 + 0.3 * sin(time * 2.3) + 0.2 * sin(time * 7.1));
    shift += (noise(vec2(line, floor(time * 30.0))) - 0.5) * jitter;
    // Då och då rycker en smal remsa till, på ny höjd varje gång.
    float beat = floor(time / tearSeconds);
    float height = noise(vec2(beat, 1.0));
    if (fract(time / tearSeconds) < 0.06 && abs(vUv.y - height) < 0.015) shift += skew * 0.6;

    vec2 at = vec2(vUv.x + shift, vUv.y);
    vec3 color = vec3(
      texture2D(picture, at + vec2(fringe, 0.0)).r,
      texture2D(picture, at).g,
      texture2D(picture, at - vec2(fringe, 0.0)).b
    );
    if (at.x < 0.0 || at.x > 1.0) color = vec3(0.0);

    color += (noise(vUv * 700.0 + fract(time)) - 0.5) * grain;
    color += band * max(0.0, 1.0 - abs(vUv.y - (fract(time / bandSeconds) * 1.3 - 0.15)) / 0.08);
    gl_FragColor = vec4(color, 1.0);
  }
`

/** Returnerar en funktion som störer bilden som just ritats. */
export function createAnalog(renderer: THREE.WebGLRenderer): (seconds: number) => void {
  const size = new THREE.Vector2()
  let copy: THREE.FramebufferTexture | null = null
  const uniforms: Record<string, THREE.IUniform> = { picture: { value: null }, time: { value: 0 } }
  for (const [name, value] of Object.entries(ANALOG)) uniforms[name] = { value }
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, depthTest: false, depthWrite: false })
  const scene = new THREE.Scene()
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material))
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

  return (seconds) => {
    renderer.getDrawingBufferSize(size)
    if (!copy || copy.image.width !== size.x || copy.image.height !== size.y) {
      copy?.dispose()
      copy = new THREE.FramebufferTexture(size.x, size.y)
      uniforms.picture.value = copy
    }
    uniforms.time.value = seconds % 600 // stora tal gör bruset kantigt
    renderer.copyFramebufferToTexture(copy)
    renderer.render(scene, camera)
  }
}
