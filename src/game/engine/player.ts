import { Vector3 } from 'three'
import { BATTERY, PLAYER } from '../config/tuning'
import { clamp, damp } from '../core/math'
import type { Surface, World } from '../world/types'
import type { MovementState } from '../systems/recorder'

export interface MoveIntent {
  x: number
  z: number
  sprint: boolean
}

export class Player {
  readonly pos = new Vector3()
  yaw = 0
  pitch = 0
  health: number = PLAYER.maxHealth
  energy: number = PLAYER.maxEnergy
  exhausted = false
  battery: number = BATTERY.start
  disrupted = 0
  bob = 0
  travelled = 0
  private vx = 0
  private vz = 0
  private sprinting = false

  constructor(
    spawn: { x: number; z: number; yaw: number },
    private world: World,
    private onStep: (surface: Surface, running: boolean) => void,
  ) {
    this.pos.set(spawn.x, world.height(spawn.x, spawn.z), spawn.z)
    this.yaw = spawn.yaw
  }

  get movement(): MovementState {
    if (this.disrupted > 0) return 'disrupted'
    if (this.speed < 0.4) return 'standing'
    return this.sprinting ? 'running' : 'walking'
  }

  get speed() {
    return Math.hypot(this.vx, this.vz)
  }

  look(dx: number, dy: number, sensitivity: number, zoom: number) {
    const k = (0.0021 * sensitivity) / zoom
    this.yaw -= dx * k
    this.pitch = clamp(this.pitch - dy * k, -1.35, 1.35)
  }

  update(dt: number, move: MoveIntent) {
    this.disrupted = Math.max(0, this.disrupted - dt)
    const length = Math.hypot(move.x, move.z)
    this.sprinting = move.sprint && length > 0 && !this.exhausted && this.energy > 0

    if (this.sprinting) {
      this.energy = Math.max(0, this.energy - PLAYER.sprintCostPerSec * dt)
      if (this.energy === 0) this.exhausted = true
    } else {
      this.energy = Math.min(PLAYER.maxEnergy, this.energy + PLAYER.energyRegenPerSec * dt)
      if (this.energy >= PLAYER.sprintUnlockEnergy) this.exhausted = false
    }

    const speed = length ? (this.sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed) : 0
    const nx = length ? move.x / length : 0
    const nz = length ? move.z / length : 0
    const sin = Math.sin(this.yaw)
    const cos = Math.cos(this.yaw)
    const ease = damp(length ? 9 : 12, dt)
    this.vx += ((nx * cos + nz * sin) * speed - this.vx) * ease
    this.vz += ((nz * cos - nx * sin) * speed - this.vz) * ease

    const fromX = this.pos.x
    const fromZ = this.pos.z
    this.pos.x += this.vx * dt
    this.pos.z += this.vz * dt
    this.world.resolve(this.pos, PLAYER.radius)
    this.pos.y = this.world.height(this.pos.x, this.pos.z)

    const moved = Math.hypot(this.pos.x - fromX, this.pos.z - fromZ)
    this.travelled += moved
    const before = Math.floor(this.bob / Math.PI)
    this.bob += moved * (this.sprinting ? 1.75 : 2.2)
    if (Math.floor(this.bob / Math.PI) > before) {
      this.onStep(this.world.surface(this.pos.x, this.pos.z), this.sprinting)
    }
  }

  /** Direct ghost attacks stop at 1 HP and can never end the run. */
  hurtByGhost(amount: number) {
    this.health = Math.max(PLAYER.minHealthFromGhosts, this.health - amount)
    this.disrupted = PLAYER.disruptedSec
  }

  /** Returns true only on the frame the battery runs out. */
  drainBattery(dt: number, active: { torch: boolean; nightVision: boolean }) {
    if (this.battery <= 0) return false
    const rate =
      (active.torch ? BATTERY.torchDrainPerSec : 0) +
      (active.nightVision ? BATTERY.nightVisionDrainPerSec : 0)
    this.battery = Math.max(0, this.battery - rate * dt)
    return this.battery === 0
  }

  restore(effect: { health?: number; energy?: number; battery?: number }) {
    this.battery = Math.min(BATTERY.max, this.battery + (effect.battery ?? 0))
    this.health = Math.min(PLAYER.maxHealth, this.health + (effect.health ?? 0))
    this.energy = Math.min(PLAYER.maxEnergy, this.energy + (effect.energy ?? 0))
    if (this.energy >= PLAYER.sprintUnlockEnergy) this.exhausted = false
  }
}
