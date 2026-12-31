import { GHOSTS, type GhostDef } from '../config/ghosts'
import { angleDelta, pick } from '../core/math'
import { Ghost, type GhostContext } from './ghost'

/** Aggressive signature: watches, walks slowly, then runs. */
export class Pastor extends Ghost {
  private chaseLeft = 0
  private unseen = 0
  private lastSeen = { x: 0, z: 0 }
  private stride = 0
  private stepIn = 0
  /** Seconds until the hit lands, and until the attack ends. */
  protected strike: [number, number] = [0.55, 1.7]

  constructor(
    def: GhostDef = GHOSTS.pastor,
    private cues = {
      appear: 'Lonceng berdentang',
      warn: 'Lonceng berhenti. Geraman mendekat',
      attack: 'Jubah menyambar',
    },
  ) {
    super(def)
  }

  /** Always succeeds, so the encounter can never fail to start. */
  private spawn(ctx: GhostContext) {
    const { x: px, z: pz } = ctx.player
    const nearEncounter = ctx.world.zones.some(
      (z) => z.id === 'encounter' && Math.hypot(z.x - px, z.z - pz) < z.radius + 8,
    )
    const spots = ctx.world.spots.signature.map((s) => ({
      ...s,
      d: Math.hypot(s.x - px, s.z - pz),
      seen: ctx.world.sees(s.x, s.z, px, pz),
    }))
    const fair = spots.filter((s) => s.d >= 9 && s.d <= 24)
    const roaming = nearEncounter
      ? null
      : this.findSpot(ctx, 12, 17, () => (Math.random() - 0.5) * 2.4)
    const spot =
      roaming ??
      fair.find((s) => s.seen) ??
      fair[0] ??
      spots.sort((a, b) => b.d - a.d)[0]!
    this.place(spot.x, spot.z, ctx)
    this.enter('Appear')
    ctx.sound('bell', this.pos, this.cues.appear)
  }

  think(dt: number, ctx: GhostContext) {
    const { player } = ctx
    const d = this.distance(ctx)
    const sees = this.canSee(ctx)
    if (sees) this.lastSeen = { x: player.x, z: player.z }

    switch (this.state) {
      case 'Hidden':
        if (ctx.encounterStarted && this.cooldown <= 0) this.spawn(ctx)
        break
      case 'Appear':
        this.face(player.x, player.z, dt)
        if (this.stateSec > 1.6) this.enter('Observe')
        break
      case 'Observe':
        this.face(player.x, player.z, dt)
        if (this.stateSec > (ctx.signatureRecorded ? 1.5 : 4.5) || d < 5) {
          this.enter('Approach')
        }
        break
      case 'Approach':
        this.walk(player.x, player.z, this.def.walkSpeed, dt, ctx)
        this.footsteps(dt, 1.05, ctx)
        if (d < 4.5 || this.stateSec > (ctx.signatureRecorded ? 3 : 9)) {
          this.enter('Warn')
          ctx.sound('pastor-warn', this.pos, this.cues.warn)
        }
        break
      case 'Warn':
        this.face(player.x, player.z, dt, 9)
        if (this.stateSec > 1.5) {
          this.chaseLeft = this.def.chaseSec
          this.unseen = 0
          this.enter('Chase')
        }
        break
      case 'Chase': {
        this.chaseLeft -= dt
        this.unseen = sees ? 0 : this.unseen + dt
        const goal = sees ? player : this.lastSeen
        this.walk(goal.x, goal.z, this.def.chaseSpeed, dt, ctx)
        this.footsteps(dt, 0.4, ctx)
        if (this.chaseLeft <= 0) this.vanish(ctx, 9)
        else if (this.unseen > 2.8) this.enter('Search')
        else if (d < this.def.range && this.attackCooldown <= 0) {
          this.enter('Attack')
          ctx.sound('attack', this.pos, this.cues.attack)
        }
        break
      }
      case 'Attack': {
        this.face(player.x, player.z, dt, 9)
        const hit = !this.struck
        if (this.attackStep(ctx, ...this.strike)) {
          if (this.chaseLeft > 4) this.enter('Chase')
          else this.vanish(ctx, 9)
        } else if (hit && this.struck) {
          this.chaseLeft -= 4
        }
        break
      }
      case 'Search':
        this.walk(this.lastSeen.x, this.lastSeen.z, this.def.walkSpeed * 1.4, dt, ctx)
        this.footsteps(dt, 0.8, ctx)
        if (sees && d < 9 && this.chaseLeft > 3) this.enter('Chase')
        else if (this.stateSec > this.def.searchSec) this.vanish(ctx, 9)
        break
      case 'Disappear':
        break
    }
    if (this.state !== 'Hidden' && this.state !== 'Disappear' && d > 34) {
      this.vanish(ctx, 5)
    }
  }

  private footsteps(dt: number, every: number, ctx: GhostContext) {
    this.stepIn -= dt
    if (this.stepIn <= 0) {
      this.stepIn = every
      ctx.sound('drag', this.pos)
    }
  }

  protected animate(dt: number, time: number) {
    const { body, armL, armR } = this.model.parts
    const running = this.state === 'Chase'
    const moving = running || this.state === 'Approach' || this.state === 'Search'
    this.stride += dt * (running ? 10 : moving ? 3.6 : 0.8)
    const swing = Math.sin(this.stride) * (running ? 0.7 : moving ? 0.26 : 0.04)
    const reach = this.state === 'Attack' ? -1.7 : this.state === 'Warn' ? -0.7 : 0
    armL!.rotation.x = reach + swing
    armR!.rotation.x = reach - swing
    body!.rotation.z = Math.sin(this.stride) * (moving ? 0.045 : 0.012)
    this.model.root.rotation.x = running ? 0.2 : Math.sin(time * 0.9) * 0.012
    this.model.root.position.y += Math.abs(Math.sin(this.stride)) * (running ? 0.09 : 0.02)
  }
}

/** Aggressive minor ghost whose hops speed up as the chase goes on. */
export class Pocong extends Ghost {
  private hop = 0
  private unseen = 0
  private chaseLeft = 0
  private lastSeen = { x: 0, z: 0 }

  constructor(def: GhostDef = GHOSTS.pocong) {
    super(def)
  }

  think(dt: number, ctx: GhostContext) {
    const { player } = ctx
    const d = this.distance(ctx)
    const sees = this.canSee(ctx)
    if (sees) this.lastSeen = { x: player.x, z: player.z }
    const active = this.state !== 'Hidden' && this.state !== 'Disappear'
    if (active && (ctx.signatureActive || d > 32)) return this.vanish(ctx, 25)

    switch (this.state) {
      case 'Hidden':
        // The entrance stays safe so new players can learn the controls.
        if (this.cooldown <= 0 && !ctx.signatureActive && player.z < 30) {
          const spot = this.findSpot(ctx, 12, 17, () => (Math.random() - 0.5) * 3.6)
          if (!spot) {
            this.cooldown = 2
            break
          }
          this.place(spot.x, spot.z, ctx)
          this.enter('Appear')
          ctx.sound('hop', this.pos, 'Sesuatu melompat di tanah')
        }
        break
      case 'Appear':
        this.face(player.x, player.z, dt)
        if (this.stateSec > 1.5) this.enter('Observe')
        break
      case 'Observe':
        this.face(player.x, player.z, dt)
        if (d < 9 || this.stateSec > 7) {
          this.enter('Warn')
          ctx.sound('rustle', this.pos, 'Kain bergesek, makin cepat')
        }
        break
      case 'Warn':
        this.face(player.x, player.z, dt, 9)
        if (this.stateSec > 1.3) {
          this.chaseLeft = this.def.chaseSec
          this.unseen = 0
          this.enter('Chase')
        }
        break
      case 'Chase': {
        this.chaseLeft -= dt
        this.unseen = sees ? 0 : this.unseen + dt
        const ramp = Math.min(1, (this.def.chaseSec - this.chaseLeft) / 5)
        const speed = this.def.walkSpeed + (this.def.chaseSpeed - this.def.walkSpeed) * ramp
        const goal = sees ? player : this.lastSeen
        this.advance(dt, 1.6 + ramp * 0.9, ctx)
        // All forward motion happens in the air.
        const air = Math.sin((this.hop % 1) * Math.PI)
        this.walk(goal.x, goal.z, speed * air * 1.57, dt, ctx)
        if (this.chaseLeft <= 0) this.vanish(ctx, 30)
        else if (this.unseen > 2.5) this.enter('Search')
        else if (d < this.def.range && this.attackCooldown <= 0) {
          this.enter('Attack')
          ctx.sound('attack', this.pos, 'Kain kafan menghantam')
        }
        break
      }
      case 'Attack':
        this.face(player.x, player.z, dt, 9)
        if (this.attackStep(ctx, 0.5, 1.6)) {
          if (this.chaseLeft > 3) this.enter('Chase')
          else this.vanish(ctx, 30)
        }
        break
      case 'Search':
        this.advance(dt, 1.1, ctx)
        this.walk(this.lastSeen.x, this.lastSeen.z, this.def.walkSpeed, dt, ctx)
        if (sees && d < 8 && this.chaseLeft > 3) this.enter('Chase')
        else if (this.stateSec > this.def.searchSec) this.vanish(ctx, 30)
        break
      case 'Disappear':
        break
    }
  }

  private advance(dt: number, rate: number, ctx: GhostContext) {
    const before = Math.floor(this.hop)
    this.hop += dt * rate
    if (Math.floor(this.hop) > before) ctx.sound('hop', this.pos)
  }

  protected animate(_dt: number, time: number) {
    const { body } = this.model.parts
    const phase = this.hop % 1
    const hopping = this.state === 'Chase' || this.state === 'Search'
    const lift = hopping ? Math.sin(phase * Math.PI) : 0
    this.model.root.position.y += lift * 0.42
    // Squash on landing, stretch in the air.
    body!.scale.set(1 - lift * 0.04, 0.96 + lift * 0.08, 1 - lift * 0.04)
    body!.rotation.x =
      this.state === 'Attack' ? 0.45 : hopping ? 0.14 : Math.sin(time * 1.3) * 0.02
    body!.rotation.z =
      this.state === 'Warn' ? Math.sin(time * 9) * 0.07 : Math.sin(time * 0.8) * 0.03
  }
}

/** Passive: laughs, watches, and is gone if approached. */
export class Kuntilanak extends Ghost {
  private last = -1

  constructor() {
    super(GHOSTS.kuntilanak)
  }

  think(dt: number, ctx: GhostContext) {
    const { player } = ctx
    switch (this.state) {
      case 'Hidden': {
        if (this.cooldown > 0 || ctx.signatureActive) break
        const near = ctx.world.spots.kuntilanak
          .map((s, i) => ({ ...s, i, d: Math.hypot(s.x - player.x, s.z - player.z) }))
          .filter((s) => s.i !== this.last && s.d > 10 && s.d < 21)
          .filter((s) => ctx.world.sees(s.x, s.z, player.x, player.z))
        if (!near.length) {
          this.cooldown = 0.5
          break
        }
        const spot = pick(near)
        this.last = spot.i
        this.place(spot.x, spot.z, ctx, spot.lift)
        this.enter('Appear')
        ctx.sound('giggle', this.pos, 'Tawa perempuan')
        break
      }
      case 'Appear':
        if (this.stateSec > 1.4) this.enter('Observe')
        break
      case 'Observe': {
        this.face(player.x, player.z, dt, 2)
        const d = this.distance(ctx)
        if (d < 5.5 || d > 27 || this.stateSec > 17 || ctx.signatureActive) {
          if (d < 5.5) ctx.sound('giggle', this.pos, 'Tawa perempuan, menjauh')
          this.vanish(ctx, this.def.cooldown)
        }
        break
      }
      default:
        break
    }
  }

  protected animate(_dt: number, time: number) {
    const { head, armL, armR, body } = this.model.parts
    this.model.root.position.y += Math.sin(time * 1.1) * 0.09
    head!.rotation.z = 0.2 + Math.sin(time * 0.7) * 0.16
    body!.rotation.y = Math.sin(time * 0.6) * 0.1
    armL!.rotation.z = -0.12 - Math.sin(time) * 0.05
    armR!.rotation.z = 0.12 + Math.sin(time) * 0.05
  }
}

/** Passive: stands at the edge of vision and leaves when looked at directly. */
export class ShadowFigure extends Ghost {
  private watched = 0

  constructor() {
    super(GHOSTS.shadow)
  }

  think(dt: number, ctx: GhostContext) {
    const { player } = ctx
    switch (this.state) {
      case 'Hidden': {
        if (this.cooldown > 0 || ctx.signatureActive || player.z > 32) break
        const spot = this.findSpot(
          ctx,
          11,
          16,
          () => (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.3),
        )
        if (!spot) {
          this.cooldown = 1.5
          break
        }
        this.place(spot.x, spot.z, ctx)
        this.watched = 0
        this.enter('Appear')
        ctx.sound('shadow', this.pos, 'Udara mendadak berat')
        break
      }
      case 'Appear':
      case 'Observe': {
        this.face(player.x, player.z, dt)
        const bearing = Math.atan2(player.x - this.pos.x, player.z - this.pos.z)
        const off = Math.abs(angleDelta(player.yaw, bearing))
        this.watched = off < 0.17 ? this.watched + dt : 0
        if (this.state === 'Appear' && this.stateSec > 1) this.enter('Observe')
        const d = this.distance(ctx)
        if (this.watched > 0.35 || d < 7 || d > 24 || this.stateSec > 10 || ctx.signatureActive) {
          this.vanish(ctx, this.def.cooldown + Math.random() * 14)
        }
        break
      }
      default:
        break
    }
  }

  protected animate(_dt: number, time: number) {
    this.model.parts.body!.rotation.z = Math.sin(time * 0.5) * 0.025
  }
}

/** Data tambahan dari Session khusus aturan adat Map 02. */
export interface AdatContext extends GhostContext {
  /** Senter menyala atau kamera sedang diangkat. */
  lit: boolean
  /** 0 = tertib, maksimal 3. */
  tabooLevel: number
  /** Membungkam suara alam selama beberapa detik. */
  hush(seconds: number): void
}

export interface TabooZone {
  x: number
  z: number
  radius: number
}

export const TABOO = {
  maxLevel: 3,
  /** Jarak minimal dari pusat kurungan bambu sakral. */
  cageRadius: 2.2,
  /** Benda yang diambil di dalam radius ini dianggap sesajen. */
  offeringRadius: 7,
  /** Satu tingkat reda setelah sekian detik tanpa pelanggaran. */
  calmSec: 75,
  /** Jeda minimal antar pelanggaran zona. */
  graceSec: 10,
} as const

/** Map 02 signature: mengamati dalam diam dan hanya mendekat saat tidak disorot. */
export class Leluhur extends Ghost {
  private omen = 0
  private level = 0
  private moveIn = 0
  private stepIn = 0
  private watched = false
  private creeping = false

  constructor() {
    super(GHOSTS.leluhur)
  }

  /** Disorot: cahaya aktif, mengarah kepadanya, dan tidak terhalang. */
  private isLit(ctx: AdatContext) {
    const { x, z, yaw } = ctx.player
    const bearing = Math.atan2(x - this.pos.x, z - this.pos.z)
    return (
      ctx.lit &&
      Math.abs(angleDelta(yaw, bearing)) < 0.45 &&
      this.distance(ctx) < 24 &&
      ctx.world.sees(this.pos.x, this.pos.z, x, z)
    )
  }

  private relocate(ctx: AdatContext, min: number, max: number, offset: () => number) {
    const spot = this.findSpot(ctx, min, max, offset)
    if (spot) this.place(spot.x, spot.z, ctx)
    return !!spot
  }

  think(dt: number, base: GhostContext) {
    const ctx = base as AdatContext
    const { player } = ctx
    const level = ctx.tabooLevel
    // Pelanggaran baru membuatnya segera datang.
    if (level > this.level) this.cooldown = Math.min(this.cooldown, 2)
    this.level = level
    this.creeping = false

    if (this.state === 'Hidden') {
      if (!ctx.encounterStarted || this.cooldown > 0) return
      if (this.omen <= 0) {
        this.omen = 2
        ctx.hush(3.2)
        return
      }
      this.omen -= dt
      if (this.omen > 0) return
      const side = Math.random() < 0.5 ? -1 : 1
      const found = this.relocate(ctx, 14 - level * 2, 20 - level * 2, () => side * Math.random() * 0.7)
      if (!found) {
        this.cooldown = 2
        return
      }
      this.moveIn = 6
      this.enter('Appear')
      ctx.sound('bell', this.pos, 'Lonceng sayup dari balik kabut')
      return
    }
    if (this.state === 'Disappear') return

    const d = this.distance(ctx)
    this.watched = this.isLit(ctx)
    this.face(player.x, player.z, dt, this.watched ? 1 : 3)
    if (d > 34) return this.vanish(ctx, this.rest(level))

    switch (this.state) {
      case 'Appear':
        if (this.stateSec > 1.5) this.enter('Observe')
        break
      case 'Observe':
        if (!this.watched && this.stateSec > 4 - level) this.enter('Approach')
        else if (this.stateSec > 22) this.vanish(ctx, this.rest(level))
        break
      case 'Approach': {
        if (this.watched) {
          this.enter('Observe')
          break
        }
        this.creeping = true
        this.walk(player.x, player.z, this.def.walkSpeed * (0.45 + level * 0.2), dt, ctx)
        this.stepIn -= dt
        if (this.stepIn <= 0) {
          this.stepIn = 2.6 - level * 0.4
          ctx.sound('rustle', this.pos, 'Daun kering bergesek')
        }
        // Berpindah hanya saat berada di luar pandangan pemain.
        this.moveIn -= dt
        const bearing = Math.atan2(player.x - this.pos.x, player.z - this.pos.z)
        if (this.moveIn <= 0 && Math.abs(angleDelta(player.yaw, bearing)) > 1.3) {
          this.moveIn = 9 - level * 2
          const side = Math.random() < 0.5 ? -1 : 1
          const near = Math.max(6, d - 3 - level)
          this.relocate(ctx, near, near + 3, () => side * (1.3 + Math.random() * 0.8))
        }
        if (this.distance(ctx) < this.def.range + 1.5) {
          this.enter('Warn')
          ctx.sound('pastor-warn', this.pos, 'Napas berat di balik topeng kayu')
        }
        break
      }
      case 'Warn':
        // Sorotan tepat waktu membatalkan serangan.
        if (this.watched) this.enter('Observe')
        else if (this.stateSec > 2 - level * 0.3 && this.attackCooldown <= 0) {
          this.enter('Attack')
          ctx.sound('attack', this.pos, 'Angin dingin menghantam')
        }
        break
      case 'Attack':
        if (this.attackStep(ctx, 0.55, 1.6)) this.vanish(ctx, this.rest(level))
        break
      default:
        this.enter('Observe')
    }
  }

  private rest(level: number) {
    return Math.max(5, 18 - level * 5)
  }

  protected animate(_dt: number, time: number) {
    const { head, armL, armR, body } = this.model.parts
    const reach = this.state === 'Attack' ? -1.5 : this.state === 'Warn' ? -0.6 : 0
    armL!.rotation.x = armR!.rotation.x = reach
    head!.rotation.z = this.watched ? 0.16 : Math.sin(time * 0.35) * 0.05
    body!.rotation.z = Math.sin(time * (this.creeping ? 2 : 0.5)) * (this.creeping ? 0.025 : 0.008)
  }
}

/** Passive guide: appears, then drifts toward the hidden hut. */
export class LostSpirit extends Ghost {
  constructor() {
    super(GHOSTS.lost)
  }

  think(dt: number, ctx: GhostContext) {
    const { player } = ctx
    if (this.state === 'Hidden') {
      if (this.cooldown > 0 || ctx.signatureActive) return
      const spot = this.findSpot(ctx, 9, 14, () => (Math.random() - 0.5) * 1.2)
      if (!spot) {
        this.cooldown = 2
        return
      }
      this.place(spot.x, spot.z, ctx)
      this.enter('Appear')
      ctx.sound('rustle', this.pos, 'Seseorang memanggil pelan')
    } else if (this.state === 'Appear') {
      this.face(player.x, player.z, dt)
      if (this.stateSec > 2) this.enter('Observe')
    } else if (this.state === 'Observe') {
      const hut = ctx.world.zones.find((z) => z.id === 'hidden')
      // Waits for the player instead of leaving them behind.
      if (hut && this.distance(ctx) < 12) {
        this.face(hut.x, hut.z, dt)
        this.walk(hut.x, hut.z, this.def.walkSpeed, dt, ctx)
      } else this.face(player.x, player.z, dt)
      if (this.stateSec > 18 || this.distance(ctx) < 3 || ctx.signatureActive) {
        this.vanish(ctx, this.def.cooldown)
      }
    }
  }

  protected animate(_dt: number, time: number) {
    this.model.root.position.y += 0.12 + Math.sin(time * 1.2) * 0.08
  }
}

/** Disturbance: barely visible, never attacks. Its recording counts as audio. */
export class WhisperingEntity extends Ghost {
  private nextCue = 0

  constructor(def: GhostDef = GHOSTS.whisper) {
    super(def)
  }

  think(dt: number, ctx: GhostContext) {
    if (this.state === 'Hidden') {
      if (this.cooldown > 0 || ctx.signatureActive) return
      const spot = this.findSpot(ctx, 5, 9, () => Math.random() * Math.PI * 2)
      if (!spot) {
        this.cooldown = 2
        return
      }
      this.place(spot.x, spot.z, ctx)
      this.nextCue = 0
      this.enter('Appear')
    } else if (this.state === 'Appear' || this.state === 'Observe') {
      if (this.state === 'Appear') this.enter('Observe')
      this.nextCue -= dt
      if (this.nextCue <= 0) {
        this.nextCue = 3.5
        // Placeholder sounds until whisper audio exists.
        const name = Math.random() < 0.5 ? 'rustle' : 'drag'
        ctx.sound(name, this.pos, name === 'rustle' ? 'Bisikan terbalik' : 'Langkah tanpa pemilik')
      }
      if (this.stateSec > 16 || this.distance(ctx) > 20 || ctx.signatureActive) {
        this.vanish(ctx, this.def.cooldown)
      }
    }
  }

  protected animate(_dt: number, time: number) {
    this.model.root.rotation.y = time * 0.6
  }
}

/** Forest stalker: watches from the trees, leaves when approached, moves elsewhere. */
export class ForestStalker extends Ghost {
  constructor(
    def: GhostDef = GHOSTS.stalker,
    private cue = 'Ranting patah di antara pohon',
  ) {
    super(def)
  }

  think(dt: number, ctx: GhostContext) {
    const { player } = ctx
    if (this.state === 'Hidden') {
      if (this.cooldown > 0 || ctx.signatureActive || player.z > 30) return
      const side = Math.random() < 0.5 ? -1 : 1
      const spot = this.findSpot(ctx, 13, 19, () => side * (0.3 + Math.random() * 0.6))
      if (!spot) {
        this.cooldown = 1.5
        return
      }
      this.place(spot.x, spot.z, ctx)
      this.enter('Appear')
      ctx.sound('shadow', this.pos, this.cue)
    } else if (this.state === 'Appear' || this.state === 'Observe') {
      this.face(player.x, player.z, dt)
      if (this.state === 'Appear' && this.stateSec > 1) this.enter('Observe')
      if (this.distance(ctx) < 10 || this.stateSec > 12 || ctx.signatureActive) {
        this.vanish(ctx, this.def.cooldown)
      }
    }
  }

  protected animate(_dt: number, time: number) {
    this.model.parts.body!.rotation.z = Math.sin(time * 0.4) * 0.04
  }
}

/** Map 03 signature. Walks, then floats during the chase, and grabs. */
export class NoniBelanda extends Pastor {
  constructor() {
    super(GHOSTS.noni, {
      appear: 'Langkah sepatu berhenti di aula',
      warn: 'Isak tangis berubah menjadi jeritan',
      attack: 'Tangan dingin mencengkerammu',
    })
    this.strike = [0.6, 1.5]
  }

  protected animate(dt: number, time: number) {
    super.animate(dt, time)
    if (this.state !== 'Chase' && this.state !== 'Attack') return
    const { body, armL, armR } = this.model.parts
    this.model.root.position.y += 0.3 + Math.sin(time * 4) * 0.06
    body!.rotation.z = 0
    armL!.rotation.x = armR!.rotation.x = -1.5
  }
}

export class LawangPocong extends Pocong {
  constructor() {
    super(GHOSTS['pocong-lawang'])
  }
}

/** Stands at the far end of a corridor and leaves when approached. */
export class CorridorStalker extends ForestStalker {
  constructor() {
    super(GHOSTS.corridor, 'Bayangan memanjang di ujung lorong')
  }

  protected animate(dt: number, time: number) {
    super.animate(dt, time)
    this.model.parts.body!.scale.y = 1.08 + Math.sin(time * 0.7) * 0.06
  }
}

/** Audio deception: the whisper cues of its parent, heard inside the halls. */
export class EchoingWhisper extends WhisperingEntity {
  constructor() {
    super(GHOSTS.echo)
  }
}
