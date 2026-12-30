import { useEffect, useId, useState } from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Switch } from '@/components/ui/switch'
import type { Settings } from '../core/save'
import { formatPercent } from './format'

type NumberKey = 'master' | 'music' | 'sfx' | 'sensitivity' | 'brightness' | 'renderScale'

const SLIDERS: {
  key: NumberKey
  label: string
  min: number
  max: number
  step: number
  show: (v: number) => string
}[] = [
  { key: 'master', label: 'Master volume', min: 0, max: 1, step: 0.05, show: formatPercent },
  { key: 'music', label: 'Music volume', min: 0, max: 1, step: 0.05, show: formatPercent },
  { key: 'sfx', label: 'SFX volume', min: 0, max: 1, step: 0.05, show: formatPercent },
  { key: 'sensitivity', label: 'Mouse sensitivity', min: 0.2, max: 3, step: 0.1, show: (v) => `${v.toFixed(1)}x` },
  { key: 'brightness', label: 'Kecerahan', min: 0.6, max: 2, step: 0.05, show: formatPercent },
  { key: 'renderScale', label: 'Resolution scale', min: 0.5, max: 1, step: 0.05, show: formatPercent },
]

const QUALITY: { value: Settings['quality']; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
]

export function SettingsPanel({
  open,
  settings,
  onChange,
  onReset,
  onClose,
}: {
  open: boolean
  settings: Settings
  onChange: (s: Settings) => void
  onReset: () => void
  onClose: () => void
}) {
  const id = useId()
  const [fullscreen, setFullscreen] = useState(false)
  const [canFullscreen, setCanFullscreen] = useState(false)

  useEffect(() => {
    setCanFullscreen(document.fullscreenEnabled)
    const sync = () => setFullscreen(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  const toggleFullscreen = (on: boolean) => {
    const change = on ? document.documentElement.requestFullscreen() : document.exitFullscreen()
    change.catch(() => setFullscreen(!!document.fullscreenElement))
  }

  const toggles = [
    {
      key: 'fullscreen',
      label: 'Fullscreen',
      help: canFullscreen ? null : 'Tidak didukung di jendela ini.',
      value: fullscreen,
      disabled: !canFullscreen,
      set: toggleFullscreen,
    },
    {
      key: 'motion',
      label: 'Kurangi guncangan kamera',
      help: null,
      value: settings.reducedMotion,
      disabled: false,
      set: (reducedMotion: boolean) => onChange({ ...settings, reducedMotion }),
    },
    {
      key: 'hints',
      label: 'Control hints',
      help: null,
      value: settings.hints,
      disabled: false,
      set: (hints: boolean) => onChange({ ...settings, hints }),
    },
  ]

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-5xl leading-none font-black">Settings</DialogTitle>
          <DialogDescription className="text-base">
            Perubahan langsung berlaku dan tersimpan di browser ini.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-x-10 gap-y-5 text-lg sm:grid-cols-2">
          {SLIDERS.map((s) => (
            <div key={s.key} className="space-y-1">
              <div className="flex justify-between gap-4">
                <label htmlFor={`${id}-${s.key}`}>{s.label}</label>
                <output htmlFor={`${id}-${s.key}`} className="tabular-nums">
                  {s.show(settings[s.key])}
                </output>
              </div>
              <input
                id={`${id}-${s.key}`}
                type="range"
                min={s.min}
                max={s.max}
                step={s.step}
                value={settings[s.key]}
                onChange={(e) => onChange({ ...settings, [s.key]: Number(e.target.value) })}
                className="w-full cursor-pointer accent-lamp"
              />
            </div>
          ))}
          <fieldset className="space-y-2">
            <legend>Graphics quality</legend>
            <div className="flex gap-2">
              {QUALITY.map((q) => (
                <Button
                  key={q.value}
                  type="button"
                  variant={settings.quality === q.value ? 'default' : 'outline'}
                  aria-pressed={settings.quality === q.value}
                  onClick={() => onChange({ ...settings, quality: q.value })}
                >
                  {q.label}
                </Button>
              ))}
            </div>
            <p className="text-base leading-snug text-muted-foreground">
              Low mematikan bayangan senter dan cocok untuk GPU terintegrasi.
            </p>
          </fieldset>
          <div className="space-y-4">
            {toggles.map((t) => (
              <div key={t.key} className="flex items-center justify-between gap-4">
                <label htmlFor={`${id}-${t.key}`}>
                  {t.label}
                  {t.help && <span className="block text-base text-muted-foreground">{t.help}</span>}
                </label>
                <Switch id={`${id}-${t.key}`} checked={t.value} disabled={t.disabled} onCheckedChange={t.set} />
              </div>
            ))}
          </div>
        </div>
        <div className="flex justify-between pt-2">
          <Button variant="ghost" onClick={onReset}>
            Reset settings
          </Button>
          <Button data-back onClick={onClose}>
            Selesai
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
