import type { Group, Vector3 } from 'three'
import type { ItemId } from '../config/items'
import type { EvidenceTarget } from '../systems/recorder'

export type Surface = 'grass' | 'path'
export type ZoneId =
  | 'entrance'
  | 'main'
  | 'investigation'
  | 'hidden'
  | 'encounter'
  | 'extraction'

export interface Point {
  x: number
  z: number
}

export interface Zone extends Point {
  id: ZoneId
  name: string
  radius: number
}

export interface Interactable extends Point {
  id: string
  y: number
  label: string
  kind: 'item' | 'extraction'
  item?: ItemId
  /** Items that count as object evidence when picked up. */
  evidence?: boolean
  taken: boolean
  object: Group | null
}

export interface HauntSpots {
  signature: Point[]
  kuntilanak: (Point & { lift: number })[]
}

/** Everything gameplay needs to know about a level, independent of its art. */
export interface World {
  group: Group
  spawn: Point & { yaw: number }
  zones: Zone[]
  interactables: Interactable[]
  anomalies: EvidenceTarget[]
  spots: HauntSpots
  height(x: number, z: number): number
  surface(x: number, z: number): Surface
  /** Pushes a circle out of solid objects and back inside the bounds. */
  resolve(p: Vector3, radius: number): void
  isFree(x: number, z: number, radius: number): boolean
  /** True when no tree or wall stands between two points. */
  sees(ax: number, az: number, bx: number, bz: number): boolean
  /** Extra light at a point from lamps, 0–1. */
  lampLight(x: number, z: number): number
  update(dt: number, time: number): void
  reset(): void
}
