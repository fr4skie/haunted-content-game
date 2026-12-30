import {
  InstancedMesh,
  Light,
  Mesh,
  MeshLambertMaterial,
  MeshPhongMaterial,
  MeshStandardMaterial,
  Texture,
  type Object3D,
} from 'three'
import { AudioEngine } from '../audio/audio'
import { getMission, type MapId } from '../config/maps'
import { Emitter } from '../core/emitter'
import { Input } from '../core/input'
import type { Settings } from '../core/save'
import type { Ghost } from '../ghosts/ghost'
import {
  CorridorStalker,
  EchoingWhisper,
  ForestStalker,
  Kuntilanak,
  LawangPocong,
  NoniBelanda,
  Leluhur,
  LostSpirit,
  Pastor,
  Pocong,
  ShadowFigure,
  WhisperingEntity,
} from '../ghosts/roster'
import type { MissionResult } from '../systems/score'
import { buildCemetery } from '../world/cemetery'
import { buildLawangSewu } from '../world/lawangSewu'
import { buildTrunyan } from '../world/trunyan'
import type { World } from '../world/types'
import type { HudState, Notice } from './hud'
import { Session } from './session'
import { Stage } from './stage'

export type EngineMode = 'menu' | 'playing' | 'inventory' | 'paused' | 'results'

export interface EngineEvents {
  hud: HudState
  mode: EngineMode
  notice: Notice
  caption: string
  result: MissionResult
}

interface Level {
  /** Map whose mission data matches this world and these ghosts. */
  contentId: MapId
  build(): World
  ghosts(): Ghost[]
}

const CEMETERY: Level = {
  contentId: 'jeruk-purut',
  build: buildCemetery,
  ghosts: () => [new Pastor(), new Pocong(), new Kuntilanak(), new ShadowFigure()],
}

const TRUNYAN: Level = {
  contentId: 'trunyan',
  build: buildTrunyan,
  ghosts: () => [new Leluhur(), new LostSpirit(), new WhisperingEntity(), new ForestStalker()],
}

const LAWANG_SEWU: Level = {
  contentId: 'lawang-sewu',
  build: buildLawangSewu,
  ghosts: () => [new NoniBelanda(), new LawangPocong(), new CorridorStalker(), new EchoingWhisper()],
}

/** Every map needs an entry. */
const LEVELS: Record<MapId, Level> = {
  'jeruk-purut': CEMETERY,
  trunyan: TRUNYAN,
  'lawang-sewu': LAWANG_SEWU,
}

/** The menu camera path is laid out for this map. */
const MENU_MAP: MapId = 'jeruk-purut'

/** Frees GPU memory held by a world or ghost that is being replaced. */
function disposeTree(root: Object3D) {
  root.traverse((object) => {
    if (object instanceof Light || object instanceof InstancedMesh) object.dispose()
    const { geometry, material } = object as Partial<Mesh>
    geometry?.dispose()
    for (const m of [material].flat()) {
      if (!m) continue
      for (const value of Object.values(m)) {
        if (value instanceof Texture) value.dispose()
      }
      m.dispose()
    }
  })
}

/**
 * Turns shadows on for lit meshes. Ghosts only receive: a faded ghost that still
 * cast a shadow would give away its position.
 */
function enableShadows(root: Object3D, cast: boolean) {
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return
    const materials = [object.material].flat()
    const lit = materials.every(
      (m) =>
        m instanceof MeshLambertMaterial ||
        m instanceof MeshStandardMaterial ||
        m instanceof MeshPhongMaterial,
    )
    if (!lit) return
    object.receiveShadow = true
    object.castShadow = cast && materials.every((m) => !m.transparent)
  })
}

/** Owns the frame loop and switches between the menu scene and a mission. */
export class Engine {
  readonly events = new Emitter<EngineEvents>()
  readonly audio = new AudioEngine()
  private stage: Stage
  private input: Input
  private level: Level
  private world: World
  private ghosts: Ghost[]
  private session: Session | null = null
  private mode: EngineMode = 'menu'
  private mapId: MapId = MENU_MAP
  private frame = 0
  private last = 0
  private time = 0
  private hudIn = 0
  private fps = 60
  private menuFigure = 0
  private abort = new AbortController()

  constructor(canvas: HTMLCanvasElement, private settings: Settings) {
    this.stage = new Stage(canvas, settings)
    this.input = new Input(canvas)
    this.level = LEVELS[MENU_MAP]
    this.world = this.level.build()
    this.ghosts = this.level.ghosts()
    this.addToScene()
    this.audio.setVolumes(settings)

    const opts = { signal: this.abort.signal }
    window.addEventListener('resize', this.onResize, opts)
    window.addEventListener('blur', () => this.pause(), opts)
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden) this.pause()
      },
      opts,
    )
    this.input.events.on('action', (action) => {
      if (this.mode === 'inventory') {
        if (action === 'inventory' || action === 'pause') this.closeInventory()
        return
      }
      if (this.mode !== 'playing') return
      if (action === 'pause') this.pause()
      else if (action === 'inventory') this.openInventory()
      else this.session?.handle(action)
    })
    this.input.events.on('zoom', (step) => {
      if (this.mode === 'playing') this.session?.changeZoom(step)
    })
    // Escape releases the pointer without a key event, so treat that as pause.
    this.input.events.on('lockLost', () => this.pause())

    this.showMenu()
    this.frame = requestAnimationFrame(this.tick)
  }

  private setMode(mode: EngineMode) {
    this.mode = mode
    this.input.enabled = mode === 'playing' || mode === 'inventory'
    this.input.reset()
    this.events.emit('mode', mode)
  }

  applySettings(settings: Settings) {
    this.settings = settings
    this.audio.setVolumes(settings)
    this.stage.applySettings(settings)
    if (this.mode !== 'playing') this.stage.render()
  }

  showMenu() {
    this.session = null
    this.loadLevel(MENU_MAP)
    this.world.reset()
    this.ghosts.forEach((g) => g.reset())
    this.stage.setNightVision(false)
    this.stage.setTorch(false)
    this.stage.setFov(50)
    this.setMode('menu')
    this.input.unlock()
    this.audio.setMode('menu', true)
  }

  /** Swaps world and ghosts. Does nothing when the map uses the loaded level. */
  private loadLevel(mapId: MapId) {
    const level = LEVELS[mapId]
    if (level === this.level) return
    const old = [this.world.group, ...this.ghosts.map((g) => g.model.root)]
    this.stage.scene.remove(...old)
    old.forEach(disposeTree)
    this.level = level
    this.world = level.build()
    this.ghosts = level.ghosts()
    this.menuFigure = 0
    this.addToScene()
  }

  private addToScene() {
    enableShadows(this.world.group, true)
    this.ghosts.forEach((g) => enableShadows(g.model.root, false))
    this.stage.scene.add(this.world.group, ...this.ghosts.map((g) => g.model.root))
  }

  startMission(mapId: MapId) {
    this.mapId = mapId
    this.loadLevel(mapId)
    this.session = new Session(
      mapId,
      getMission(this.level.contentId),
      this.world,
      this.ghosts,
      this.stage,
      this.audio,
      () => this.settings,
      {
        notice: (n) => this.events.emit('notice', n),
        caption: (c) => this.events.emit('caption', c),
        end: (result) => {
          // Mode first: releasing the pointer must not open the pause menu.
          this.setMode('results')
          this.input.unlock()
          this.audio.setMode('results', false)
          this.events.emit('result', result)
        },
      },
    )
    this.audio.setMode('explore', true)
    this.setMode('playing')
    this.events.emit('hud', this.session.snapshot(this.fps))
    this.input.lock()
  }

  restart() {
    this.startMission(this.mapId)
  }

  pause() {
    if (this.mode !== 'playing') return
    this.setMode('paused')
    this.input.unlock()
    this.audio.setMode('none', false)
  }

  resume() {
    if (this.mode !== 'paused') return
    this.audio.setMode('explore', true)
    this.setMode('playing')
    this.input.lock()
  }

  private openInventory() {
    this.setMode('inventory')
    this.input.unlock()
    this.audio.ui('select')
    this.pushHud()
  }

  closeInventory() {
    if (this.mode !== 'inventory') return
    this.audio.ui('back')
    this.setMode('playing')
    this.input.lock()
  }

  /** Returns a message when the item cannot be used. */
  useItem(index: number) {
    const problem = this.session?.useItem(index) ?? null
    this.pushHud()
    return problem
  }

  private pushHud() {
    if (this.session) this.events.emit('hud', this.session.snapshot(this.fps))
  }

  private onResize = () => {
    this.stage.resize()
    this.stage.render()
  }

  private tick = (now: number) => {
    this.frame = requestAnimationFrame(this.tick)
    const raw = this.last ? (now - this.last) / 1000 : 0.016
    this.last = now
    // Long stalls must not let a ghost cross the map in one step.
    const dt = Math.min(raw, 0.05)
    if (raw > 0) this.fps += (1 / raw - this.fps) * 0.05

    if (this.mode === 'playing' && this.session) {
      this.time += dt
      this.world.update(dt, this.time)
      this.session.update(dt, this.time, this.input.takeLook(), this.input.move())
      this.stage.render()
      this.hudIn -= dt
      if (this.hudIn <= 0 && this.mode === 'playing') {
        this.hudIn = 1 / 12
        this.pushHud()
      }
    } else if (this.mode === 'menu') {
      this.time += dt
      this.world.update(dt, this.time)
      this.updateMenuScene(dt)
      this.audio.update(dt)
      this.stage.render()
    } else {
      // Paused screens keep the last frame, which spares integrated GPUs.
      this.audio.update(dt)
    }
  }

  /** Slow drift near the entrance, with a figure that comes and goes. */
  private updateMenuScene(dt: number) {
    const { camera } = this.stage
    const t = this.settings.reducedMotion ? 0 : this.time
    camera.position.set(
      Math.sin(t * 0.09) * 0.7,
      1.95 + Math.sin(t * 0.13) * 0.12,
      34.5 + Math.cos(t * 0.07) * 0.8,
    )
    camera.lookAt(-4.6 + Math.sin(t * 0.06) * 0.5, 2.5, 8)
    this.stage.updateViewModel(dt, { visible: false, raised: false, recording: false, bob: 0 })

    const figure = this.ghosts.find((g) => g.def.id === 'pastor')
    if (!figure) return
    this.menuFigure = (this.menuFigure + dt) % 24
    const k = this.menuFigure
    const alpha = k < 5 ? 0 : k < 8 ? (k - 5) / 3 : k < 19 ? 1 : k < 21 ? 1 - (k - 19) / 2 : 0
    figure.model.setOpacity(alpha)
    figure.model.root.position.set(1.1, this.world.height(1.1, 21), 21)
    figure.model.root.rotation.set(0, 0.05, 0)
  }

  dispose() {
    cancelAnimationFrame(this.frame)
    this.abort.abort()
    this.input.dispose()
    this.audio.dispose()
    const roots = [this.world.group, ...this.ghosts.map((g) => g.model.root)]
    this.stage.scene.remove(...roots)
    roots.forEach(disposeTree)
    this.stage.dispose()
    this.events.clear()
  }
}
