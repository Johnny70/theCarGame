// Alla värden som påverkar körkänslan. Skruva här.
export const PHYSICS_STEP = 1 / 60
export const GRAVITY = 20 // mer än verklig gravitation ger snabbare, tyngre arkadkänsla

export const CAR_SCALE = 3
export const ROAD_SCALE = 20 // även vägens bredd i meter

export const CAR = {
  mass: 150,
  engineForce: 1400, // per bakhjul
  reverseForce: 500,
  topSpeed: 55, // m/s, ca 200 km/h
  reverseTopSpeed: 12,
  brakeImpulse: 16, // per hjul och fysiksteg
  rollingBrake: 0.6, // motorbroms när inget trycks ned
  steerLow: 0.55, // radianer vid stillastående
  steerHigh: 0.13, // radianer vid toppfart
  steerSpeed: 3.5, // hur fort ratten vrids, radianer/s
  grip: 2.6,
  handbrakeRearGrip: 1.1,
  sideStiffness: 1,
  downforce: 0.25, // nedåtkraft per m/s och kg
  suspensionRest: 0.35,
  suspensionStiffness: 30,
  suspensionCompression: 3.5,
  suspensionRelaxation: 5.5,
}

export const ENGINE = {
  topSpeed: CAR.topSpeed,
  gearTops: [11, 19, 27, 36, 45, CAR.topSpeed], // m/s där varje växel tar slut; korta låga växlar
  idleRpm: 0.2, // varvtal anges 0–1
  shiftRpm: 0.5, // varvtal direkt efter uppväxling
  flare: 0.1, // så mycket varvar motorn upp direkt när gasen trycks ned
  coastDrop: 0.05, // och sjunker när den släpps
  revRise: 9, // hur snabbt varvtalet följer efter uppåt, per sekund
  revFall: 5, // och nedåt
  blip: 0.18, // gasstöten vid nedväxling
  stillSpeed: 0.5, // m/s; långsammare än så räknas som stillastående
  stopDelay: 1.5, // sekunder stillastående innan motorn stängs av
}

export const ENGINE_SOUND = {
  points: [1500, 2500, 3500, 4500, 5500, 6500, 7500, 8500], // varvtal med en slinga var i public/audio/engine
  redlineRpm: 8700, // så högt låter motorn vid varvtal 1
  offLoadGain: 4, // förstärker motorbromsen, som simuleringen gör mycket svag
  shiftCut: 0.09, // sekunder utan gas vid uppväxling
}
export const ENGINE_FX = {
  bassHz: 180,
  bassGain: 5, // dB
  drive: 1.6, // mjuk mättnad som ger tryck
  echoSeconds: 0.35,
  echoVolume: 0.18,
  popMinRpm: 0.6, // under detta varvtal knallar det inte
  popVolume: 0.5,
}
export const ENGINE_SOUNDS = [
  { name: 'V10', folder: 'v10', idleRpm: 898 },
  { name: 'V8', folder: 'v8', idleRpm: 1051 },
]

export const SOUND = {
  volume: 0.6,
  engineVolume: 1.6, // med gas
  engineCoastVolume: 0.8, // tomgång och släppt gas
  skidVolume: 0.6,
  windVolume: 0.3,
  skidStart: 3, // m/s sidledes innan däcken börjar skrika
  skidFull: 14,
}

export const BARRIER = {
  friction: 0.05, // lågt så att bilen glider längs sargen i stället för att hugga tag
  impactLossPerSpeed: 0.015, // andel fart som försvinner per m/s rakt in i sargen
  maxImpactLoss: 0.45,
  scrapeDrag: 0.5, // fartförlust per sekund medan man skrapar
  contactDistance: 0.05,
}

export const RACE = {
  countdownSeconds: 3, // snabb omstart med R
  introCountdownSeconds: 5, // start från menyn, medan kameran snurrar runt bilen
  startSetback: 4, // meter bakom startlinjen
}


export const CAMERA = {
  distance: 8, // bakom bilen under körning
  height: 3.5,
  lookAhead: 4,
  settleSeconds: 0.8, // så länge står kameran stilla bakom bilen före "kör"
  menuDistance: 6,
  menuHeight: 2,
  menuTurnSpeed: 0.25, // radianer per sekund runt bilen i menyn
  introDistance: 5, // närmast, halvvägs runt
  introHeight: 2,
}

export const MUSIC = {
  menuVolume: 0.9, // 0–1
  raceVolume: 0.9, // ungefär lika stark som motorn vid full gas
}

export const EXPLOSION = {
  minImpact: 8, // m/s in i slutväggen för att det ska smälla
  lift: 14, // m/s som bilen kastas upp
  spin: 6, // radianer per sekund
  seconds: 2,
  debris: 90,
}

export const START_BOOST = {
  fullReaction: 0.18, // sekunder; så snabbt eller snabbare ger 100 %
  zeroReaction: 0.55, // så sent ger ingen boost
  acceleration: 12, // extra m/s² vid 100 %
  seconds: 1.2,
  revRpm: 0.85, // varvtal när man gasar på stället före start
}
