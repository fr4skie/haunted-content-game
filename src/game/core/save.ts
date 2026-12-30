import { z } from 'zod'

const KEY = 'haunted-content-save'
const VERSION = 1

const mapId = z.enum(['jeruk-purut', 'trunyan', 'lawang-sewu'])

const settingsSchema = z.object({
  master: z.number().min(0).max(1),
  music: z.number().min(0).max(1),
  sfx: z.number().min(0).max(1),
  sensitivity: z.number().min(0.2).max(3),
  brightness: z.number().min(0.6).max(2),
  quality: z.enum(['low', 'medium', 'high']),
  renderScale: z.number().min(0.5).max(1),
  reducedMotion: z.boolean(),
  hints: z.boolean(),
})

const saveSchema = z.object({
  version: z.literal(VERSION),
  started: z.boolean(),
  unlocked: z.array(mapId),
  completed: z.array(mapId),
  bestScore: z.partialRecord(mapId, z.number()),
  evidence: z.partialRecord(mapId, z.array(z.string())),
  lastMap: mapId.nullable(),
  settings: settingsSchema,
})

export type Settings = z.infer<typeof settingsSchema>
export type SaveData = z.infer<typeof saveSchema>

export const DEFAULT_SETTINGS: Settings = {
  master: 0.8,
  music: 0.6,
  sfx: 0.9,
  sensitivity: 1,
  brightness: 1,
  quality: 'medium',
  renderScale: 0.85,
  reducedMotion: false,
  hints: true,
}

export const createSave = (settings = DEFAULT_SETTINGS): SaveData => ({
  version: VERSION,
  started: false,
  unlocked: ['jeruk-purut'],
  completed: [],
  bestScore: {},
  evidence: {},
  lastMap: null,
  settings,
})

export interface LoadResult {
  data: SaveData
  /** 'reset' means a damaged or outdated save was replaced with a fresh one. */
  status: 'ok' | 'empty' | 'reset' | 'unavailable'
}

export function loadSave(): LoadResult {
  let raw: string | null
  try {
    raw = window.localStorage.getItem(KEY)
  } catch {
    return { data: createSave(), status: 'unavailable' }
  }
  if (!raw) return { data: createSave(), status: 'empty' }
  try {
    const parsed: unknown = JSON.parse(raw)
    const result = saveSchema.safeParse(parsed)
    if (result.success) return { data: result.data, status: 'ok' }
    // Progress is unreadable, but the settings may still be intact.
    const settings = settingsSchema.safeParse(
      (parsed as { settings?: unknown } | null)?.settings,
    )
    return {
      data: createSave(settings.success ? settings.data : undefined),
      status: 'reset',
    }
  } catch {
    return { data: createSave(), status: 'reset' }
  }
}

/** Returns false when the browser refuses storage; the session still works. */
export function writeSave(data: SaveData): boolean {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}
