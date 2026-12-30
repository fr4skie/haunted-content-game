import { useEffect, useRef, useState } from 'react'
import type { LoadResult, SaveData } from '../core/save'
import { ConfirmDialog } from './ConfirmDialog'

const SAVE_MESSAGE: Partial<Record<LoadResult['status'], string>> = {
  reset: 'Data simpanan lama tidak terbaca, jadi progres dimulai dari awal.',
  unavailable: 'Browser ini memblokir penyimpanan. Progres hilang saat tab ditutup.',
}

export function MainMenu({
  save,
  saveStatus,
  onNewGame,
  onContinue,
  onMaps,
  onSettings,
  onCredits,
}: {
  save: SaveData
  saveStatus: LoadResult['status']
  onNewGame: () => void
  onContinue: () => void
  onMaps: () => void
  onSettings: () => void
  onCredits: () => void
}) {
  const nav = useRef<HTMLElement>(null)
  const [dialog, setDialog] = useState<'new' | 'quit' | null>(null)

  useEffect(() => {
    nav.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
  }, [])

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (!step || !nav.current) return
    e.preventDefault()
    const items = [...nav.current.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')]
    const at = items.indexOf(document.activeElement as HTMLButtonElement)
    items[(at + step + items.length) % items.length]?.focus()
  }

  const quit = () => {
    window.close()
    // Browsers only close tabs that a script opened, so explain the way out.
    setDialog('quit')
  }

  const items = [
    { label: 'Continue', run: onContinue, off: !save.started },
    { label: 'New Game', run: () => (save.started ? setDialog('new') : onNewGame()) },
    { label: 'Map Selection', run: onMaps },
    { label: 'Settings', run: onSettings },
    { label: 'Credits', run: onCredits },
    { label: 'Quit Game', run: quit },
  ]

  return (
    <section className="menu-shade absolute inset-0 overflow-y-auto">
      <div className="flex min-h-full flex-col justify-between gap-8 px-8 py-8 sm:px-16 sm:py-12">
        <h1 className="rise font-display text-[clamp(4rem,min(13vw,24vh),12rem)] leading-[0.74] font-black">
          Haunted
          <br />
          Content
        </h1>
        <nav ref={nav} aria-label="Menu utama" onKeyDown={onKeyDown}>
          <ul className="space-y-1">
            {items.map((item, i) => (
              <li key={item.label} className="rise" style={{ animationDelay: `${120 + i * 55}ms` }}>
                <button
                  type="button"
                  disabled={item.off}
                  onClick={item.run}
                  className="menu-item cursor-pointer rounded-sm text-2xl font-medium outline-none disabled:cursor-not-allowed disabled:text-muted-foreground/60 sm:text-3xl"
                >
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </nav>
        <p className="max-w-md text-muted-foreground">
          {SAVE_MESSAGE[saveStatus] ??
            'Progres tersimpan di browser ini. Menghapus data browser juga menghapusnya.'}
        </p>
      </div>
      <ConfirmDialog
        open={dialog === 'new'}
        title="Mulai dari awal?"
        description="Map yang terbuka, bukti, dan skor terbaik akan dihapus. Pengaturanmu tetap."
        confirm="Hapus dan mulai"
        onConfirm={onNewGame}
        onClose={() => setDialog(null)}
      />
      <ConfirmDialog
        open={dialog === 'quit'}
        title="Sampai siaran berikutnya"
        description="Browser tidak mengizinkan game menutup tab ini. Progresmu sudah tersimpan, jadi tab bisa langsung kamu tutup."
        onClose={() => setDialog(null)}
      />
    </section>
  )
}
