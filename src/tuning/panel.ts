// Reglagepanel för att prova fram körkänslan. Laddas bara i utvecklingsläget.
import { GUI } from 'three/addons/libs/lil-gui.module.min.js'
import type { DriftStyle } from '../car.ts'
import { affects, apply, changes, describe, PARAMS, syncGears, TAP_PRESETS, withPreset } from './params.ts'
import { type Lab, parseLab, type Slot } from './store.ts'
import './panel.css'

const KEY = 'theCarGame.lab'

export interface Readout {
  speed: number // m/s
  slide: number // radianer
  charge: number // 0–1
  style: DriftStyle
}

export interface TuningPanel {
  toggle(): void
  /** Växlar mellan uppsättning A och B. */
  compare(): void
  /** Sant när något skiljer från spelets standard på ett sätt som märks i körsättet. */
  modified(style: DriftStyle): boolean
  update(readout: Readout): void
}

export function createTuningPanel(): TuningPanel {
  const lab: Lab = parseLab(localStorage.getItem(KEY))
  apply(lab[lab.active])

  const gui = new GUI({ title: 'Labb (T döljer)', width: 340 })
  gui.domElement.classList.add('lab')
  const meter = document.createElement('div')
  meter.id = 'lab-meter'
  document.body.append(meter)

  const save = (): void => {
    lab[lab.active] = changes()
    try {
      localStorage.setItem(KEY, JSON.stringify(lab))
    } catch (error) {
      console.warn('Kunde inte spara labbvärdena', error)
    }
  }
  const refresh = (): void => {
    for (const controller of gui.controllersRecursive()) controller.updateDisplay()
  }
  const load = (values: Lab['A']): void => {
    apply(values)
    refresh()
    save()
  }
  // Annars styr piltangenterna och mellanslag reglaget i stället för bilen.
  const release = (): void => (document.activeElement as HTMLElement | null)?.blur()

  const choice = { slot: lab.active as Slot, name: '', profile: '' }
  const switchTo = (slot: Slot): void => {
    save()
    lab.active = choice.slot = slot
    load(lab[slot])
  }
  const top = {
    copyOther: (): void => {
      lab[lab.active === 'A' ? 'B' : 'A'] = changes()
      save()
    },
    reset: (): void => load({}),
    copy: (): void => {
      const text = describe(changes())
      console.info(text)
      navigator.clipboard.writeText(text).catch((error) => console.warn('Kunde inte kopiera, se konsolen', error))
    },
  }
  gui.add(choice, 'slot', ['A', 'B']).name('Uppsättning (B / X)').onChange(switchTo)
  gui.add(top, 'copyOther').name('Kopiera till den andra')
  gui.add(top, 'reset').name('Återställ till standard')
  gui.add(top, 'copy').name('Kopiera ändringarna som text')

  const presets = gui.addFolder('Bromsnudd: färdiga lägen')
  for (const name of Object.keys(TAP_PRESETS)) {
    presets.add({ [name]: () => (load(withPreset(changes(), name)), release()) }, name)
  }

  const saved = gui.addFolder('Profiler').close()
  let picker: { destroy(): void } | null = null
  const listProfiles = (): void => {
    picker?.destroy() // listan byggs om när profiler läggs till eller tas bort
    picker = saved
      .add(choice, 'profile', Object.keys(lab.profiles))
      .name('Ladda')
      .onChange((name: string) => load(lab.profiles[name]))
  }
  saved.add(choice, 'name').name('Namn')
  saved
    .add(
      {
        store: (): void => {
          const name = choice.name.trim()
          if (!name) return
          lab.profiles[name] = changes()
          choice.profile = name
          save()
          listProfiles()
        },
      },
      'store',
    )
    .name('Spara profil')
  saved
    .add(
      {
        remove: (): void => {
          delete lab.profiles[choice.profile]
          choice.profile = ''
          save()
          listProfiles()
        },
      },
      'remove',
    )
    .name('Ta bort vald profil')
  listProfiles()

  const folders = new Map<string, GUI>()
  for (const param of PARAMS) {
    let folder = folders.get(param.group)
    if (!folder) {
      folder = gui.addFolder(param.group)
      if (folders.size > 0) folder.close() // den första är öppen från början
      folders.set(param.group, folder)
    }
    folder
      .add(param.target, param.key, param.min, param.max, param.step)
      .name(param.label)
      .onChange(() => {
        syncGears()
        save()
      })
      .onFinishChange(release)
  }

  let visible = false
  gui.hide()

  return {
    toggle() {
      visible = !visible
      gui.show(visible)
      release()
    },
    compare: () => {
      switchTo(lab.active === 'A' ? 'B' : 'A')
      refresh()
    },
    modified: (style) => affects(changes(), style),
    update({ speed, slide, charge, style }) {
      const count = Object.keys(changes()).length
      meter.hidden = !visible && count === 0
      if (meter.hidden) return
      const degrees = Math.round((slide * 180) / Math.PI)
      const note = count ? ` · ${count} ändrade${affects(changes(), style) ? ', rekord sparas inte' : ''}` : ''
      meter.textContent = `Labb ${lab.active} · ${Math.round(Math.abs(speed) * 3.6)} km/h · sladd ${degrees}° · skjuts ${Math.round(charge * 100)} %${note}`
    },
  }
}
