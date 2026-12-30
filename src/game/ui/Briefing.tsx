import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getMap, type MapId } from '../config/maps'
import { mapImage } from './format'

const CONTROLS: [string, string][] = [
  ['W A S D', 'Bergerak'],
  ['Mouse', 'Melihat'],
  ['Shift kiri', 'Sprint'],
  ['E', 'Interaksi'],
  ['I', 'Inventory'],
  ['Klik kiri', 'Mulai atau berhenti merekam'],
  ['Klik kanan', 'Angkat atau turunkan kamera'],
  ['Scroll', 'Zoom kamera'],
  ['F', 'Senter'],
  ['N', 'Night vision, saat kamera terangkat'],
  ['Esc', 'Pause'],
]

export function Briefing({
  mapId,
  onBack,
  onStart,
}: {
  mapId: MapId
  onBack: () => void
  onStart: () => void
}) {
  const map = getMap(mapId)
  const { mission } = map
  return (
    <section className="absolute inset-0 overflow-y-auto bg-background">
      <img
        src={mapImage(map.image, 1600)}
        alt=""
        className="fixed inset-0 h-full w-full object-cover opacity-35"
      />
      <div className="fixed inset-0 bg-linear-to-r from-background via-background/70 to-background/50" />
      <div className="relative mx-auto flex min-h-full max-w-content flex-col gap-8 px-6 py-6 sm:px-12 sm:py-10">
        <Button variant="ghost" data-back onClick={onBack} className="-ml-3 self-start text-base">
          <ArrowLeft aria-hidden /> Pilih lokasi
        </Button>
        <div className="my-auto grid gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:gap-16">
          <div className="rise space-y-6">
            <h1 className="font-display text-6xl leading-[0.85] font-black sm:text-7xl">
              {map.name}
            </h1>
            <p className="max-w-xl text-xl text-pretty">{map.intro}</p>
            {mission ? (
              <>
                <div className="space-y-2 text-lg">
                  <h2 className="text-xl font-bold">Wajib</h2>
                  <ol className="list-decimal space-y-1 pl-6">
                    <li>{mission.objectives.encounter}.</li>
                    <li>{mission.objectives.extract}.</li>
                  </ol>
                </div>
                <div className="space-y-2 text-lg">
                  <h2 className="text-xl font-bold">Tambahan, untuk skor</h2>
                  <ul className="list-disc space-y-1 pl-6 text-muted-foreground">
                    {mission.sides.map((side) => (
                      <li key={side.id}>
                        {side.label}
                        {side.need > 1 && ` (${side.need})`}
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            ) : (
              <p className="text-lg text-muted-foreground">Misi untuk lokasi ini belum tersedia.</p>
            )}
            <Button size="lg" onClick={onStart} disabled={!mission || !map.playable} autoFocus>
              Start Mission
            </Button>
            <p className="hidden text-lamp pointer-coarse:block">
              Game ini butuh keyboard dan mouse. Kontrol sentuh belum tersedia.
            </p>
          </div>
          <div className="rise" style={{ animationDelay: '90ms' }}>
            <h2 className="mb-3 text-xl font-bold">Kontrol</h2>
            <dl className="divide-y divide-border border-y border-border">
              {CONTROLS.map(([key, action]) => (
                <div key={key} className="grid grid-cols-[8.5rem_1fr] gap-4 py-2">
                  <dt className="pt-0.5 font-mono text-xs font-semibold text-lamp">{key}</dt>
                  <dd className="text-lg leading-tight">{action}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>
    </section>
  )
}
