/**
 * Every tunable gameplay number lives here. Values come from the GDD unless a
 * comment marks them as PENDING, meaning the GDD has not settled them yet.
 */
export const PLAYER = {
  maxHealth: 100,
  maxEnergy: 100,
  /** Direct ghost attacks can never take health below this (GDD section 5). */
  minHealthFromGhosts: 1,
  sprintCostPerSec: 10,
  energyRegenPerSec: 8,
  /** Once drained, sprint stays locked until this much energy is back. */
  sprintUnlockEnergy: 15,
  lowEnergy: 25,
  criticalHealth: 30,
  walkSpeed: 2.7,
  sprintSpeed: 4.7,
  eyeHeight: 1.65,
  radius: 0.35,
  disruptedSec: 1.2,
  interactRange: 2.6,
} as const

export const CAMERA = {
  weights: {
    visibility: 0.3,
    duration: 0.25,
    stability: 0.2,
    distance: 0.15,
    focus: 0.1,
  },
  stability: { standing: 1, walking: 0.85, running: 0.55, disrupted: 0.25 },
  /** Average visibility below this never counts as valid footage. */
  minVisibility: 0.5,
  tiers: { excellent: 0.85, good: 0.65 },
  fov: 72,
  zoomMin: 1,
  zoomMax: 4,
  bonusSec: 12,
} as const

export const INVENTORY = {
  slots: 8,
  /** PENDING: the GDD has not set stack rules. 1 = one item per slot. */
  stackLimit: 1,
} as const

export const ITEM_EFFECT = { firstAid: 40, energyDrink: 50, battery: 50 } as const

/** PENDING: not in the GDD yet. Senter and Night Vision drains add up. */
export const BATTERY = {
  max: 100,
  start: 100,
  /** 0.4 = about 4 minutes of torch on a full charge. */
  torchDrainPerSec: 0.4,
  /** 0.9 = about 1 minute 50 seconds of Night Vision. */
  nightVisionDrainPerSec: 0.9,
  low: 20,
} as const

export type FailTrigger = 'none' | 'time-limit' | 'captured'

/**
 * PENDING: the final Game Over trigger is an open decision (GDD section 5 and
 * Appendix A). The mechanism works for every value below, but ships as 'none'
 * until the project owner picks one.
 */
export const FAIL_STATE: {
  trigger: FailTrigger
  timeLimitSec: number
  maxCaptures: number
} = { trigger: 'none', timeLimitSec: 20 * 60, maxCaptures: 5 }

export const SCORE = {
  base: { signature: 1000, ghost: 400, anomaly: 250, audio: 300, object: 200 },
  bonusFootage: 250,
  sideObjective: 250,
  extraction: 300,
  perHealth: 3,
  perHit: -40,
  /** Efficiency bonus fades from full to zero between these mission times. */
  efficiency: { max: 200, fullSec: 12 * 60, zeroSec: 25 * 60 },
  engagementCap: 900,
} as const
