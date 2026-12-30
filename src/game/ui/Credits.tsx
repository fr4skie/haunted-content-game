import { Button } from '@/components/ui/button'

const SECTIONS: { title: string; lines: string[] }[] = [
  {
    title: 'Konsep dan desain',
    lines: ['Pemilik proyek Haunted Content', 'Berdasarkan Game Design Document versi 1.0'],
  },
  {
    title: 'Program, model 3D, dan suara',
    lines: ['Dibuat dengan bantuan AI', 'Semua model dan suara dihasilkan oleh kode game ini'],
  },
  { title: 'Gambar lokasi', lines: ['Dihasilkan dengan model gambar Gemini'] },
  {
    title: 'Perangkat lunak',
    lines: ['three.js', 'React dan TanStack Start', 'Tailwind CSS, Radix UI, Lucide'],
  },
  { title: 'Huruf', lines: ['Grenze Gotisch', 'Alegreya Sans', 'Martian Mono'] },
  {
    title: 'Catatan',
    lines: [
      'Semua hantu dan peristiwa dalam game ini fiksi.',
      'Lokasinya ditafsir ulang secara bebas dan bukan peta atau catatan sejarah.',
      'Hormati makam dan warga setempat. Jangan masuk tanpa izin.',
    ],
  },
]

export function Credits({ onDone }: { onDone: () => void }) {
  return (
    <section className="absolute inset-0 overflow-y-auto bg-background/80 motion-safe:overflow-hidden">
      <div
        className="credits-roll mx-auto max-w-xl space-y-14 px-6 py-20 text-center text-xl"
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget) onDone()
        }}
      >
        <h1 className="font-display text-8xl leading-[0.8] font-black">Haunted Content</h1>
        {SECTIONS.map((s) => (
          <div key={s.title} className="space-y-2">
            <h2 className="font-display text-4xl font-bold text-lamp">{s.title}</h2>
            {s.lines.map((line) => (
              <p key={line} className="text-pretty">
                {line}
              </p>
            ))}
          </div>
        ))}
        <p className="font-display text-4xl font-bold">Terima kasih sudah menonton.</p>
      </div>
      <Button variant="outline" data-back onClick={onDone} autoFocus className="fixed right-6 bottom-6">
        Main Menu
      </Button>
    </section>
  )
}
