import type { AudioEngine } from '../audio/audio'
import type { Evidence } from '../systems/recorder'

export type MapId = 'jeruk-purut' | 'trunyan' | 'lawang-sewu'

export interface SideObjectiveDef {
  id: string
  label: string
  need: number
  /** Evidence counts when its kind or its id is listed. */
  match: { kinds?: readonly Evidence['kind'][]; ids?: readonly string[] }
}

export interface AmbientSoundDef {
  /** Id of the anomaly in the world that emits the sound. */
  id: string
  sound: Parameters<AudioEngine['at']>[0]
  every: number
  range: number
  /** Seconds before the first play. */
  delay: number
  /** Shown until the anomaly has been recorded. */
  caption?: string
}

export interface MissionDef {
  signatureGhost: string
  objectives: { explore: string; encounter: string; extract: string }
  sides: readonly SideObjectiveDef[]
  extractionDenied: string
  encounterNotice: { title: string; detail: string }
  cameraHint: string
  /** Seconds before each ghost may first appear, keyed by ghost id. */
  ghostStartDelay: Readonly<Record<string, number>>
  ambientSounds: readonly AmbientSoundDef[]
  /** Ghost whose recording counts as audio evidence. */
  audioGhost?: string
}

export interface MapDef {
  id: MapId
  order: number
  name: string
  region: string
  difficulty: string
  duration: string
  image: string
  signature: string
  others: string[]
  intro: string
  /** False while the level itself is still on the roadmap. */
  playable: boolean
  /** Null until the level is written. */
  mission: MissionDef | null
}

const JERUK_PURUT_MISSION: MissionDef = {
  signatureGhost: 'pastor',
  objectives: {
    explore: 'Cari sosok tanpa kepala di beringin tua',
    encounter: 'Rekam Pastor Kepala Buntung, minimal 5 detik',
    extract: 'Keluar lewat gerbang timur',
  },
  sides: [
    {
      id: 'anomalies',
      label: 'Rekam gangguan di sekitar makam',
      need: 2,
      match: { kinds: ['anomaly', 'audio'] },
    },
    {
      id: 'objects',
      label: 'Temukan benda peninggalan',
      need: 2,
      match: { kinds: ['object'] },
    },
    { id: 'kuntilanak', label: 'Rekam Kuntilanak', need: 1, match: { ids: ['kuntilanak'] } },
  ],
  extractionDenied: 'Penonton menunggu rekaman Pastor Kepala Buntung.',
  encounterNotice: {
    title: 'Sesuatu berdiri di bawah beringin',
    detail: 'Angkat kamera dan jaga jarak 8–15 meter.',
  },
  cameraHint: '[Klik kanan] mengangkat kamera. Coba arahkan ke lentera hijau.',
  ghostStartDelay: { pastor: 0, kuntilanak: 25, pocong: 75, shadow: 40 },
  ambientSounds: [
    { id: 'swing', sound: 'creak', every: 3.3, range: 15, delay: 2 },
    {
      id: 'knock',
      sound: 'knock',
      every: 4.2,
      range: 15,
      delay: 1,
      caption: 'Ketukan dari dalam tanah',
    },
  ],
}

const TRUNYAN_MISSION: MissionDef = {
  signatureGhost: 'leluhur',
  audioGhost: 'whisper',
  objectives: {
    explore: 'Telusuri desa dan cari pohon Taru Menyan',
    encounter: 'Rekam Roh Leluhur, minimal 5 detik',
    extract: 'Kembali ke dermaga di tepi danau',
  },
  sides: [
    { id: 'anomalies', label: 'Rekam gangguan dan bisikan', need: 2, match: { kinds: ['anomaly', 'audio'] } },
    { id: 'objects', label: 'Temukan catatan lama', need: 2, match: { kinds: ['object'] } },
    { id: 'lost', label: 'Rekam Lost Spirit', need: 1, match: { ids: ['lost'] } },
  ],
  extractionDenied: 'Penonton menunggu rekaman Roh Leluhur.',
  encounterNotice: {
    title: 'Udara di sekitar pohon besar berubah',
    detail: 'Angkat kamera dan jaga jarak 8–15 meter.',
  },
  cameraHint: '[Klik kanan] mengangkat kamera. Coba rekam perahu di dekat dermaga.',
  ghostStartDelay: { leluhur: 0, lost: 20, whisper: 45, stalker: 30 },
  ambientSounds: [
    { id: 'boat', sound: 'creak', every: 3.6, range: 15, delay: 2 },
    { id: 'chime', sound: 'knock', every: 4.4, range: 15, delay: 1, caption: 'Bambu beradu pelan' },
  ],
}

const LAWANG_SEWU_MISSION: MissionDef = {
  signatureGhost: 'noni',
  audioGhost: 'echo',
  objectives: {
    explore: 'Telusuri lorong seribu pintu menuju aula utama',
    encounter: 'Rekam Noni Belanda, minimal 5 detik',
    extract: 'Keluar lewat gerbang samping',
  },
  sides: [
    { id: 'anomalies', label: 'Rekam gangguan dan bisikan', need: 2, match: { kinds: ['anomaly', 'audio'] } },
    { id: 'objects', label: 'Temukan arsip lama', need: 2, match: { kinds: ['object'] } },
    { id: 'corridor', label: 'Rekam Shadow Figure', need: 1, match: { ids: ['corridor'] } },
  ],
  extractionDenied: 'Penonton menunggu rekaman Noni Belanda.',
  encounterNotice: {
    title: 'Seseorang berdiri di ujung aula',
    detail: 'Angkat kamera dan jaga jarak 8–15 meter.',
  },
  cameraHint: '[Klik kanan] mengangkat kamera. Coba rekam pintu yang berayun.',
  ghostStartDelay: { noni: 0, 'pocong-lawang': 60, corridor: 20, echo: 35 },
  ambientSounds: [
    { id: 'door', sound: 'creak', every: 3.4, range: 15, delay: 2 },
    { id: 'drip', sound: 'knock', every: 2.8, range: 15, delay: 1, caption: 'Tetesan dari bawah tanah' },
  ],
}

export const MAPS: MapDef[] = [
  {
    id: 'jeruk-purut',
    order: 1,
    name: 'TPU Jeruk Purut',
    region: 'Jakarta Selatan',
    difficulty: 'Easy',
    duration: '10–15 menit',
    image: '/img/map-jeruk-purut.jpg',
    signature: 'Pastor Kepala Buntung',
    others: ['Kuntilanak', 'Pocong', 'Shadow Figure'],
    intro:
      'Penonton menantang siaran pertamamu dari makam ini. Kata mereka, ada sosok berjubah hitam yang berjalan tanpa kepala di dekat beringin tua. Rekam dia, lalu keluar lewat gerbang timur.',
    playable: true,
    mission: JERUK_PURUT_MISSION,
  },
  {
    id: 'trunyan',
    order: 2,
    name: 'Desa Trunyan',
    region: 'Tepi Danau Batur, Bali',
    difficulty: 'Medium',
    duration: '12–18 menit',
    image: '/img/map-trunyan.jpg',
    signature: 'Roh Leluhur Penunggu Taru Menyan',
    others: ['Lost Spirit', 'Whispering Entity', 'Shadow Figure'],
    intro:
      'Siaran keduamu membawamu ke desa fiktif di tepi danau. Penonton mendengar cerita tentang penunggu pohon besar. Rekam dia dengan hormat, lalu kembali ke dermaga. Seluruh kisah dan sosok dalam game ini adalah fiksi.',
    playable: true,
    mission: TRUNYAN_MISSION,
  },
  {
    id: 'lawang-sewu',
    order: 3,
    name: 'Lawang Sewu',
    region: 'Semarang',
    difficulty: 'Hard',
    duration: '15–20 menit',
    image: '/img/map-lawang-sewu.jpg',
    signature: 'Noni Belanda',
    others: ['Pocong', 'Shadow Figure', 'Whispering Entity'],
    intro:
      'Siaran terakhirmu berlangsung di gedung dengan lorong penuh pintu. Penonton ingin melihat perempuan bergaun putih di aula. Rekam dia, lalu keluar lewat gerbang samping. Seluruh kisah dan sosok dalam game ini adalah fiksi.',
    playable: true,
    mission: LAWANG_SEWU_MISSION,
  },
]

export const getMap = (id: MapId) => MAPS.find((m) => m.id === id)!

export const nextMap = (id: MapId) =>
  MAPS.find((m) => m.order === getMap(id).order + 1)

export const getMission = (id: MapId): MissionDef => {
  const { mission } = getMap(id)
  if (!mission) throw new Error(`Map "${id}" has no mission data yet`)
  return mission
}
