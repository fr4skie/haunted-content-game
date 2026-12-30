import { Button } from '@/components/ui/button'

export function BootScreen({
  ready,
  failed,
  onEnter,
}: {
  ready: boolean
  failed: boolean
  onEnter: () => void
}) {
  return (
    <section className="absolute inset-0 flex items-end bg-background px-6 py-12 sm:px-16 sm:py-16">
      <div className="max-w-xl space-y-6">
        <h1 className="font-display text-6xl leading-[0.85] font-black sm:text-7xl">
          Haunted Content
        </h1>
        {failed ? (
          <div role="alert" className="space-y-3 text-lg">
            <p>
              Tampilan 3D tidak bisa dimulai. Pastikan akselerasi hardware (WebGL)
              aktif di Chrome atau Edge desktop, lalu muat ulang halaman ini.
            </p>
            <Button size="lg" onClick={() => window.location.reload()}>
              Muat ulang
            </Button>
          </div>
        ) : (
          <>
            <p className="text-lg text-pretty text-muted-foreground">
              Game ini berisi adegan horor, kemunculan mendadak, dan suara keras.
              Semua hantu dan ceritanya fiksi, bukan klaim tentang tempat, sejarah,
              atau kepercayaan masyarakat setempat.
            </p>
            <p className="text-lg text-muted-foreground">
              Paling enak dengan headphone, keyboard, dan mouse.
            </p>
            <Button size="lg" disabled={!ready} onClick={onEnter} autoFocus>
              {ready ? 'Masuk' : 'Menyiapkan makam…'}
            </Button>
          </>
        )}
      </div>
    </section>
  )
}
