export type GhostId = 'pastor' | 'kuntilanak' | 'pocong' | 'shadow' | 'leluhur' | 'lost' | 'whisper' | 'stalker' | 'noni' | 'pocong-lawang' | 'corridor' | 'echo'

export interface GhostDef {
  id: GhostId
  name: string
  category: 'passive' | 'aggressive'
  height: number
  footage: { minSec: number; idealSec: number }
  damage: number
  range: number
  cooldown: number
  chaseSec: number
  searchSec: number
  walkSpeed: number
  chaseSpeed: number
}

/** Map 01 and Map 02 rosters (GDD section 9). */
export const GHOSTS: Record<GhostId, GhostDef> = {
  pastor: {
    id: 'pastor',
    name: 'Pastor Kepala Buntung',
    category: 'aggressive',
    height: 1.75,
    footage: { minSec: 5, idealSec: 8 },
    // PENDING: the GDD gives no combat numbers for this ghost. These follow
    // the other Map 01 attacker (Pocong Jeruk) until they are decided.
    damage: 10,
    range: 1.5,
    cooldown: 4,
    chaseSec: 15,
    searchSec: 6,
    walkSpeed: 1.1,
    chaseSpeed: 3.9,
  },
  pocong: {
    id: 'pocong',
    name: 'Pocong',
    category: 'aggressive',
    height: 1.8,
    footage: { minSec: 3, idealSec: 7 },
    damage: 10,
    range: 1.5,
    cooldown: 3,
    chaseSec: 12,
    searchSec: 5,
    walkSpeed: 1.4,
    chaseSpeed: 3.5,
  },
  kuntilanak: {
    id: 'kuntilanak',
    name: 'Kuntilanak',
    category: 'passive',
    height: 1.9,
    footage: { minSec: 3, idealSec: 7 },
    damage: 0,
    range: 0,
    cooldown: 14,
    chaseSec: 0,
    searchSec: 0,
    walkSpeed: 0,
    chaseSpeed: 0,
  },
  shadow: {
    id: 'shadow',
    name: 'Shadow Figure',
    category: 'passive',
    height: 2.3,
    footage: { minSec: 1.5, idealSec: 4 },
    damage: 0,
    range: 0,
    cooldown: 22,
    chaseSec: 0,
    searchSec: 0,
    walkSpeed: 0,
    chaseSpeed: 0,
  },
  leluhur: {
    id: 'leluhur', name: 'Roh Leluhur Penunggu Taru Menyan', category: 'aggressive', height: 2.1,
    footage: { minSec: 5, idealSec: 8 },
    // Damage, range, cooldown and chase follow the GDD. Speeds are tuning guesses.
    damage: 20, range: 2, cooldown: 3, chaseSec: 17, searchSec: 7, walkSpeed: 1.2, chaseSpeed: 4,
  },
  lost: {
    id: 'lost', name: 'Lost Spirit', category: 'passive', height: 1.7,
    footage: { minSec: 3, idealSec: 6 },
    damage: 0, range: 0, cooldown: 30, chaseSec: 0, searchSec: 0, walkSpeed: 1.3, chaseSpeed: 0,
  },
  whisper: {
    id: 'whisper', name: 'Whispering Entity', category: 'passive', height: 1.6,
    footage: { minSec: 4, idealSec: 8 },
    damage: 0, range: 0, cooldown: 25, chaseSec: 0, searchSec: 0, walkSpeed: 0, chaseSpeed: 0,
  },
  stalker: {
    id: 'stalker', name: 'Shadow Figure', category: 'passive', height: 2.3,
    footage: { minSec: 1.5, idealSec: 4 },
    damage: 0, range: 0, cooldown: 12, chaseSec: 0, searchSec: 0, walkSpeed: 0, chaseSpeed: 0,
  },
  // Map 03. Combat numbers follow GDD section 9. Speeds are tuning guesses.
  noni: {
    id: 'noni', name: 'Noni Belanda', category: 'aggressive', height: 1.8,
    footage: { minSec: 5, idealSec: 8 },
    damage: 20, range: 1.5, cooldown: 4, chaseSec: 18, searchSec: 8, walkSpeed: 1.1, chaseSpeed: 3.9,
  },
  'pocong-lawang': {
    id: 'pocong-lawang', name: 'Pocong', category: 'aggressive', height: 1.8,
    footage: { minSec: 3, idealSec: 7 },
    damage: 15, range: 1.5, cooldown: 3, chaseSec: 15, searchSec: 8, walkSpeed: 1.4, chaseSpeed: 3.5,
  },
  corridor: {
    id: 'corridor', name: 'Shadow Figure', category: 'passive', height: 2.3,
    footage: { minSec: 1.5, idealSec: 4 },
    damage: 0, range: 0, cooldown: 16, chaseSec: 0, searchSec: 0, walkSpeed: 0, chaseSpeed: 0,
  },
  echo: {
    id: 'echo', name: 'Whispering Entity', category: 'passive', height: 1.6,
    footage: { minSec: 4, idealSec: 8 },
    damage: 0, range: 0, cooldown: 18, chaseSec: 0, searchSec: 0, walkSpeed: 0, chaseSpeed: 0,
  },
}
