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
  gears: 6,
  idleRpm: 0.2, // varvtal anges 0–1
  shiftRpm: 0.6, // varvtal direkt efter uppväxling
  stillSpeed: 0.5, // m/s; långsammare än så räknas som stillastående
  stopDelay: 1.5, // sekunder stillastående innan motorn stängs av
}

export const SOUND = {
  volume: 0.6,
  engineIdleVolume: 0.45,
  engineThrottleVolume: 0.8,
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
