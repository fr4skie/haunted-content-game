import { BatteryCharging, BookOpen, BriefcaseMedical, CupSoda, Gem, KeyRound, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { ITEMS, type ItemId } from '../config/items'
import type { Engine } from '../engine/engine'
import type { HudState } from '../engine/hud'

const ICONS: Record<ItemId, typeof X> = {
  'first-aid': BriefcaseMedical,
  'energy-drink': CupSoda,
  'keeper-notes': BookOpen,
  'old-rosary': Gem,
  battery: BatteryCharging,
  'gate-key': KeyRound,
}

export function InventoryPanel({ hud, engine }: { hud: HudState; engine: Engine }) {
  const [chosen, setChosen] = useState(() => Math.max(0, hud.slots.findIndex(Boolean)))
  const [problem, setProblem] = useState<string | null>(null)
  const slot = hud.slots[chosen] ?? null
  const item = slot ? ITEMS[slot.item] : null

  useEffect(() => setProblem(null), [chosen])

  return (
    <section
      aria-label="Inventory"
      className="absolute inset-0 grid place-items-center bg-background/70 p-6"
    >
      <div className="rise w-full max-w-3xl border border-border bg-card p-6 sm:p-8">
        <div className="mb-6 flex items-center justify-between">
          <h1 className="font-display text-5xl leading-none font-black">Inventory</h1>
          <Button variant="ghost" size="icon" data-back onClick={() => engine.closeInventory()} aria-label="Tutup inventory">
            <X aria-hidden />
          </Button>
        </div>
        <div className="grid gap-8 sm:grid-cols-[1.3fr_1fr]">
          <ul className="grid grid-cols-4 gap-2">
            {hud.slots.map((s, i) => {
              const Icon = s ? ICONS[s.item] : null
              return (
                <li key={i}>
                  <button
                    type="button"
                    aria-pressed={i === chosen}
                    aria-label={s ? `${ITEMS[s.item].name}, ${s.count}` : `Slot ${i + 1}, kosong`}
                    onClick={() => setChosen(i)}
                    className={`relative grid aspect-square w-full cursor-pointer place-items-center rounded-sm border transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                      i === chosen ? 'border-foreground bg-secondary' : 'border-border bg-muted hover:border-foreground/50'
                    }`}
                  >
                    {Icon && <Icon aria-hidden className="size-8" strokeWidth={1.5} />}
                    {s && <span className="absolute right-1.5 bottom-1 text-sm font-bold">{s.count}</span>}
                  </button>
                </li>
              )
            })}
          </ul>
          <div className="flex min-h-44 flex-col gap-3">
            {item ? (
              <>
                <h2 className="text-2xl leading-tight font-bold">{item.name}</h2>
                <p className="text-lg text-pretty text-muted-foreground">{item.description}</p>
                {item.effect ? (
                  <Button className="mt-auto self-start" onClick={() => setProblem(engine.useItem(chosen))}>
                    Pakai
                  </Button>
                ) : (
                  <p className="mt-auto">
                    {item.category === 'key'
                      ? 'Kunci dipakai otomatis saat membuka jalan keluar.'
                      : 'Barang bukti, tidak bisa dipakai.'}
                  </p>
                )}
              </>
            ) : (
              <p className="text-lg text-muted-foreground">
                {hud.slots.some(Boolean)
                  ? 'Slot ini kosong.'
                  : 'Belum ada barang. Cari benda dengan lingkaran cahaya di tanah, lalu tekan E.'}
              </p>
            )}
            {problem && (
              <p role="alert" className="text-lamp">
                {problem}
              </p>
            )}
          </div>
        </div>
        <p className="mt-6 text-muted-foreground">
          Health {Math.ceil(hud.health)}, Energy {Math.ceil(hud.energy)}, Baterai {Math.ceil(hud.battery)}%. Tekan I untuk kembali.
        </p>
      </div>
    </section>
  )
}
