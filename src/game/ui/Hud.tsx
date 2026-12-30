import {
  Battery,
  BatteryLow,
  Check,
  Circle,
  Eye,
  Flashlight,
  FlashlightOff,
  Heart,
  HeartPulse,
  ThumbsUp,
  TriangleAlert,
  Zap,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { BATTERY } from '../config/tuning'
import type { HudState } from '../engine/hud'
import { formatNumber, formatPercent, formatTime } from './format'
import type { TimedNotice } from './GameLayer'

export function Hud({
  hud,
  notices,
  caption,
}: {
  hud: HudState
  notices: TimedNotice[]
  caption: string | null
}) {
  const [showFps, setShowFps] = useState(false)
  useEffect(() => {
    setShowFps(new URLSearchParams(window.location.search).has('fps'))
  }, [])

  return (
    <div className="hud-text pointer-events-none absolute inset-0">
      {hud.danger && <div className="danger-edge absolute inset-0" />}
      {hud.camera.raised && <Viewfinder camera={hud.camera} />}
      {hud.hits > 0 && <div key={hud.hits} className="hit-flash absolute inset-0" />}

      <div className="absolute inset-0 p-5 sm:p-7">
        <Objectives hud={hud} />
        <Compass hud={hud} notices={notices} />
        <Stream stream={hud.stream} />
        <Vitals hud={hud} />

        <div className="absolute inset-x-0 bottom-7 flex flex-col items-center gap-2 px-72 text-center">
          {hud.danger && (
            <p className="flex items-center gap-2 text-xl font-bold">
              <TriangleAlert aria-hidden className="size-5 text-lamp" /> Lari
            </p>
          )}
          {caption && <p className="bg-background/75 px-3 py-1 text-lg italic">[{caption}]</p>}
          {hud.prompt && (
            <p className={`text-xl ${hud.prompt.ready ? '' : 'text-muted-foreground'}`}>
              <kbd className="mr-2 border border-current px-2 py-0.5 font-mono text-sm">E</kbd>
              {hud.prompt.text}
              {!hud.prompt.ready && ' (belum bisa)'}
            </p>
          )}
          {hud.hint && !hud.prompt && <p className="text-lg text-pretty">{hud.hint}</p>}
        </div>

        <div className="absolute right-7 bottom-7 flex items-center gap-4 text-base">
          {showFps && <span className="font-mono text-xs">{Math.round(hud.fps)} FPS</span>}
          <span className="flex items-center gap-2">
            {hud.torch ? (
              <Flashlight aria-hidden className="size-5 text-lamp" />
            ) : (
              <FlashlightOff aria-hidden className="size-5" />
            )}
            {hud.torch ? 'Senter nyala' : 'Senter mati'}
          </span>
        </div>
      </div>
    </div>
  )
}

function Objectives({ hud }: { hud: HudState }) {
  return (
    <div className="absolute top-7 left-7 w-72 space-y-2">
      <p className="text-xl leading-tight font-bold text-balance">{hud.objective}</p>
      <ul className="space-y-1">
        {hud.sides.map((s) => {
          const done = s.have >= s.need
          return (
            <li key={s.id} className={`flex items-start gap-2 ${done ? 'text-spirit' : 'text-foreground/80'}`}>
              {done ? (
                <Check aria-label="Selesai" className="mt-1 size-4 shrink-0" />
              ) : (
                <Circle aria-hidden className="mt-1.5 size-3 shrink-0" />
              )}
              <span>
                {s.label}
                {s.need > 1 && ` ${s.have}/${s.need}`}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Compass({ hud, notices }: { hud: HudState; notices: TimedNotice[] }) {
  const { bearing, distance, label } = hud.compass
  const limit = Math.PI / 2
  const at = Math.max(-1, Math.min(1, bearing / limit))
  const turn = Math.abs(bearing) > limit ? (bearing > 0 ? 'putar kanan, ' : 'putar kiri, ') : ''
  return (
    <div className="absolute inset-x-0 top-7 flex flex-col items-center gap-4 px-80">
      <div className="w-60 text-center">
        <div className="relative h-3 border-b border-foreground/60">
          <span className="absolute bottom-0 left-1/2 h-1.5 w-px bg-foreground/60" />
          <span
            className="absolute bottom-0 left-1/2 -ml-1 size-2 rotate-45 bg-lamp"
            style={{ transform: `translateX(${at * 116}px) rotate(45deg)` }}
          />
        </div>
        <p className="mt-1.5 text-base">
          {label}, {turn}
          {Math.round(distance)} m
        </p>
      </div>
      <div aria-live="polite" className="flex flex-col items-center gap-2">
        {notices.map((n) => (
          <div key={n.id} className="rise max-w-sm bg-background/80 px-4 py-2 text-center">
            <p className={`text-lg leading-tight font-bold ${n.tone === 'evidence' ? 'text-spirit' : n.tone === 'info' ? '' : 'text-lamp'}`}>
              {n.title}
            </p>
            {n.detail && <p className="leading-snug">{n.detail}</p>}
          </div>
        ))}
      </div>
    </div>
  )
}

function Stream({ stream }: { stream: HudState['stream'] }) {
  return (
    <div className="absolute top-7 right-7 w-64 space-y-3">
      <div className="flex items-center justify-end gap-4 text-lg font-bold">
        <span className="bg-destructive px-2 text-base text-destructive-foreground [text-shadow:none]">
          LIVE
        </span>
        <span className="flex items-center gap-1.5 tabular-nums" aria-label={`${stream.viewers} penonton`}>
          <Eye aria-hidden className="size-4" /> {formatNumber(stream.viewers)}
        </span>
        <span className="flex items-center gap-1.5 tabular-nums" aria-label={`${stream.likes} suka`}>
          <ThumbsUp aria-hidden className="size-4" /> {formatNumber(stream.likes)}
        </span>
      </div>
      <ul className="space-y-1.5 text-right leading-tight">
        {stream.comments.map((c, i) => (
          <li
            key={c.id}
            className="rise"
            style={{ opacity: 0.45 + (0.55 * (i + 1)) / stream.comments.length }}
          >
            <span className="font-bold text-lamp">{c.name}</span> {c.text}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Vitals({ hud }: { hud: HudState }) {
  return (
    <div className="absolute bottom-7 left-7 w-64 space-y-3">
      <Bar
        label="Health"
        note={hud.critical ? 'Kritis' : null}
        value={hud.health}
        color="bg-destructive"
        icon={
          hud.critical ? (
            <HeartPulse aria-hidden className="size-5 text-destructive" />
          ) : (
            <Heart aria-hidden className="size-5" />
          )
        }
      />
      <Bar
        label="Energy"
        note={hud.exhausted ? 'Kehabisan napas' : hud.lowEnergy ? 'Hampir habis' : null}
        value={hud.energy}
        color="bg-lamp"
        icon={<Zap aria-hidden className="size-5" />}
      />
      <Bar
        label="Baterai"
        note={hud.battery <= 0 ? 'Habis' : hud.battery <= BATTERY.low ? 'Lemah' : null}
        value={hud.battery}
        color="bg-spirit"
        icon={
          hud.battery <= BATTERY.low ? (
            <BatteryLow aria-hidden className="size-5 text-lamp" />
          ) : (
            <Battery aria-hidden className="size-5" />
          )
        }
      />
    </div>
  )
}

function Bar({
  label,
  note,
  value,
  color,
  icon,
}: {
  label: string
  note: string | null
  value: number
  color: string
  icon: React.ReactNode
}) {
  return (
    <div>
      <div className="flex items-center gap-2 text-base">
        {icon}
        <span>{label}</span>
        {note && <strong className="text-lamp">{note}</strong>}
        <span className="ml-auto font-bold tabular-nums">{Math.ceil(value)}</span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden bg-background/80 outline outline-foreground/35">
        <div
          className={`h-full origin-left ${color} transition-transform duration-150`}
          style={{ transform: `scaleX(${Math.max(0, value) / 100})` }}
        />
      </div>
    </div>
  )
}

function Viewfinder({ camera }: { camera: HudState['camera'] }) {
  const { subject } = camera
  return (
    <div className="absolute inset-0">
      <div className="scanlines absolute inset-0" />
      <div className="absolute inset-x-[15%] inset-y-[14%]">
        {['top-0 left-0 border-t-2 border-l-2', 'top-0 right-0 border-t-2 border-r-2', 'bottom-0 left-0 border-b-2 border-l-2', 'right-0 bottom-0 border-r-2 border-b-2'].map(
          (corner) => (
            <span key={corner} className={`absolute size-9 border-foreground/85 ${corner}`} />
          ),
        )}
        <span className="absolute top-1/2 left-1/2 h-px w-5 -translate-x-1/2 bg-foreground/80" />
        <span className="absolute top-1/2 left-1/2 h-5 w-px -translate-y-1/2 bg-foreground/80" />

        <div className="absolute bottom-3 left-4 space-y-1 font-mono text-xs">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <span
              className={`size-3 rounded-full ${camera.recording ? 'bg-destructive' : 'border border-foreground'}`}
            />
            {camera.recording ? `REC ${formatTime(camera.clipSec)}` : 'STBY'}
          </p>
        </div>
        <div className="absolute right-4 bottom-3 flex items-center gap-5 font-mono text-xs">
          {camera.nightVision && <span>NIGHT</span>}
          <span>Stabil {formatPercent(camera.stability)}</span>
          <span className="text-sm font-semibold">{camera.zoom.toFixed(1)}x</span>
        </div>

        {subject && !subject.screen && (
          <p className="absolute inset-x-0 bottom-12 text-center text-lg">
            Suara: {subject.name}
            {camera.recording && ` ${formatPercent(subject.progress)}`}
          </p>
        )}
      </div>

      {subject?.screen && (
        <div
          className="absolute"
          style={{ left: `${subject.screen.x * 100}%`, top: `${subject.screen.y * 100}%` }}
        >
          <div
            className={`absolute -top-14 -left-10 h-28 w-20 border ${subject.valid ? 'border-spirit' : 'border-foreground/70 border-dashed'}`}
          />
          <div className="absolute top-16 -left-20 w-40 text-center text-sm leading-tight">
            <p className="text-base font-bold">{subject.kind === 'anomaly' ? 'Gangguan' : subject.name}</p>
            {camera.recording && (
              <>
                <div className="mx-auto my-1 h-1 w-24 overflow-hidden bg-background/80">
                  <div
                    className={`h-full origin-left ${subject.valid ? 'bg-spirit' : 'bg-foreground'}`}
                    style={{ transform: `scaleX(${subject.progress})` }}
                  />
                </div>
                <p>
                  {subject.valid ? 'Valid, ' : ''}kualitas {formatPercent(subject.quality)}
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
