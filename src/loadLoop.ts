/** Laddar en ljudfil från public/audio och spelar den i en slinga. */
export async function loadLoop(
  context: BaseAudioContext,
  file: string,
  output: AudioNode,
): Promise<AudioBufferSourceNode> {
  const response = await fetch(`${import.meta.env.BASE_URL}audio/${file}`)
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`)
  const source = context.createBufferSource()
  source.buffer = await context.decodeAudioData(await response.arrayBuffer())
  source.loop = true
  source.connect(output)
  source.start()
  return source
}
