import type { Slot } from '../systems/inventory'
import type { Comment } from '../systems/livestream'
import type { MissionPhase, SideObjective } from '../systems/mission'
import type { LiveSubject } from '../systems/recorder'

/** Snapshot the React HUD draws. The UI never reads live game objects. */
export interface HudState {
  health: number
  energy: number
  battery: number
  exhausted: boolean
  lowEnergy: boolean
  critical: boolean
  hits: number
  danger: boolean
  phase: MissionPhase
  objective: string
  sides: SideObjective[]
  compass: { bearing: number; distance: number; label: string }
  prompt: { text: string; ready: boolean } | null
  hint: string | null
  camera: {
    raised: boolean
    recording: boolean
    clipSec: number
    zoom: number
    nightVision: boolean
    stability: number
    subject: LiveSubject | null
  }
  torch: boolean
  stream: { viewers: number; likes: number; comments: Comment[] }
  slots: (Slot | null)[]
  fps: number
}

export interface Notice {
  title: string
  detail?: string
  tone: 'evidence' | 'objective' | 'info' | 'warning'
}
