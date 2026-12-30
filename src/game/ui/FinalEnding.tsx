import { useState } from 'react'
import { Button } from '@/components/ui/button'

const PAGES = [
  'Siaran terakhir berhenti tepat saat kamu melewati gerbang. Untuk pertama kalinya malam itu, kolom komentar ikut diam.',
  'Tiga lokasi, tiga sosok, ribuan penonton. Mereka meminta lokasi berikutnya sebelum napasmu kembali teratur.',
  'Kamu memutar ulang rekaman terakhir. Di belakangmu berdiri seorang perempuan bergaun putih. Ia tidak menyerang. Ia hanya menatap kamera.',
  'Kamu sadar, tidak semua yang terlihat harus dijadikan konten. Kamu mematikan siaran, lalu pulang.',
]

export function FinalEnding({ onDone }: { onDone: () => void }) {
  const [page, setPage] = useState(0)
  const last = page === PAGES.length - 1

  return (
    <section className="absolute inset-0 grid place-items-center overflow-y-auto bg-background px-6 py-10">
      <div className="w-full max-w-2xl space-y-10">
        <h1 className="font-display text-6xl leading-none font-black sm:text-7xl">Siaran Selesai</h1>
        <p key={page} className="rise min-h-40 text-2xl leading-relaxed text-pretty" aria-live="polite">
          {PAGES[page]}
        </p>
        <div className="flex flex-wrap gap-3">
          <Button size="lg" autoFocus onClick={() => (last ? onDone() : setPage(page + 1))}>
            {last ? 'Lihat credits' : 'Lanjut'}
          </Button>
          {!last && (
            <Button size="lg" variant="ghost" onClick={onDone}>
              Lewati
            </Button>
          )}
        </div>
      </div>
    </section>
  )
}
