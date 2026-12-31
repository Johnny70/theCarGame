// Hämtar det som behövs vid start, så att webbläsaren redan har filerna när spelet ber om dem.
// Musiken strömmas och V8-ljudet hämtas först när bilen väljs. Storleken styr bara förloppsindikatorn.

/** Sökväg under public och storlek i kB. */
export const PRELOAD: readonly (readonly [string, number])[] = [
  ['textures/spring-grass-2k.jpg', 1997],
  ['textures/asphalt-color.jpg', 856],
  ['textures/asphalt-normal.jpg', 2011],
  ['textures/asphalt-roughness.jpg', 839],
  ['textures/treeCrown.jpg', 106],
  ['textures/facade-cottage.jpg', 44],
  ['textures/facade-upper.jpg', 79],
  ['textures/facade-ground.jpg', 64],
  ['textures/roof-tiles.jpg', 63],
  ['textures/roof-tiles-normal.jpg', 88],
  ['textures/castle-stone.jpg', 78],
  ['textures/castle-stone-normal.jpg', 113],
  ['textures/hangar-metal.jpg', 21],
  ['textures/hangar-metal-normal.jpg', 31],
  ['textures/concrete.jpg', 28],
  ['textures/concrete-normal.jpg', 46],
  ['images/ladana.png', 31],
  ['images/idunworks.png', 23],
  ['textures/limestone.jpg', 60],
  ['textures/boat-hull.jpg', 7],
  ['textures/boat-cabin.jpg', 6],
  ['textures/boat-deck.jpg', 16],
  ['textures/sky-day.jpg', 381],
  ['textures/sky-sunset.jpg', 241],
  ['textures/sky-clear.jpg', 175],
  ['models/roadStraight.glb', 4],
  ['models/roadCornerLarge.glb', 15],
  ['models/roadCornerLarger.glb', 12],
  ['models/roadRamp.glb', 4],
  ['models/roadStart.glb', 14],
  ['models/treeLarge.glb', 7],
  ['models/overhead.glb', 9],
  ['models/barrierRed.glb', 3],
  ['models/barrierWhite.glb', 3],
  ['models/grandStandCovered.glb', 15],
  ['models/tent.glb', 7],
  ['models/tentClosed.glb', 9],
  ['models/tentLong.glb', 7],
  ['models/billboard.glb', 15],
  ['models/billboardLow.glb', 15],
  ['models/bannerTowerRed.glb', 34],
  ['models/bannerTowerGreen.glb', 34],
  ['models/flagCheckers.glb', 15],
  ['models/flagTankco.glb', 19],
  ['models/lightPostLarge.glb', 24],
  ['models/radarEquipment.glb', 20],
  ['models/pitsOffice.glb', 8],
  ['models/raceCarOrange.glb', 106],
  ['models/raceCarGreen.glb', 106],
  ['audio/engine/flat12/idle.wav', 308],
  ['audio/engine/flat12/on-4000.wav', 140],
  ['audio/engine/flat12/on-5000.wav', 142],
  ['audio/engine/flat12/on-6000.wav', 141],
  ['audio/engine/flat12/on-7000.wav', 141],
  ['audio/engine/flat12/on-8000.wav', 142],
  ['audio/engine/flat12/on-9000.wav', 141],
  ['audio/engine/flat12/on-10000.wav', 141],
  ['audio/engine/flat12/on-11000.wav', 141],
  ['audio/engine/flat12/on-12000.wav', 141],
  ['audio/skid.ogg', 43],
]

/**
 * Hämtar filerna och rapporterar andelen hämtat, 0–1. En fil som inte går att hämta räknas som
 * klar; spelet klarar sig utan den och säger själv till.
 */
export async function preload(
  files: readonly (readonly [string, number])[],
  base: string,
  progress: (part: number) => void,
): Promise<void> {
  const total = files.reduce((sum, [, size]) => sum + size, 0)
  let done = 0
  await Promise.all(
    files.map(async ([file, size]) => {
      try {
        const response = await fetch(base + file)
        if (!response.ok) throw new Error(`HTTP ${response.status}`)
        await response.arrayBuffer()
      } catch (error) {
        console.warn(`Kunde inte förladda ${file}`, error)
      }
      done += size
      progress(done / total)
    }),
  )
}
