import { useCallback, useEffect, useRef, useState } from 'react'
import { MAPS, nextMap, type MapId } from '../config/maps'
import {
  createSave,
  DEFAULT_SETTINGS,
  loadSave,
  writeSave,
  type LoadResult,
  type SaveData,
  type Settings,
} from '../core/save'
import type { Engine, EngineMode } from '../engine/engine'
import type { MissionResult } from '../systems/score'
import { BootScreen } from './BootScreen'
import { Briefing } from './Briefing'
import { Credits } from './Credits'
import { FinalEnding } from './FinalEnding'
import { GameLayer } from './GameLayer'
import { MainMenu } from './MainMenu'
import { MapSelect } from './MapSelect'
import { Results } from './Results'
import { SettingsPanel } from './SettingsPanel'

type Screen = 'boot' | 'menu' | 'maps' | 'briefing' | 'game' | 'results' | 'ending' | 'credits'

/** Adds a finished run to the save and flags a new best score. */
function recordResult(save: SaveData, result: MissionResult) {
  const { mapId } = result
  const best = save.bestScore[mapId] ?? 0
  const newBest = result.status === 'complete' && result.score.total > best
  const unlocks = result.status === 'complete' ? nextMap(mapId)?.id : undefined
  const next: SaveData = {
    ...save,
    lastMap: mapId,
    evidence: {
      ...save.evidence,
      [mapId]: [
        ...new Set([...(save.evidence[mapId] ?? []), ...result.evidence.map((e) => e.id)]),
      ],
    },
  }
  if (result.status === 'complete') {
    next.completed = [...new Set([...save.completed, mapId])]
    if (unlocks) next.unlocked = [...new Set([...save.unlocked, unlocks])]
  }
  if (newBest) next.bestScore = { ...save.bestScore, [mapId]: result.score.total }
  return { save: next, result: { ...result, newBest } }
}

export function HauntedContent() {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [engine, setEngine] = useState<Engine | null>(null)
  const [failed, setFailed] = useState(false)
  const [screen, setScreen] = useState<Screen>('boot')
  const [mode, setMode] = useState<EngineMode>('menu')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [mapId, setMapId] = useState<MapId>('jeruk-purut')
  const [save, setSave] = useState<SaveData>(() => createSave())
  const [saveStatus, setSaveStatus] = useState<LoadResult['status']>('empty')
  const [result, setResult] = useState<MissionResult | null>(null)
  const saveRef = useRef(save)

  const updateSave = useCallback((next: SaveData) => {
    saveRef.current = next
    setSave(next)
    if (!writeSave(next)) setSaveStatus('unavailable')
  }, [])

  useEffect(() => {
    const loaded = loadSave()
    saveRef.current = loaded.data
    setSave(loaded.data)
    setSaveStatus(loaded.status)

    let live: Engine | null = null
    let cancelled = false
    import('../engine/engine')
      .then(({ Engine }) => {
        if (cancelled || !canvas.current) return
        live = new Engine(canvas.current, saveRef.current.settings)
        live.events.on('mode', setMode)
        live.events.on('result', (raw) => {
          const recorded = recordResult(saveRef.current, raw)
          updateSave(recorded.save)
          setResult(recorded.result)
          setScreen('results')
        })
        setEngine(live)
      })
      .catch((error: unknown) => {
        console.error('Engine failed to start', error)
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
      live?.dispose()
    }
  }, [updateSave])

  const changeSettings = (settings: Settings) => {
    updateSave({ ...saveRef.current, settings })
    engine?.applySettings(settings)
  }

  const toMenu = () => {
    engine?.showMenu()
    setResult(null)
    setScreen('menu')
  }

  const start = () => {
    if (!engine) return
    updateSave({ ...saveRef.current, started: true, lastMap: mapId })
    setScreen('game')
    engine.startMission(mapId)
  }

  // One place for button sounds, so every control gets feedback.
  const hovered = useRef<Element | null>(null)
  const onPointerOver = (e: React.PointerEvent) => {
    const button = (e.target as Element).closest?.('button:not(:disabled)') ?? null
    if (button && button !== hovered.current) engine?.audio.ui('hover')
    hovered.current = button
  }
  const onClickCapture = (e: React.MouseEvent) => {
    engine?.audio.unlock()
    const button = (e.target as Element).closest?.('button:not(:disabled)')
    if (button) engine?.audio.ui(button.hasAttribute('data-back') ? 'back' : 'select')
  }

  return (
    <main className="game-root" onPointerOver={onPointerOver} onClickCapture={onClickCapture}>
      <canvas ref={canvas} className="game-canvas" aria-label="Tampilan permainan 3D" />

      {screen === 'boot' && (
        <BootScreen
          ready={!!engine}
          failed={failed}
          onEnter={() => {
            engine?.audio.setMode('menu', true)
            setScreen('menu')
          }}
        />
      )}
      {screen === 'menu' && (
        <MainMenu
          save={save}
          saveStatus={saveStatus}
          onNewGame={() => {
            updateSave({ ...createSave(saveRef.current.settings), started: true })
            setMapId('jeruk-purut')
            setScreen('briefing')
          }}
          onContinue={() => setScreen('maps')}
          onMaps={() => setScreen('maps')}
          onSettings={() => setSettingsOpen(true)}
          onCredits={() => {
            engine?.audio.setMode('credits', true)
            setScreen('credits')
          }}
        />
      )}
      {screen === 'maps' && (
        <MapSelect
          save={save}
          onBack={() => setScreen('menu')}
          onSelect={(id) => {
            setMapId(id)
            setScreen('briefing')
          }}
        />
      )}
      {screen === 'briefing' && (
        <Briefing mapId={mapId} onBack={() => setScreen('maps')} onStart={start} />
      )}
      {screen === 'game' && engine && (
        <GameLayer
          engine={engine}
          mode={mode}
          onSettings={() => setSettingsOpen(true)}
          onQuit={toMenu}
        />
      )}
      {screen === 'results' && result && (
        <Results
          result={result}
          onRetry={() => {
            setScreen('game')
            engine?.restart()
          }}
          onMaps={() => {
            engine?.showMenu()
            setScreen('maps')
          }}
          onMenu={toMenu}
          onEnding={
            result.status === 'complete' && MAPS.every((m) => save.completed.includes(m.id))
              ? () => {
                  engine?.showMenu()
                  engine?.audio.setMode('credits', true)
                  setScreen('ending')
                }
              : undefined
          }
        />
      )}
      {screen === 'ending' && <FinalEnding onDone={() => setScreen('credits')} />}
      {screen === 'credits' && <Credits onDone={toMenu} />}

      <SettingsPanel
        open={settingsOpen}
        settings={save.settings}
        onChange={changeSettings}
        onReset={() => changeSettings(DEFAULT_SETTINGS)}
        onClose={() => setSettingsOpen(false)}
      />
    </main>
  )
}
