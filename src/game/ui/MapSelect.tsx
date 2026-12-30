import { useState } from 'react'
import { ArrowLeft, Check, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getMap, MAPS, type MapDef, type MapId } from '../config/maps'
import type { SaveData } from '../core/save'
import { formatNumber } from './format'

/** Drawn in code, so a thumbnail can never be a broken image. */
function MapArt({ id, className }: { id: MapId; className: string }) {
  const sky = { 'jeruk-purut': '#12251f', trunyan: '#102a3a', 'lawang-sewu': '#2a1c1a' }[id]
  return (
    <svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <rect width="160" height="90" fill={sky} />
      <circle cx="128" cy="20" r="9" fill="#e8e2c4" />
      {id === 'jeruk-purut' && (
        <g fill="#050b09">
          <path d="M0 70h160v20H0z" />
          {[18, 46, 74, 118, 142].map((x) => (
            <path key={x} d={`M${x} 72v-12a7 7 0 0 1 14 0v12z`} />
          ))}
          <path d="M92 72V44H74a14 14 0 0 1 12-20 17 17 0 0 1 28 0 14 14 0 0 1 10 20h-20v28z" />
        </g>
      )}
      {id === 'trunyan' && (
        <g fill="#06121a">
          <path d="M0 62 45 22l32 30 30-24 53 36v26H0z" />
          <path fill="#1d4a58" d="M0 62h160v28H0z" />
          <path d="M20 70h44l-7 7H27zM112 66V36H96a18 18 0 0 1 36-4 14 14 0 0 1-10 20h-2v14z" />
        </g>
      )}
      {id === 'lawang-sewu' && (
        <g fill="#0d0807">
          <path d="M8 90V34h24V18l12-10 12 10v16h48V18l12-10 12 10v16h24v56z" />
          {[18, 38, 58, 78, 98, 118, 138].map((x) => (
            <path key={x} fill="#b9863f" d={`M${x} 74V56a5 5 0 0 1 10 0v18z`} />
          ))}
        </g>
      )}
    </svg>
  )
}

function status(map: MapDef, save: SaveData) {
  if (!save.unlocked.includes(map.id)) {
    const previous = MAPS.find((m) => m.order === map.order - 1)
    return { open: false, text: `Terkunci. Selesaikan ${previous?.name} dulu.` }
  }
  if (!map.playable) return { open: false, text: 'Terbuka, tetapi lokasinya masih dibangun.' }
  if (save.completed.includes(map.id)) return { open: true, text: 'Selesai' }
  return { open: true, text: 'Siap dijelajahi' }
}

export function MapSelect({
  save,
  onBack,
  onSelect,
}: {
  save: SaveData
  onBack: () => void
  onSelect: (id: MapId) => void
}) {
  const [chosen, setChosen] = useState<MapId>('jeruk-purut')
  const map = getMap(chosen)
  const state = status(map, save)
  const best = save.bestScore[chosen]

  return (
    <section className="absolute inset-0 overflow-y-auto bg-background">
      <MapArt
        key={map.id}
        id={map.id}
        className="fixed inset-0 h-full w-full animate-in duration-700 fade-in motion-reduce:animate-none"
      />
      <div className="fixed inset-0 bg-linear-to-t from-background via-background/45 to-background/10" />

      <div className="relative flex min-h-full flex-col justify-between gap-10 px-6 py-6 sm:px-12 sm:py-10">
        <Button variant="ghost" data-back onClick={onBack} className="-ml-3 self-start text-base">
          <ArrowLeft aria-hidden /> Menu utama
        </Button>

        <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
          <div key={map.id} className="rise hud-text space-y-4">
            <h1 className="font-display text-6xl leading-[0.85] font-black sm:text-8xl">
              {map.name}
            </h1>
            <p className="text-lg">
              {map.region}. Tingkat {map.difficulty}, sekitar {map.duration}.
            </p>
            <p className="max-w-lg text-lg text-pretty">
              Target utama: <strong>{map.signature}</strong>. Juga terlihat di sini:{' '}
              {map.others.join(', ')}.
            </p>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 pt-2">
              <Button size="lg" disabled={!state.open} onClick={() => onSelect(map.id)}>
                {state.open ? 'Baca briefing' : 'Belum tersedia'}
              </Button>
              <p className="text-muted-foreground">
                {state.text}
                {best !== undefined && `. Skor terbaik ${formatNumber(best)}`}
              </p>
            </div>
          </div>

          <ul className="space-y-2" aria-label="Daftar lokasi">
            {MAPS.map((m) => {
              const s = status(m, save)
              const done = save.completed.includes(m.id)
              const active = m.id === chosen
              return (
                <li key={m.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => setChosen(m.id)}
                    className={`flex w-full cursor-pointer items-center gap-4 rounded-sm border p-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-ring motion-reduce:transition-none ${
                      active
                        ? 'border-foreground bg-card'
                        : 'border-border bg-card/70 hover:border-foreground/50 hover:bg-card'
                    }`}
                  >
                    <MapArt
                      id={m.id}
                      className={`h-16 w-28 shrink-0 rounded-[2px] ${s.open ? '' : 'opacity-50 grayscale'}`}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-xl font-bold">{m.name}</span>
                      <span className="block text-muted-foreground">
                        {m.difficulty}. {s.text}
                      </span>
                    </span>
                    {done ? (
                      <Check aria-hidden className="mr-2 size-5 shrink-0 text-spirit" />
                    ) : (
                      !s.open && <Lock aria-hidden className="mr-2 size-5 shrink-0 text-muted-foreground" />
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}
