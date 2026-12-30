import { SCORE } from '../config/tuning'
import { clamp } from '../core/math'
import type { MapId } from '../config/maps'
import type { Livestream } from './livestream'
import type { Mission, MissionStatus, SideObjective } from './mission'
import type { Evidence } from './recorder'

export interface MissionResult {
  mapId: MapId
  status: MissionStatus
  evidence: Evidence[]
  signature: Evidence | null
  sides: SideObjective[]
  viewers: number
  likes: number
  comments: number
  health: number
  hits: number
  elapsed: number
  score: {
    evidence: number
    engagement: number
    survival: number
    optional: number
    total: number
  }
  /** Filled in once the result has been written to the save. */
  newBest: boolean
}

export function scoreMission(
  mapId: MapId,
  status: MissionStatus,
  mission: Mission,
  stream: Livestream,
  health: number,
): MissionResult {
  const list = [...mission.evidence.values()]
  const evidence =
    list.reduce((sum, e) => sum + SCORE.base[e.kind] * e.quality, 0) +
    (mission.bonusFootage ? SCORE.bonusFootage : 0)
  const engagement = Math.min(
    SCORE.engagementCap,
    stream.peakViewers * 0.8 + stream.likes * 0.25,
  )
  const { max, fullSec, zeroSec } = SCORE.efficiency
  const efficiency =
    max * clamp(1 - (mission.elapsed - fullSec) / (zeroSec - fullSec))
  const survival =
    status === 'complete'
      ? Math.max(
          0,
          SCORE.extraction +
            health * SCORE.perHealth +
            mission.hits * SCORE.perHit +
            efficiency,
        )
      : 0
  const optional = mission.sidesDone * SCORE.sideObjective
  const parts = {
    evidence: Math.round(evidence),
    engagement: Math.round(engagement),
    survival: Math.round(survival),
    optional,
  }
  return {
    mapId,
    status,
    evidence: list,
    signature: mission.signature,
    sides: mission.sides,
    viewers: stream.peakViewers,
    likes: stream.likes,
    comments: stream.totalComments,
    health: Math.round(health),
    hits: mission.hits,
    elapsed: mission.elapsed,
    score: {
      ...parts,
      total: parts.evidence + parts.engagement + parts.survival + parts.optional,
    },
    newBest: false,
  }
}
