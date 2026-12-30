import { Vector3 } from 'three'
import type { GhostDef } from '../config/ghosts'
import { angleDelta, clamp, damp } from '../core/math'
import type { GhostSound } from '../audio/audio'
import type { EvidenceTarget } from '../systems/recorder'
import type { World } from '../world/types'
import { buildGhost, type GhostModel } from './models'

export type GhostState =
  | 'Hidden'
  | 'Appear'
  | 'Observe'
  | 'Approach'
  | 'Warn'
  | 'Chase'
  | 'Attack'
  | 'Search'
  | 'Disappear'

export interface GhostContext {
  world: World
  player: { x: number; z: number; yaw: number }
  /** The signature encounter silences the minor aggressive ghosts. */
  signatureActive: boolean
  signatureRecorded: boolean
  encounterStarted: boolean
  missionSec: number
  sound(name: GhostSound, at: Vector3, caption?: string): void
  strike(ghost: Ghost): void
}

/**
 * Explicit finite state machine shared by every ghost. Subclasses decide the
 * transitions; this class owns movement, spawning, fading and the hit rules.
 */
export abstract class Ghost {
  state: GhostState = 'Hidden'
  stateSec = 0
  readonly pos = new Vector3()
  yaw = 0
  opacity = 0
  protected cooldown = 0
  protected attackCooldown = 0
  protected struck = false
  readonly model: GhostModel

  constructor(readonly def: GhostDef) {
    this.model = buildGhost(def.id)
  }

  abstract think(dt: number, ctx: GhostContext): void
  protected abstract animate(dt: number, time: number): void

  get present() {
    return this.state !== 'Hidden' && this.opacity > 0.35
  }

  get hunting() {
    return this.state === 'Warn' || this.state === 'Chase' || this.state === 'Attack'
  }

  get evidence(): EvidenceTarget {
    const { def } = this
    return {
      id: def.id,
      name: def.name,
      kind: def.id === 'pastor' ? 'signature' : 'ghost',
      minSec: def.footage.minSec,
      idealSec: def.footage.idealSec,
      height: def.height,
      ideal: [8, 15],
      maxDistance: 25,
      locate: (out) => {
        if (!this.present) return false
        out.copy(this.pos)
        return true
      },
    }
  }

  reset(cooldown = 0) {
    this.state = 'Hidden'
    this.stateSec = 0
    this.opacity = 0
    this.cooldown = cooldown
    this.attackCooldown = 0
    this.model.setOpacity(0)
  }

  update(dt: number, time: number, ctx: GhostContext) {
    this.stateSec += dt
    this.cooldown = Math.max(0, this.cooldown - dt)
    this.attackCooldown = Math.max(0, this.attackCooldown - dt)
    this.think(dt, ctx)
    const shown = this.state !== 'Hidden' && this.state !== 'Disappear'
    this.opacity = clamp(this.opacity + (shown ? dt / 1.4 : -dt / 0.8))
    this.model.setOpacity(this.opacity)
    if (this.state === 'Disappear' && this.opacity <= 0) this.enter('Hidden')
    this.model.root.position.copy(this.pos)
    this.model.root.rotation.y = this.yaw
    if (this.opacity > 0) this.animate(dt, time)
  }

  protected enter(state: GhostState) {
    this.state = state
    this.stateSec = 0
    this.struck = false
  }

  protected vanish(ctx: GhostContext, cooldown: number) {
    ctx.sound('vanish', this.pos)
    this.cooldown = cooldown
    this.enter('Disappear')
  }

  distance(ctx: GhostContext) {
    return Math.hypot(ctx.player.x - this.pos.x, ctx.player.z - this.pos.z)
  }

  protected canSee(ctx: GhostContext) {
    return ctx.world.sees(this.pos.x, this.pos.z, ctx.player.x, ctx.player.z)
  }

  protected face(x: number, z: number, dt: number, rate = 5) {
    const want = Math.atan2(x - this.pos.x, z - this.pos.z)
    this.yaw += angleDelta(this.yaw, want) * damp(rate, dt)
  }

  protected walk(x: number, z: number, speed: number, dt: number, ctx: GhostContext) {
    const dx = x - this.pos.x
    const dz = z - this.pos.z
    const d = Math.hypot(dx, dz)
    if (d < 0.05) return
    const before = { x: this.pos.x, z: this.pos.z }
    const step = Math.min(speed * dt, d)
    this.pos.x += (dx / d) * step
    this.pos.z += (dz / d) * step
    ctx.world.resolve(this.pos, 0.3)
    // Blocked head-on: slide sideways so it rounds the obstacle.
    const moved = Math.hypot(this.pos.x - before.x, this.pos.z - before.z)
    if (moved < step * 0.35) {
      this.pos.x += (-dz / d) * step
      this.pos.z += (dx / d) * step
      ctx.world.resolve(this.pos, 0.3)
    }
    this.pos.y = ctx.world.height(this.pos.x, this.pos.z)
    this.face(x, z, dt, 7)
  }

  protected place(x: number, z: number, ctx: GhostContext, lift = 0) {
    this.pos.set(x, ctx.world.height(x, z) + lift, z)
    this.yaw = Math.atan2(ctx.player.x - x, ctx.player.z - z)
  }

  /**
   * Finds open ground at a fair distance with a clear sight line. `angle` is
   * relative to where the player is looking (0 = straight ahead).
   */
  protected findSpot(
    ctx: GhostContext,
    min: number,
    max: number,
    angle: () => number,
    needSight = true,
  ) {
    for (let i = 0; i < 28; i++) {
      const a = ctx.player.yaw + angle()
      const d = min + Math.random() * (max - min)
      const x = ctx.player.x - Math.sin(a) * d
      const z = ctx.player.z - Math.cos(a) * d
      if (!ctx.world.isFree(x, z, 0.5)) continue
      if (needSight && !ctx.world.sees(x, z, ctx.player.x, ctx.player.z)) continue
      return { x, z }
    }
    return null
  }

  /** Wind-up, one hit if still in range, then recovery. */
  protected attackStep(ctx: GhostContext, windUp: number, recover: number) {
    if (!this.struck && this.stateSec >= windUp) {
      this.struck = true
      this.attackCooldown = this.def.cooldown
      if (this.distance(ctx) <= this.def.range + 0.4) ctx.strike(this)
    }
    return this.stateSec >= windUp + recover
  }
}
