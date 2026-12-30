import type { MissionDef } from '../config/maps'
import { FAIL_STATE } from '../config/tuning'
import type { Evidence } from './recorder'

export interface SideObjective {
  id: string
  label: string
  have: number
  need: number
}

export type MissionPhase = 'explore' | 'encounter' | 'extract' | 'done'
export type MissionStatus = 'complete' | 'failed'

/** Objectives and evidence for one run. Objectives come from the map's data. */
export class Mission {
  phase: MissionPhase = 'explore'
  elapsed = 0
  hits = 0
  captures = 0
  evidence = new Map<string, Evidence>()
  bonusFootage = false

  constructor(private readonly def: MissionDef) {}

  get signature() {
    return [...this.evidence.values()].find((e) => e.kind === 'signature') ?? null
  }

  get objective() {
    switch (this.phase) {
      case 'explore':
        return this.def.objectives.explore
      case 'encounter':
        return this.def.objectives.encounter
      default:
        return this.def.objectives.extract
    }
  }

  get sides(): SideObjective[] {
    const recorded = [...this.evidence.values()]
    return this.def.sides.map(({ id, label, need, match }) => {
      const count = recorded.filter(
        (e) => match.kinds?.includes(e.kind) || match.ids?.includes(e.id),
      ).length
      return { id, label, need, have: Math.min(need, count) }
    })
  }

  get sidesDone() {
    return this.sides.filter((s) => s.have >= s.need).length
  }

  /** Keeps the best version. Returns true when this evidence is new. */
  addEvidence(e: Evidence): boolean {
    const previous = this.evidence.get(e.id)
    if (!previous || e.quality > previous.quality) this.evidence.set(e.id, e)
    if (e.kind === 'signature' && this.phase !== 'done') this.phase = 'extract'
    return !previous
  }

  startEncounter() {
    if (this.phase !== 'explore') return false
    this.phase = 'encounter'
    return true
  }

  /** The trigger itself is a pending decision; see FAIL_STATE. */
  hasFailed() {
    switch (FAIL_STATE.trigger) {
      case 'time-limit':
        return this.elapsed >= FAIL_STATE.timeLimitSec
      case 'captured':
        return this.captures >= FAIL_STATE.maxCaptures
      default:
        return false
    }
  }
}
