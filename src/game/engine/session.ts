import { Vector3 } from 'three'
import type { AudioEngine } from '../audio/audio'
import type { CommentTag } from '../config/comments'
import { ITEMS } from '../config/items'
import type { MapId, MissionDef } from '../config/maps'
import { BATTERY, CAMERA, PLAYER } from '../config/tuning'
import type { Action } from '../core/input'
import { angleDelta, clamp, damp } from '../core/math'
import type { Settings } from '../core/save'
import type { Ghost } from '../ghosts/ghost'
import { TABOO, type AdatContext, type TabooZone } from '../ghosts/roster'
import { Inventory } from '../systems/inventory'
import { Livestream } from '../systems/livestream'
import { Mission, type MissionStatus } from '../systems/mission'
import { Recorder, type Evidence } from '../systems/recorder'
import { scoreMission, type MissionResult } from '../systems/score'
import type { Sanctuary } from '../world/trunyan'
import type { Interactable, World } from '../world/types'
import type { HudState, Notice } from './hud'
import { Player, type MoveIntent } from './player'
import type { Stage } from './stage'

export interface SessionEvents {
  notice(n: Notice): void
  caption(text: string): void
  end(result: MissionResult): void
}

const EXCITEMENT: Record<string, number> = {
  Appear: 0.4,
  Observe: 0.45,
  Approach: 0.62,
  Warn: 0.88,
  Chase: 1,
  Attack: 1,
  Search: 0.58,
}

/** One mission run: wires the player, camera, ghosts and scoring together. */
export class Session {
  readonly player: Player
  readonly inventory = new Inventory()
  readonly mission: Mission
  readonly stream = new Livestream()
  private recorder: Recorder
  private raised = false
  private zoom = 1
  private zoomGoal = 1
  private nightVision = false
  private torch = false
  private tension = 0
  private danger = false
  private shake = 0
  private aroma: number | null = null
  private sheltered = false
  private focused: Interactable | null = null
  private ended = false
  private hintsDone = new Set<string>()
  private hintUntil = { inventory: 0, chase: 0 }
  private soundIn: Record<string, number>
  private tabooLevel = 0
  private tabooCalm = 0
  private tabooGrace = 0
  private inCage = false
  private tabooTold = false
  private dock = { x: 0, z: 0 }
  private eye = new Vector3()
  private forward = new Vector3()

  constructor(
    private mapId: MapId,
    private def: MissionDef,
    private world: World,
    private ghosts: Ghost[],
    private stage: Stage,
    private audio: AudioEngine,
    private settings: () => Settings,
    private events: SessionEvents,
  ) {
    this.mission = new Mission(def)
    this.soundIn = Object.fromEntries(def.ambientSounds.map((s) => [s.id, s.delay]))
    this.player = new Player(world.spawn, world, (surface, running) =>
      audio.footstep(surface, running),
    )
    this.recorder = new Recorder(this.onEvidence, (name, reason) =>
      events.notice({
        tone: 'info',
        title: `Rekaman gagal: ${name}`,
        detail:
          reason === 'short'
            ? 'Terlalu singkat. Tahan bidikan lebih lama.'
            : 'Gambarnya terhalang atau terlalu gelap.',
      }),
    )
    world.reset()
    ghosts.forEach((g) => g.reset(def.ghostStartDelay[g.def.id]))
    stage.setNightVision(false)
    stage.setTorch(false)
    this.aroma = this.aromaHere()
    stage.setAroma(this.aroma)
    // Pemain tiba lewat dermaga, jadi titik awal dipakai sebagai sumber riak air.
    this.dock = { x: this.player.pos.x, z: this.player.pos.z }
    this.updateNature()
  }

  // Input ------------------------------------------------------------------

  handle(action: Action) {
    switch (action) {
      case 'camera':
        this.setRaised(!this.raised)
        break
      case 'record':
        if (!this.raised) this.setRaised(true)
        if (this.recorder.recording) {
          this.recorder.stop(this.mission.elapsed)
          this.audio.play('rec-stop')
        } else {
          this.recorder.start()
          this.audio.play('rec-start')
        }
        break
      case 'flashlight':
        if (!this.torch && this.player.battery <= 0) {
          this.denyEmptyBattery()
          break
        }
        this.torch = !this.torch
        this.hintsDone.add('torch')
        this.stage.setTorch(this.torch)
        this.audio.play('torch')
        break
      case 'nightVision':
        if (!this.raised) break
        if (!this.nightVision && this.player.battery <= 0) {
          this.denyEmptyBattery()
          break
        }
        this.nightVision = !this.nightVision
        this.stage.setNightVision(this.nightVision)
        this.audio.play('interference')
        break
      case 'interact':
        this.interact()
        break
      default:
        break
    }
  }

  changeZoom(step: number) {
    if (!this.raised) return
    const next = clamp(this.zoomGoal + step * 0.5, CAMERA.zoomMin, CAMERA.zoomMax)
    if (next !== this.zoomGoal) this.audio.play('zoom')
    this.zoomGoal = next
  }

  private setRaised(raised: boolean) {
    this.raised = raised
    this.audio.play(raised ? 'camera-up' : 'camera-down')
    if (raised) {
      this.hintsDone.add('raise')
      return
    }
    if (this.recorder.recording) {
      this.recorder.stop(this.mission.elapsed)
      this.audio.play('rec-stop')
    }
    this.zoomGoal = 1
    if (this.nightVision) {
      this.nightVision = false
      this.stage.setNightVision(false)
    }
  }

  private denyEmptyBattery() {
    this.audio.play('denied')
    this.events.notice({
      tone: 'info',
      title: 'Baterai habis',
      detail: 'Pakai Baterai Cadangan dari inventory.',
    })
  }

  private interact() {
    const item = this.focused
    if (!item) return
    if (item.kind === 'extraction') {
      if (!this.inventory.has('gate-key')) {
        this.audio.play('denied')
        this.events.notice({
          tone: 'warning',
          title: 'Jalan keluar terkunci',
          detail: 'Cari kuncinya di area ini terlebih dahulu.',
        })
      } else if (this.mission.phase === 'extract') {
        this.audio.play('gate')
        this.finish('complete')
      } else {
        this.audio.play('denied')
        this.events.notice({
          tone: 'info',
          title: 'Belum bisa pulang',
          detail: this.def.extractionDenied,
        })
      }
      return
    }
    if (!item.item) return
    if (!this.inventory.add(item.item)) {
      this.audio.play('denied')
      this.events.notice({ tone: 'info', title: 'Inventory penuh' })
      return
    }
    item.taken = true
    const sacred = this.sacredZone()
    if (
      sacred &&
      item.item !== 'gate-key' &&
      !item.evidence &&
      Math.hypot(item.x - sacred.x, item.z - sacred.z) < TABOO.offeringRadius
    ) {
      this.breakTaboo('Kamu mengambil benda dari sekitar makam.')
    }
    if (item.object) item.object.visible = false
    this.audio.play('pickup')
    const def = ITEMS[item.item]
    if (item.evidence) {
      this.onEvidence(
        {
          id: item.id,
          name: def.name,
          kind: 'object',
          quality: 1,
          tier: 'Excellent',
          seconds: 0,
          atSec: this.mission.elapsed,
        },
        true,
      )
    } else {
      this.events.notice({ tone: 'info', title: def.name, detail: 'Masuk ke inventory' })
    }
    if (!this.hintUntil.inventory) this.hintUntil.inventory = this.mission.elapsed + 7
  }

  useItem(index: number): string | null {
    const result = this.inventory.use(index, {
      healthFull: this.player.health >= PLAYER.maxHealth,
      energyFull: this.player.energy >= PLAYER.maxEnergy,
      batteryFull: this.player.battery >= BATTERY.max,
    })
    if (result.ok) {
      this.player.restore(ITEMS[result.item].effect ?? {})
      this.audio.play('heal')
      return null
    }
    this.audio.play('denied')
    return {
      empty: 'Slot ini kosong.',
      'not-usable': 'Benda ini tidak bisa dipakai langsung.',
      'health-full': 'Health masih penuh.',
      'energy-full': 'Energy masih penuh.',
      'battery-full': 'Baterai masih penuh.',
    }[result.reason]
  }

  // Evidence ---------------------------------------------------------------

  private onEvidence = (raw: Evidence, final: boolean) => {
    // The mission data decides which ghost is the signature or audio-only one.
    const e: Evidence =
      raw.id === this.def.signatureGhost
        ? { ...raw, kind: 'signature' }
        : raw.id === this.def.audioGhost
          ? { ...raw, kind: 'audio' }
          : raw
    const wasExploring = this.mission.phase !== 'extract'
    const fresh = this.mission.addEvidence(e)
    this.hintsDone.add('record')
    if (final && e.kind === 'signature' && e.seconds >= CAMERA.bonusSec) {
      this.mission.bonusFootage = true
    }
    if (fresh) {
      this.audio.ui('success')
      this.stream.moment('evidence', e.kind === 'signature' ? 0.9 : 0.4)
      this.events.notice({
        tone: 'evidence',
        title: e.name,
        detail:
          e.kind === 'object'
            ? 'Bukti ditemukan'
            : 'Rekaman valid. Tahan terus untuk kualitas lebih baik.',
      })
      if (e.kind === 'signature' && wasExploring) {
        this.audio.ui('objective')
        this.events.notice({
          tone: 'objective',
          title: 'Objektif baru',
          detail: this.mission.objective,
        })
      }
    } else if (final && e.kind !== 'object') {
      this.events.notice({
        tone: 'evidence',
        title: `${e.name}: ${e.tier}`,
        detail: `Kualitas ${Math.round(e.quality * 100)}%, ${e.seconds.toFixed(1)} detik`,
      })
    }
  }

  // Frame ------------------------------------------------------------------

  update(dt: number, time: number, look: { x: number; y: number }, move: MoveIntent) {
    if (this.ended) return
    const { player, mission, stage } = this
    mission.elapsed += dt
    const calm = this.settings().reducedMotion

    this.zoom += (this.zoomGoal - this.zoom) * damp(9, dt)
    player.look(look.x, look.y, this.settings().sensitivity, this.zoom)
    player.update(dt, move)
    if (player.drainBattery(dt, { torch: this.torch, nightVision: this.nightVision })) {
      this.torch = false
      this.nightVision = false
      stage.setTorch(false)
      stage.setNightVision(false)
      this.denyEmptyBattery()
    }

    // Camera placement
    this.shake = Math.max(0, this.shake - dt * 1.8)
    const sway = calm ? 0 : 1
    const kick = this.shake * this.shake * 0.05 * sway
    const bobY = Math.abs(Math.sin(player.bob)) * 0.05 * sway
    this.eye.set(player.pos.x, player.pos.y + PLAYER.eyeHeight + bobY, player.pos.z)
    stage.camera.position.copy(this.eye)
    stage.camera.rotation.set(
      player.pitch + Math.sin(time * 31) * kick,
      player.yaw + Math.sin(time * 27) * kick,
      Math.sin(player.bob) * 0.005 * sway + Math.sin(time * 23) * kick,
    )
    const half = Math.tan((CAMERA.fov * Math.PI) / 360)
    stage.setFov((Math.atan(half / this.zoom) * 360) / Math.PI)
    stage.updateViewModel(dt, {
      visible: true,
      raised: this.raised,
      recording: this.recorder.recording,
      bob: player.bob,
    })
    stage.camera.updateMatrixWorld()
    stage.camera.getWorldDirection(this.forward)
    this.audio.setListener(this.eye, this.forward)

    this.updateGhosts(dt, time)
    this.recorder.update(dt, {
      camera: stage.camera,
      world: this.world,
      targets: [...this.ghosts.map((g) => g.evidence), ...this.world.anomalies],
      movement: player.movement,
      zoom: this.zoom,
      flashlight: this.torch,
      nightVision: this.nightVision,
      missionSec: mission.elapsed,
    })
    this.updateZones()
    this.updateTaboo(dt)
    this.updateNature()
    this.updateAroma(dt)
    this.updateAnomalySounds(dt)
    this.focused = this.findInteractable()
    if (player.travelled > 4) this.hintsDone.add('move')

    this.stream.update(dt, {
      tag: this.commentTag(),
      tension: this.tension,
      missionSec: mission.elapsed,
    })
    this.audio.update(dt, {
      tension: this.tension,
      heartbeat: player.health <= PLAYER.criticalHealth || this.danger,
      breathless: player.energy < PLAYER.lowEnergy,
    })
    if (mission.hasFailed()) this.finish('failed')
  }

  private updateGhosts(dt: number, time: number) {
    const { player, mission } = this
    const signature = this.ghosts.find((g) => g.def.id === this.def.signatureGhost)
    const ctx: AdatContext = {
      lit: this.torch || this.raised,
      tabooLevel: this.tabooLevel,
      hush: (seconds) => this.audio.hush(seconds),
      world: this.world,
      player: { x: player.pos.x, z: player.pos.z, yaw: player.yaw },
      signatureActive: !!signature && signature.state !== 'Hidden',
      signatureRecorded: mission.phase === 'extract',
      encounterStarted: mission.phase !== 'explore',
      missionSec: mission.elapsed,
      sound: (name, at, caption) => {
        this.audio.at(name, at)
        if (caption) this.events.caption(`${caption}, ${this.sideOf(at.x, at.z)}`)
      },
      strike: (ghost) => {
        player.hurtByGhost(ghost.def.damage)
        mission.hits++
        mission.captures++
        this.shake = 1
        this.audio.play('hit')
        this.audio.play('interference')
        this.stream.moment('hit', 0.35)
      },
    }
    let tension = 0
    let danger = false
    for (const ghost of this.ghosts) {
      const before = ghost.state
      // Pelanggaran mempercepat kemunculan semua entitas di map ini.
      if (this.tabooLevel && before === 'Hidden') {
        const timer = ghost as unknown as { cooldown: number }
        timer.cooldown -= dt * this.tabooLevel * 0.6
      }
      ghost.update(dt, time, ctx)
      if (before !== ghost.state) this.onGhostState(ghost)
      if (ghost.state === 'Hidden' || ghost.state === 'Disappear') continue
      const near = clamp(1.35 - ghost.distance(ctx) / 28)
      const weight = ghost.def.category === 'aggressive' ? 1 : 0.65
      tension = Math.max(tension, (EXCITEMENT[ghost.state] ?? 0) * near * weight)
      danger ||= ghost.hunting
    }
    this.tension += (tension - this.tension) * damp(tension > this.tension ? 4 : 0.7, dt)
    this.danger = danger
  }

  private onGhostState(ghost: Ghost) {
    if (ghost.def.id === 'leluhur' && ghost.state === 'Appear' && !this.hintsDone.has('guard')) {
      this.hintsDone.add('guard')
      this.events.caption('Ia tidak bergerak selama kamu menyorotnya')
    }
    if (ghost.state === 'Appear') this.stream.moment('ghost', 0.18)
    if (ghost.state === 'Warn') this.stream.moment('warning', 0.1)
    if (ghost.state === 'Chase') {
      this.stream.moment('chase', 0.22)
      if (!this.hintsDone.has('chase')) this.hintUntil.chase = this.mission.elapsed + 8
      this.hintsDone.add('chase')
    }
  }

  private updateZones() {
    const zone = this.world.zones.find((z) => z.id === 'encounter')!
    const { x, z } = this.player.pos
    if (
      this.mission.phase === 'explore' &&
      Math.hypot(zone.x - x, zone.z - z) < zone.radius &&
      this.mission.startEncounter()
    ) {
      this.audio.ui('objective')
      this.events.notice({
        tone: 'warning',
        ...this.def.encounterNotice,
      })
    }
  }

  /** Hanya Map 02 (punya aroma Taru Menyan) yang memiliki area sakral. */
  private sacredZone(): TabooZone | null {
    if (!('aroma' in this.world)) return null
    const zone = this.world.zones.find((z) => z.id === 'encounter')
    return zone ? { x: zone.x, z: zone.z, radius: TABOO.cageRadius } : null
  }

  private updateTaboo(dt: number) {
    const sacred = this.sacredZone()
    if (!sacred) return
    this.tabooGrace -= dt
    if (this.tabooLevel) {
      this.tabooCalm -= dt
      if (this.tabooCalm <= 0) {
        this.tabooLevel--
        this.tabooCalm = TABOO.calmSec
        this.events.caption('Suasana perlahan kembali tenang')
      }
    }
    const d = Math.hypot(sacred.x - this.player.pos.x, sacred.z - this.player.pos.z)
    if (!this.tabooTold && d < TABOO.offeringRadius + 4) {
      this.tabooTold = true
      this.events.notice({
        tone: 'info',
        title: 'Pantangan makam',
        detail: 'Jaga jarak dari kurungan bambu dan jangan ambil apa pun di dekatnya.',
      })
    }
    // Harus keluar dulu sebelum pelanggaran zona bisa terhitung lagi.
    if (d > sacred.radius + 1.5) this.inCage = false
    else if (d < sacred.radius && !this.inCage && this.tabooGrace <= 0) {
      this.inCage = true
      this.breakTaboo('Kamu terlalu dekat dengan kurungan bambu sakral.')
    }
  }

  private breakTaboo(detail: string) {
    this.tabooLevel = Math.min(TABOO.maxLevel, this.tabooLevel + 1)
    this.tabooCalm = TABOO.calmSec
    this.tabooGrace = TABOO.graceSec
    this.shake = 0.6
    this.audio.hush(2.5)
    this.stream.moment('warning', 0.2)
    this.events.notice({
      tone: 'warning',
      title: `Pantangan dilanggar (${this.tabooLevel}/${TABOO.maxLevel})`,
      detail,
    })
    if (this.mission.phase === 'explore' && this.mission.startEncounter()) {
      this.audio.ui('objective')
      this.events.notice({ tone: 'warning', ...this.def.encounterNotice })
    }
  }

  private updateNature() {
    if (!('aroma' in this.world)) return this.audio.nature(null)
    const d = Math.hypot(this.player.pos.x - this.dock.x, this.player.pos.z - this.dock.z)
    this.audio.nature(clamp(1 - d / 35, 0.12, 1))
  }

  private aromaHere() {
    if (!('aroma' in this.world)) return null
    return (this.world as World & Sanctuary).aroma(this.player.pos.x, this.player.pos.z)
  }

  private updateAroma(dt: number) {
    const target = this.aromaHere()
    if (target === null || this.aroma === null) return
    this.aroma += (target - this.aroma) * damp(1.5, dt)
    this.stage.setAroma(this.aroma)
    // Dua ambang berbeda agar teks tidak berulang di batas area.
    if (!this.sheltered && this.aroma > 0.75) {
      this.sheltered = true
      this.events.caption('Aroma harum Taru Menyan, napas terasa lega')
    } else if (this.sheltered && this.aroma < 0.25) {
      this.sheltered = false
      this.events.caption('Aroma memudar, udara terasa berat')
    }
  }

  private updateAnomalySounds(dt: number) {
    if (this.audio.hushed) return
    for (const { id, sound, every, range, caption } of this.def.ambientSounds) {
      this.soundIn[id] = (this.soundIn[id] ?? 0) - dt
      if (this.soundIn[id]! > 0) continue
      this.soundIn[id] = every
      const target = this.world.anomalies.find((a) => a.id === id)
      const at = new Vector3()
      if (!target?.locate(at)) continue
      if (Math.hypot(at.x - this.player.pos.x, at.z - this.player.pos.z) > range) continue
      this.audio.at(sound, at)
      if (caption && !this.mission.evidence.has(id)) {
        this.events.caption(`${caption}, ${this.sideOf(at.x, at.z)}`)
      }
    }
  }

  private findInteractable() {
    const { x, z } = this.player.pos
    const fx = -Math.sin(this.player.yaw)
    const fz = -Math.cos(this.player.yaw)
    let best: Interactable | null = null
    let bestD: number = PLAYER.interactRange
    for (const item of this.world.interactables) {
      if (item.taken) continue
      const dx = item.x - x
      const dz = item.z - z
      const d = Math.hypot(dx, dz)
      if (d > bestD) continue
      if (d > 0.9 && (dx * fx + dz * fz) / d < 0.6) continue
      best = item
      bestD = d
    }
    return best
  }

  private bearingTo(x: number, z: number) {
    const { pos, yaw } = this.player
    // Positive means the target is to the right.
    return -angleDelta(yaw, Math.atan2(pos.x - x, pos.z - z))
  }

  private sideOf(x: number, z: number) {
    const b = this.bearingTo(x, z)
    if (Math.abs(b) < 0.6) return 'di depan'
    if (Math.abs(b) > 2.4) return 'di belakang'
    return b > 0 ? 'di kanan' : 'di kiri'
  }

  private commentTag(): CommentTag {
    const active = this.ghosts.filter((g) => g.present)
    if (this.danger) return 'chase'
    if (active.length) return 'ghost'
    if (this.mission.phase === 'extract') return 'escape'
    const { x, z } = this.player.pos
    const dark = !this.torch && !this.nightVision && this.world.lampLight(x, z) < 0.2
    return dark && Math.random() < 0.5 ? 'dark' : 'idle'
  }

  private hint(): string | null {
    if (!this.settings().hints) return null
    const t = this.mission.elapsed
    if (t < this.hintUntil.chase) return '[Shift] lari. Putuskan pandangannya di balik pohon.'
    if (t < this.hintUntil.inventory) return '[I] membuka inventory.'
    if (!this.hintsDone.has('move')) return '[W A S D] bergerak. Gerakkan mouse untuk melihat.'
    if (!this.hintsDone.has('torch')) return '[F] menyalakan senter.'
    if (!this.hintsDone.has('raise')) return this.def.cameraHint
    if (!this.hintsDone.has('record')) {
      return this.raised
        ? '[Klik kiri] mulai dan berhenti merekam. [Scroll] zoom, [N] night vision.'
        : '[Klik kiri] langsung mengangkat kamera dan merekam.'
    }
    return null
  }

  private finish(status: MissionStatus) {
    if (this.ended) return
    this.recorder.stop(this.mission.elapsed)
    this.ended = true
    this.mission.phase = 'done'
    this.ghosts.forEach((g) => g.reset())
    this.stage.setNightVision(false)
    this.stage.setAroma(null)
    this.events.end(
      scoreMission(this.mapId, status, this.mission, this.stream, this.player.health),
    )
  }

  snapshot(fps: number): HudState {
    const { player, mission, stream, recorder } = this
    const zone = this.world.zones.find(
      (z) => z.id === (mission.phase === 'extract' ? 'extraction' : 'encounter'),
    )!
    const goal = mission.phase === 'extract' ? this.world.interactables.find((i) => i.kind === 'extraction')! : zone
    return {
      health: player.health,
      energy: player.energy,
      battery: player.battery,
      exhausted: player.exhausted,
      lowEnergy: player.energy < PLAYER.lowEnergy,
      critical: player.health <= PLAYER.criticalHealth,
      hits: mission.hits,
      danger: this.danger,
      phase: mission.phase,
      objective:
        mission.phase === 'extract' && !this.inventory.has('gate-key')
          ? 'Cari kunci jalan keluar'
          : mission.objective,
      sides: mission.sides,
      compass: {
        bearing: this.bearingTo(goal.x, goal.z),
        distance: Math.hypot(goal.x - player.pos.x, goal.z - player.pos.z),
        label: zone.name,
      },
      prompt: this.focused
        ? {
            text: this.focused.label,
            ready:
              this.focused.kind === 'item' ||
              (mission.phase === 'extract' && this.inventory.has('gate-key')),
          }
        : null,
      hint: this.hint(),
      camera: {
        raised: this.raised,
        recording: recorder.recording,
        clipSec: recorder.clipSec,
        zoom: this.zoom,
        nightVision: this.nightVision,
        stability: CAMERA.stability[player.movement],
        subject: recorder.subject,
      },
      torch: this.torch,
      stream: {
        viewers: Math.round(stream.viewers),
        likes: stream.likes,
        comments: stream.comments,
      },
      slots: this.inventory.slots.map((s) => (s ? { ...s } : null)),
      fps,
    }
  }
}
