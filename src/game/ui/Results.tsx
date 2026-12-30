import { Check, Minus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getMap, nextMap } from '../config/maps'
import type { MissionResult } from '../systems/score'
import { formatNumber, formatPercent, formatTime } from './format'

export function Results({
  result,
  onRetry,
  onMaps,
  onMenu,
  onEnding,
}: {
  result: MissionResult
  onRetry: () => void
  onMaps: () => void
  onMenu: () => void
  /** Given only when this run finished and all maps are complete. */
  onEnding?: () => void
}) {
  const complete = result.status === 'complete'
  const next = nextMap(result.mapId)
  const { signature, score } = result

  return (
    <section className="absolute inset-0 overflow-y-auto bg-background/90">
      <div className="mx-auto grid min-h-full max-w-content content-center gap-10 px-6 py-10 sm:px-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] lg:gap-16">
        <div className="rise space-y-6">
          <div className="space-y-3">
            <h1 className="font-display text-7xl leading-[0.82] font-black sm:text-8xl">
              {complete ? 'Mission Complete' : 'Mission Failed'}
            </h1>
            <p className="text-xl">
              {getMap(result.mapId).name}, {formatTime(result.elapsed)}
            </p>
          </div>
          <div>
            <p className="font-display text-8xl leading-none font-bold tabular-nums">
              {formatNumber(score.total)}
            </p>
            <p className="text-lg text-muted-foreground">
              {result.newBest ? 'Skor terbaik baru' : 'Skor total'}
            </p>
          </div>
          {complete && next && (
            <p className="max-w-md text-lg text-pretty">
              <strong>{next.name} terbuka.</strong>{' '}
              {next.playable
                ? 'Siaran berikutnya menunggu.'
                : 'Lokasinya masih dibangun, dan progresmu sudah tersimpan untuk nanti.'}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            {onEnding && (
              <Button size="lg" onClick={onEnding} autoFocus>
                Lihat akhir cerita
              </Button>
            )}
            <Button size="lg" variant={onEnding ? 'outline' : 'default'} onClick={onMaps} autoFocus={!onEnding}>
              Map Selection
            </Button>
            <Button size="lg" variant="outline" onClick={onRetry}>
              Main lagi
            </Button>
            <Button size="lg" variant="ghost" data-back onClick={onMenu}>
              Main Menu
            </Button>
          </div>
        </div>

        <div className="rise space-y-8 text-lg" style={{ animationDelay: '110ms' }}>
          <dl className="divide-y divide-border border-y border-border">
            <Row
              label="Evidence"
              detail={
                signature
                  ? `${signature.name}: ${signature.tier}, ${formatPercent(signature.quality)}`
                  : 'Signature Ghost tidak terekam'
              }
              points={score.evidence}
            />
            <Row
              label="Audience"
              detail={`${formatNumber(result.viewers)} penonton puncak, ${formatNumber(result.likes)} suka, ${formatNumber(result.comments)} komentar`}
              points={score.engagement}
            />
            <Row
              label="Survival"
              detail={`${result.health} Health tersisa, ${result.hits} kali terkena serangan`}
              points={score.survival}
            />
            <Row
              label="Optional objectives"
              detail={`${result.sides.filter((s) => s.have >= s.need).length} dari ${result.sides.length} selesai`}
              points={score.optional}
            />
          </dl>

          <div>
            <h2 className="mb-2 text-xl font-bold">Bukti terkumpul: {result.evidence.length}</h2>
            {result.evidence.length ? (
              <table className="w-full text-left">
                <thead className="text-base text-muted-foreground">
                  <tr>
                    <th className="py-1 font-medium">Bukti</th>
                    <th className="py-1 font-medium">Kualitas</th>
                    <th className="py-1 text-right font-medium">Waktu</th>
                  </tr>
                </thead>
                <tbody>
                  {result.evidence.map((e) => (
                    <tr key={e.id} className="border-t border-border">
                      <td className="py-1.5 pr-3">{e.name}</td>
                      <td className="py-1.5 pr-3">
                        {e.kind === 'object' ? 'Ditemukan' : `${e.tier}, ${formatPercent(e.quality)}`}
                      </td>
                      <td className="py-1.5 text-right tabular-nums">{formatTime(e.atSec)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-muted-foreground">Tidak ada rekaman yang valid.</p>
            )}
          </div>

          <ul className="space-y-1">
            {result.sides.map((s) => {
              const done = s.have >= s.need
              const Icon = done ? Check : Minus
              return (
                <li key={s.id} className={`flex items-center gap-2 ${done ? '' : 'text-muted-foreground'}`}>
                  <Icon aria-label={done ? 'Selesai' : 'Belum selesai'} className="size-5 shrink-0" />
                  {s.label}, {s.have}/{s.need}
                </li>
              )
            })}
          </ul>
        </div>
      </div>
    </section>
  )
}

function Row({ label, detail, points }: { label: string; detail: string; points: number }) {
  return (
    <div className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 py-3">
      <dt className="text-xl font-bold">{label}</dt>
      <dd className="row-span-2 self-center text-2xl font-bold tabular-nums">{formatNumber(points)}</dd>
      <dd className="text-muted-foreground">{detail}</dd>
    </div>
  )
}
