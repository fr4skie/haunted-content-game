const number = new Intl.NumberFormat('id-ID')

export const formatNumber = (n: number) => number.format(Math.round(n))

export const formatTime = (sec: number) => {
  const s = Math.max(0, Math.floor(sec))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

export const formatPercent = (v: number) => `${Math.round(v * 100)}%`

/** Served through the Netlify Image CDN rather than at full size. */
export const mapImage = (src: string, width: number) =>
  `/.netlify/images?url=${encodeURIComponent(src)}&w=${width}&fm=webp&q=78`
