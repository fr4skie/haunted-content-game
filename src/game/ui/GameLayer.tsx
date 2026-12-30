import { useEffect, useState } from 'react'
import type { Engine, EngineMode } from '../engine/engine'
import type { HudState, Notice } from '../engine/hud'
import { ConfirmDialog } from './ConfirmDialog'
import { Hud } from './Hud'
import { InventoryPanel } from './InventoryPanel'

export interface TimedNotice extends Notice {
  id: number
}

let noticeId = 0

export function GameLayer({
  engine,
  mode,
  onSettings,
  onQuit,
}: {
  engine: Engine
  mode: EngineMode
  onSettings: () => void
  onQuit: () => void
}) {
  const [hud, setHud] = useState<HudState | null>(null)
  const [notices, setNotices] = useState<TimedNotice[]>([])
  const [caption, setCaption] = useState<{ id: number; text: string } | null>(null)

  useEffect(() => {
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const later = (fn: () => void, ms: number) => {
      const timer = setTimeout(() => {
        timers.delete(timer)
        fn()
      }, ms)
      timers.add(timer)
    }
    const off = [
      engine.events.on('hud', setHud),
      engine.events.on('notice', (notice) => {
        const id = ++noticeId
        setNotices((list) => [...list, { ...notice, id }].slice(-3))
        later(() => setNotices((list) => list.filter((n) => n.id !== id)), 5200)
      }),
      engine.events.on('caption', (text) => {
        const id = ++noticeId
        setCaption({ id, text })
        later(() => setCaption((c) => (c?.id === id ? null : c)), 3200)
      }),
    ]
    return () => {
      off.forEach((fn) => fn())
      timers.forEach(clearTimeout)
    }
  }, [engine])

  if (!hud) return null
  return (
    <>
      <Hud hud={hud} notices={notices} caption={caption?.text ?? null} />
      {mode === 'inventory' && <InventoryPanel hud={hud} engine={engine} />}
      {mode === 'paused' && (
        <PauseMenu
          hud={hud}
          onResume={() => engine.resume()}
          onRestart={() => {
            setNotices([])
            engine.restart()
          }}
          onSettings={onSettings}
          onQuit={onQuit}
        />
      )}
    </>
  )
}

function PauseMenu({
  hud,
  onResume,
  onRestart,
  onSettings,
  onQuit,
}: {
  hud: HudState
  onResume: () => void
  onRestart: () => void
  onSettings: () => void
  onQuit: () => void
}) {
  const [confirm, setConfirm] = useState<'restart' | 'quit' | null>(null)
  return (
    <section
      aria-label="Pause"
      className="absolute inset-0 flex items-center bg-background/85 px-8 sm:px-16"
    >
      <div className="rise w-full max-w-md space-y-8">
        <div className="space-y-2">
          <h1 className="font-display text-7xl leading-[0.85] font-black">Pause</h1>
          <p className="text-lg text-muted-foreground">{hud.objective}</p>
        </div>
        <div className="flex flex-col items-start gap-1">
          {[
            { label: 'Resume', run: onResume },
            { label: 'Restart Mission', run: () => setConfirm('restart') },
            { label: 'Settings', run: onSettings },
            { label: 'Return to Main Menu', run: () => setConfirm('quit') },
          ].map((item, i) => (
            <button
              key={item.label}
              type="button"
              autoFocus={i === 0}
              onClick={item.run}
              className="menu-item cursor-pointer text-2xl font-medium outline-none sm:text-3xl"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <ConfirmDialog
        open={confirm === 'restart'}
        title="Ulangi misi?"
        description="Semua bukti dari siaran ini hilang dan kamu mulai lagi dari gerbang selatan."
        confirm="Ulangi misi"
        onConfirm={onRestart}
        onClose={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'quit'}
        title="Tinggalkan siaran?"
        description="Bukti dari misi ini tidak disimpan."
        confirm="Kembali ke menu"
        onConfirm={onQuit}
        onClose={() => setConfirm(null)}
      />
    </section>
  )
}

