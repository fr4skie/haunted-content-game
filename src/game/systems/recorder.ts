import { Vector3, type PerspectiveCamera } from 'three'
import { CAMERA } from '../config/tuning'
import { clamp } from '../core/math'
import type { World } from '../world/types'

export type EvidenceKind = 'signature' | 'ghost' | 'anomaly' | 'audio' | 'object'
export type Tier = 'Excellent' | 'Good' | 'Poor' | 'Failed'
export type MovementState = 'standing' | 'walking' | 'running' | 'disrupted'

export interface EvidenceTarget {
  id: string
  name: string
  kind: EvidenceKind
  minSec: number
  idealSec: number
  height: number
  /** Distance band, in metres, where footage scores full marks. */
  ideal: readonly [number, number]
  maxDistance: number
  /** Writes the base position; returns false when there is nothing to film. */
  locate(out: Vector3): boolean
}

export interface Evidence {
  id: string
  name: string
  kind: EvidenceKind
  quality: number
  tier: Tier
  seconds: number
  /** Mission time when it was captured. */
  atSec: number
}

export interface Factors {
  visibility: number
  duration: number
  stability: number
  distance: number
  focus: number
}

export const qualityOf = (f: Factors) =>
  clamp(
    f.visibility * CAMERA.weights.visibility +
      f.duration * CAMERA.weights.duration +
      f.stability * CAMERA.weights.stability +
      f.distance * CAMERA.weights.distance +
      f.focus * CAMERA.weights.focus,
  )

export const tierOf = (quality: number, valid: boolean): Tier => {
  if (!valid) return 'Failed'
  if (quality >= CAMERA.tiers.excellent) return 'Excellent'
  if (quality >= CAMERA.tiers.good) return 'Good'
  return 'Poor'
}

interface Track {
  target: EvidenceTarget
  seconds: number
  visibility: number
  stability: number
  distance: number
  focus: number
  validated: boolean
}

export interface LiveSubject {
  id: string
  name: string
  kind: EvidenceKind
  quality: number
  progress: number
  valid: boolean
  /** Screen position, 0–1, or null for sound. */
  screen: { x: number; y: number } | null
}

export interface RecordContext {
  camera: PerspectiveCamera
  world: World
  targets: EvidenceTarget[]
  movement: MovementState
  zoom: number
  flashlight: boolean
  nightVision: boolean
  missionSec: number
}

const base = new Vector3()
const mid = new Vector3()
const ndc = new Vector3()

export class Recorder {
  recording = false
  clipSec = 0
  subject: LiveSubject | null = null
  private tracks = new Map<string, Track>()

  constructor(
    /** Called as soon as footage is valid and again when the clip ends. */
    private onEvidence: (evidence: Evidence, final: boolean) => void,
    private onRejected: (name: string, reason: 'short' | 'unclear') => void,
  ) {}

  start() {
    this.recording = true
    this.clipSec = 0
    this.tracks.clear()
  }

  stop(missionSec: number) {
    if (!this.recording) return
    this.recording = false
    this.subject = null
    for (const track of this.tracks.values()) {
      if (this.isValid(track)) {
        this.onEvidence(this.toEvidence(track, missionSec), true)
      } else if (track.seconds > 0.8) {
        this.onRejected(
          track.target.name,
          track.seconds < track.target.minSec ? 'short' : 'unclear',
        )
      }
    }
    this.tracks.clear()
  }

  update(dt: number, ctx: RecordContext) {
    this.subject = null
    if (this.recording) this.clipSec += dt
    let best = -1
    for (const target of ctx.targets) {
      const sample = this.sample(target, ctx)
      if (!sample) continue
      const track = this.recording ? this.accumulate(target, sample, dt) : null
      if (track && !track.validated && this.isValid(track)) {
        track.validated = true
        this.onEvidence(this.toEvidence(track, ctx.missionSec), false)
      }
      const priority =
        sample.focus + (target.kind === 'signature' ? 1 : 0) + (sample.screen ? 0.2 : 0)
      if (priority > best) {
        best = priority
        this.subject = {
          id: target.id,
          name: target.name,
          kind: target.kind,
          quality: qualityOf(
            track ? this.average(track) : { ...sample, duration: 0 },
          ),
          progress: track ? clamp(track.seconds / target.minSec) : 0,
          valid: track?.validated ?? false,
          screen: sample.screen,
        }
      }
    }
  }

  private accumulate(
    target: EvidenceTarget,
    s: Omit<Factors, 'duration'>,
    dt: number,
  ) {
    let track = this.tracks.get(target.id)
    if (!track) {
      track = {
        target,
        seconds: 0,
        visibility: 0,
        stability: 0,
        distance: 0,
        focus: 0,
        validated: false,
      }
      this.tracks.set(target.id, track)
    }
    track.seconds += dt
    track.visibility += s.visibility * dt
    track.stability += s.stability * dt
    track.distance += s.distance * dt
    track.focus += s.focus * dt
    return track
  }

  private average(t: Track): Factors {
    const n = Math.max(t.seconds, 0.001)
    return {
      visibility: t.visibility / n,
      stability: t.stability / n,
      distance: t.distance / n,
      focus: t.focus / n,
      duration: clamp(t.seconds / t.target.idealSec),
    }
  }

  private isValid(t: Track) {
    return (
      t.seconds >= t.target.minSec &&
      this.average(t).visibility >= CAMERA.minVisibility
    )
  }

  private toEvidence(t: Track, atSec: number): Evidence {
    const quality = qualityOf(this.average(t))
    return {
      id: t.target.id,
      name: t.target.name,
      kind: t.target.kind,
      quality,
      tier: tierOf(quality, true),
      seconds: t.seconds,
      atSec,
    }
  }

  private sample(target: EvidenceTarget, ctx: RecordContext) {
    if (!target.locate(base)) return null
    const cam = ctx.camera.position
    const dist = Math.hypot(base.x - cam.x, base.z - cam.z)
    const stability = CAMERA.stability[ctx.movement]

    if (target.kind === 'audio') {
      if (dist > target.maxDistance) return null
      const closeness = 1 - dist / target.maxDistance
      return {
        visibility: 0.55 + closeness * 0.45,
        stability,
        distance: clamp(0.4 + closeness),
        focus: 0.8,
        screen: null,
      }
    }

    // Zoom brings a far subject closer, at half strength.
    const effective = dist / (1 + (ctx.zoom - 1) * 0.5)
    if (effective > target.maxDistance) return null
    mid.set(base.x, base.y + target.height * 0.6, base.z)
    ndc.copy(mid).project(ctx.camera)
    if (ndc.z > 1 || Math.abs(ndc.x) > 0.96 || Math.abs(ndc.y) > 0.96) return null

    // Three sight lines: centre plus both shoulders.
    const sideX = (-(base.z - cam.z) / Math.max(dist, 0.01)) * 0.35
    const sideZ = ((base.x - cam.x) / Math.max(dist, 0.01)) * 0.35
    let clear = 0
    for (const s of [-1, 0, 1]) {
      if (ctx.world.sees(cam.x, cam.z, base.x + sideX * s, base.z + sideZ * s)) clear++
    }
    if (clear === 0) return null

    const [near, far] = target.ideal
    const distance =
      effective < near
        ? clamp(0.45 + (0.55 * effective) / near)
        : effective <= far
          ? 1
          : clamp(1 - (effective - far) / (target.maxDistance - far))
    return {
      visibility: (clear / 3) * this.exposure(base, dist, ctx),
      stability,
      distance,
      focus: clamp(1 - Math.hypot(ndc.x, ndc.y) * 0.8),
      screen: { x: ndc.x * 0.5 + 0.5, y: 0.5 - ndc.y * 0.5 },
    }
  }

  /** How well lit the subject is: night vision, flashlight, lamps or moonlight. */
  private exposure(p: Vector3, dist: number, ctx: RecordContext) {
    const moon = clamp(0.72 - dist * 0.012, 0.42, 0.72)
    const lamp = ctx.world.lampLight(p.x, p.z)
    const torch = ctx.flashlight ? clamp(1.1 - dist * 0.025) : 0
    const night = ctx.nightVision ? clamp(1.05 - dist * 0.01) : 0
    return Math.max(moon, lamp, torch, night)
  }
}
