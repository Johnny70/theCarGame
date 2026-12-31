// Alla värden som påverkar körkänslan. Skruva här.
export const PHYSICS_STEP = 1 / 60
export const GRAVITY = 20 // mer än verklig gravitation ger snabbare, tyngre arkadkänsla

export const CAR_SCALE = 3
export const GROUND_HALF = 8000 // meter från mitten till markens kant; Nürburgring når 5,5 km
export const ROAD_SCALE = 20 // även vägens bredd i meter

export const CAR = {
  mass: 150,
  engineForce: 2200, // per bakhjul
  reverseForce: 500,
  topSpeed: 78, // m/s, ca 280 km/h
  reverseTopSpeed: 12,
  brakeImpulse: 26, // per hjul och fysiksteg
  rollingBrake: 0.6, // motorbroms när inget trycks ned
  steerLow: 0.5, // radianer vid stillastående
  steerHigh: 0.085, // radianer vid toppfart
  steerSpeed: 2.2, // hur fort ratten vrids in, radianer/s; lägre ger mjukare svar
  steerReturn: 5, // och hur fort den går tillbaka mot mitten
  grip: 3.2,
  sideStiffness: 1,
  downforce: 0.25, // nedåtkraft per m/s och kg
  suspensionRest: 0.35,
  suspensionStiffness: 30,
  suspensionCompression: 3.5,
  suspensionRelaxation: 5.5,
}

export const ENGINE = {
  topSpeed: CAR.topSpeed,
  gearTops: [30, 47, 60, 70, CAR.topSpeed], // m/s; valda så att varje växel hinner sjunga i en dryg sekund
  idleRpm: 0.2, // varvtal anges 0–1
  gearSeconds: 1.9, // så länge varvar en växel med full gas; arkad, så det följer inte farten
  loadedMax: 0.83, // taket med hjulen i marken: strax under det röda, som en riktig förare kör
  cruiseMax: 0.72, // finns ingen växel kvar att lägga i planar varvet ut här, inte vid taket
  freeMax: 0.9, // och i luften, när motorn går obelastad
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
  offLoadGain: 4, // förstärker motorbromsen, som simuleringen gör mycket svag
  shiftCut: 0.09, // sekunder utan gas vid uppväxling
}

/** Varvtal i rpm från `from` till `to` i steg om `step`; en slinga var i public/audio/engine. */
const rpmSteps = (from: number, to: number, step: number): number[] =>
  Array.from({ length: (to - from) / step + 1 }, (_, i) => from + i * step)

// F1-ljudet (roarCore.ts) spelar slingor från en simulerad flat-12, uppskruvade.
export const ROAR = {
  loops: [3500, ...rpmSteps(4000, 12000, 1000)], // tomgången först; filer i engine/flat12
  topRpm: 15000, // så högt skruvas slingorna upp
  drive: 2.5, // mjuk klippning som ger surret
  outputGain: 0.89,
  volume: 0.9,
}

export const ROAR_ENGINES = [
  { id: 'dfv', pitch: 1 }, // V8-bilarna
  { id: 'flat12', pitch: 1.08 }, // Ferrarin, lite ljusare
] as const

// Simulerade motorer (tools/engine-audio). redlineRpm är så högt de låter vid spelets varvtal 1.
export const ENGINE_SOUNDS = [
  { id: 'v8', volume: 1, idleRpm: 696, redlineRpm: 6500, points: rpmSteps(1500, 6500, 1000) },
] as const

export type EngineId = (typeof ROAR_ENGINES)[number]['id'] | (typeof ENGINE_SOUNDS)[number]['id']

export const ENGINE_FX = {
  bassHz: 180,
  bassGain: 1, // dB
  drive: 1.6, // mjuk mättnad som ger tryck
  echoSeconds: 0.35,
  echoVolume: 0.18,
  popMinRpm: 0.55, // under detta varvtal knallar det inte
  popVolume: 1.5,
  // Själva smällen: en tryckstöt som studsar i avgasröret.
  popSeconds: 0.22,
  popCrackSeconds: 0.004, // den vassa fronten
  popBodySeconds: 0.035, // mullret efter
  popBodyHz: 1400, // över detta dämpas mullret
  popPipeSeconds: 0.0028, // en studs fram och tillbaka i röret, ger tonen kring 180 Hz
  popPipeFeedback: 0.72, // så mycket finns kvar efter varje studs
  popVariants: 6,
  popPitchSpread: 0.35,
  popDuck: 0.3, // så mycket av motorn hörs medan det smäller
  popsOnLift: 5, // så många knallar minst när gasen släpps, plus lika många vid högsta varv
  popsOnDownshift: 3,
  popsOnUpshift: 1,
  // Smällarna följer motorn: takt och ton räknas ur tändfrekvensen.
  firingsPerRev: 4, // V8, fyrtakt
  popGapMin: 20, // tändningar mellan två smällar, minst
  popGapMax: 90, // och mest
  popRevDrop: 0.05, // så stor andel faller varvet per smäll
}
export const SOUND = {
  volume: 0.6,
  engineVolume: 0.75, // med gas
  engineCoastVolume: 0.38, // tomgång och släppt gas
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
  startHeight: 0.015, // bilens viloläge på fjädrarna, så att den inte faller vid start
}


export const SPEED_FEEL = {
  extraFov: 14, // grader vidare synfält vid toppfart
  shake: 0.05, // meter kameraskakning vid toppfart
  from: 0.5, // andel av toppfarten där skakningen börjar
}
export const DASHBOARD = {
  liftView: 0.11, // så stor del av skärmhöjden lyfts bilden, så att brädan inte skymmer bilen
  lights: 10, // växlingsljus
  lightsFrom: 0.55, // varvtal då det första tänds
  lightsFull: 0.83, // samma som motorns tak under last // och då alla lyser
  fullG: 2, // så många g når pricken kanten vid
  needleSweep: 220, // grader mellan mätarens ändlägen
  wheelTurn: 100, // grader ratten vrids vid fullt utslag
}
// Däckvärmningen före start.
// Loopen på banan Loopen.
export const LOOP = {
  radius: 14, // meter
  width: 9, // vägbanans bredd i loopen
  shift: 10, // så långt i sidled den förflyttar sig, så att in- och utfart går fria
  minSpeed: 50, // m/s; långsammare kommer man inte runt
  catchWidth: 12, // meter från vägens mitt; hela vägen, så att den inte går att köra förbi
  catchHeight: 2,
  clearance: 55, // meter runt loopen utan kulisser, så att kameran ser den
  camera: { side: 38, height: 16, back: 8 },
}

// Slitaget på bilarnas lack. Styrkorna är 0–1; 0 ger blank och ny bil.
export const WEAR = {
  scratch: 0.45,
  grime: 0.5,
  scratches: 700,
  size: 512, // mönstrets upplösning
  tile: 0.7, // modellmått som mönstret täcker
  dirtHeight: 0.16, // under denna höjd på bilen samlas vägsmuts
}

export const TYRES = {
  limitSeconds: 6, // längre än så får det inte ta
  holdSeconds: 0.5, // så länge båda ska vara gröna för att bli klar i förtid
  rearSeconds: 1.8, // full gas från kall till kokt
  rearCooling: 0.2, // per sekund utan gas
  frontCooling: 0.1, // per sekund
  flickHeat: 0.13, // värme per rattviftning
  greenFrom: 0.62, // det gröna fältet, samma som i style.css
  greenTo: 0.85,
  bestGrip: 1.25,
  cookedGrip: 0.85,
}
// Kartsladden, ett valbart alternativ till bromssnudden och driften.
export const KART = {
  minSpeed: 10, // m/s
  minSteer: 0.3, // så mycket ratt väljer håll
  lateSeconds: 0.3, // så länge efter hoppet får hållet väljas
  angle: 0.4, // radianer, så snett står bilen
  turnMid: 0.8, // radianer/s med ratten rakt
  turnRange: 0.6, // så mycket ratten lägger till eller drar ifrån
  response: 9, // hur snabbt nosen vrids in, 1/s
  sideStiffness: 0.05,
  tightBonus: 0.6, // en snäv sladd laddar så mycket fortare
  levels: [0.7, 1.6, 2.8], // sekunder till blå, orange och lila
  boostSeconds: [0.6, 1.1, 1.8],
  acceleration: 22, // m/s²
  hopSeconds: 0.25,
  hopHeight: 0.35, // meter
}
export const SPARKS = {
  count: 80,
  size: 0.09, // meter
  seconds: 0.3,
  perSecond: 60, // per bakhjul
  colors: [0x3aa0ff, 0xff9a1f, 0xc25bff],
}
// Den analoga sändningens störningar. Mått i andel av bildens bredd eller höjd.
export const ANALOG = {
  skew: 0.022, // så långt överkanten drar iväg
  skewFrom: 0.86, // där det börjar, 1 = längst upp
  jitter: 0.0012, // radernas darr
  fringe: 0.0012, // färgsöm
  grain: 0.07, // brus
  band: 0.045, // ljusbandets styrka
  bandSeconds: 6, // en resa uppåt
  tearSeconds: 4.5, // mellan ryckningarna
}
export const SKID = {
  segments: 4000, // bitar innan de äldsta försvinner
  width: 0.7, // meter
  minLength: 0.25,
  maxLength: 5,
  lift: 0.02, // meter över marken, så att spåret inte flimrar mot asfalten
  opacity: 0.8,
  fromSlip: 1.5, // m/s i sidled; lägre än däckskriket, så att även vanliga svängar sätter gummi
}
export const SMOKE = {
  puffs: 90,
  seconds: 1.1,
  size: 2.2, // meter
  opacity: 0.55,
  perSecond: 30, // puffar per bakhjul
  launchSpeed: 14, // m/s; under det spinner hjulen loss med gasen i botten
  brakeMarks: 0.5, // så hårt bromsas det innan hjulen lämnar spår
  landingAirSeconds: 0.2, // så länge i luften för att landningen ska ryka
  landingPuffs: 5, // puffar per bakhjul vid landning
}
export const GAUGES = {
  cold: 0.2, // där temperaturmätarna vilar
  waterSeconds: 8, // hur trögt vattnet blir varmt
  oilSeconds: 20,
  coolingSpeed: 60, // m/s då fartvinden kyler som mest
  tankSeconds: 150, // så länge räcker tanken med full gas; bara till mätaren
}
export const CAMERA = {
  warmupAngle: 1.95, // radianer från nosen; snett bakifrån så att röken syns
  warmupDistance: 6.5,
  warmupHeight: 2.2,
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
  // Filer i public/music, spelas i slumpad ordning. Lägg till en ny låt här.
  tracks: ['full-speed-ahead.mp3', 'Green Light Go.mp3', 'Grand Prix Loop.mp3'],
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
  revRpm: 0.72, // varvtal när man gasar på stället före start
}

export const GAMEPAD = {
  stickDeadzone: 0.12, // glapp runt spakens mitt
  stickCurve: 1.5, // 1 = rak, högre = finare nära mitten
  triggerDeadzone: 0.05,
  menuStick: 0.6, // så långt spaken förs för att flytta i menyn
  menuRelease: 0.35, // och så nära mitten den ska tillbaka före nästa steg
}

export const PEDAL_PRESSED = 0.1 // så mycket gas räknas som att föraren gasar (start och motorljud)

// Arkadhjälp: så snett får bilen som mest stå mot färdriktningen, så att en sladd inte blir en snurr.
// Nudda bromsen i en sväng. Allt går att prova fram i labbet (T); 0/1 betyder av/på.
export const TAP_DRIFT = {
  // Start
  minSpeed: 8, // m/s; under det ingen sladd
  minSteer: 0.2, // så mycket ratt krävs
  tapSeconds: 0.35, // längre än så utan gas räknas som inbromsning
  waitSeconds: 0.6, // så länge väntar sladden på gasen
  // Slut
  needSteer: 1, // släppt ratt avslutar
  needGas: 1, // släppt gas avslutar
  maxSeconds: 0, // längsta sladd, 0 = ingen gräns
  // Beteende
  angle: 0.17, // radianer, ca 10°
  turnRate: 2.1, // radianer/s med fullt rattutslag; vanlig styrning ger ca 1,7
  steerControl: 1, // 1: ratten bestämmer hur snävt, 0: alltid lika snävt
  attack: 8, // hur snabbt nosen vrids in, 1/s
  release: 0, // sekunder att räta upp efteråt
  kick: 0, // extra vridning i starten, radianer/s
  sideStiffness: 0.05, // däckens sidgrepp under sladden
  speedChange: 0, // m/s² under sladden, minus bromsar
  exitBoost: 0, // m/s² efter sladden
  exitSeconds: 0.6,
  // Syns och hörs, påverkar inte körningen
  visualAngle: 0, // bilen ritas så här mycket snedare, radianer
  lean: 0, // karossen kränger utåt, radianer
  cameraSwing: 0, // kameran svänger ut så att sidan syns, radianer
  shake: 0, // kameraskakning i sladden, meter
  screech: 1, // så många gånger mer däckskrik
}

export const DRIFT = {
  maxAngle: 0.45, // radianer, ca 26°
  correction: 6, // hur bestämt bilen vrids tillbaka över gränsen, 1/s
  minSpeed: 8, // m/s; under det får bilen vridas fritt
  wallPause: 0.4, // sekunder utan drift efter att bilen nuddat sargen
  angle: 0.38, // radianer, ca 22°; så snett står bilen i en drift med fullt rattutslag
  turnRate: 1.5, // radianer/s; så fort svänger färdriktningen i en drift med fullt rattutslag
  response: 8, // hur snabbt nosen ställer in sig i driftvinkeln, 1/s
  sideStiffness: 0.05, // däcken släpper nästan i sidled, så att driften får bestämma
}

export const DRIFT_ASSIST = {
  strength: 0.9, // 0 = av, 1 = spelet följer vägen helt under sladden
  seconds: 0.4, // så långt fram, i körtid, siktar hjälpen
  minAhead: 10, // meter, i låg fart
  line: 4.5, // så långt i sidled, i meter, flyttar fullt rattutslag spåret
  maxTurn: 3, // radianer/s
}

// Enkel sladd: inga knappar. Bilen sladdar av sig själv när man gasar och vägen svänger,
// och ratten styr hur mycket.
export const AUTO_DRIFT = {
  minSpeed: 17, // m/s, ca 60 km/h
  steerIn: 0.55, // så mycket ratt startar sladden
  steerOut: 0.25, // under det tar den slut
  angle: 0.6, // radianer, ca 34°; en fullvuxen sladd
  base: 0.35, // andel av vinkeln när sladden börjar
  grow: 0.3, // så fort växer den av sig själv, andelar/s
  control: 1, // så mycket fortare eller långsammare med full ratt inåt eller utåt, andelar/s
  least: 0.1, // så liten kan man hålla den medan kurvan pågår
  dragFrom: 0.7, // större sladd än så kostar fart
  drag: 10, // m/s² vid fullvuxen sladd
  bend: 0.35, // radianer/s; svänger vägen fortare än så börjar sladden av sig själv
  turnRate: 1.2, // radianer/s utöver sladdhjälpen
  attack: 5, // hur mjukt den lägger sig, 1/s
  release: 0.35, // sekunder att räta upp
}

// Arkadkörning, efter idén i Kenneys Starter Kit Racing (MIT): ratten vrider bilen direkt och
// färdriktningen hinner ikapp strax efter. Däckfysiken är avstängd.
export const ARCADE = {
  turn: 2.3, // radianer/s med full ratt
  response: 18, // hur snabbt ratten slår igenom, 1/s
  fullTurnSpeed: 9, // m/s; under det svänger bilen mindre
  highSpeedCalm: 0.3, // andel mindre sväng i toppfart
  grip: 13, // hur snabbt färdriktningen följer nosen, 1/s. Lägre ger längre sladd
  slideGrip: 5, // samma med handbromsen intryckt
  slideTurn: 1.35, // så mycket snävare med handbromsen intryckt
  brake: 34, // m/s²
  coast: 7, // m/s² utan gas
}

export const DRIFT_BOOST = {
  angle: 0.15, // radianer; så snett måste bilen stå för att ladda
  minSeconds: 0.4, // kortare sladdar ger ingenting
  fullSeconds: 1.2, // så lång sladd ger full skjuts
  seconds: 1.5, // full skjuts varar så länge
  acceleration: 14, // m/s²
  crashImpact: 3, // en hårdare smäll än så tar bort laddningen
}

export const RIDE = {
  maxWheelRise: 0.006, // så långt får ett hjul gå upp i karossen, i modellens mått
  lean: 0.08, // andel av fysikens krängning som ritas; hela ger upp till 47° och hjul under vägen
}

// Den gemensamma topplistan (Supabase). Båda värdena är publika; tomt stänger av listan.
export const LEADERBOARD = {
  url: 'https://nkeuxgxgimcuxlqitmib.supabase.co',
  key: 'sb_publishable_dcNLF_HydCeqcnF-9aUs5A_LfDA1ZhR', // "Publishable key", aldrig den hemliga
}
