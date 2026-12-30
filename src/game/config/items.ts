import { ITEM_EFFECT } from './tuning'

export type ItemId = 'first-aid' | 'energy-drink' | 'keeper-notes' | 'old-rosary' | 'battery' | 'gate-key'

export interface ItemDef {
  id: ItemId
  name: string
  category: 'consumable' | 'evidence' | 'key'
  description: string
  effect?: { health?: number; energy?: number; battery?: number }
}

export const ITEMS: Record<ItemId, ItemDef> = {
  'first-aid': {
    id: 'first-aid',
    name: 'First Aid Kit',
    category: 'consumable',
    description: `Perban dan antiseptik. Memulihkan ${ITEM_EFFECT.firstAid} Health.`,
    effect: { health: ITEM_EFFECT.firstAid },
  },
  'energy-drink': {
    id: 'energy-drink',
    name: 'Energy Drink',
    category: 'consumable',
    description: `Kaleng minuman dari warung depan. Memulihkan ${ITEM_EFFECT.energyDrink} Energy.`,
    effect: { energy: ITEM_EFFECT.energyDrink },
  },
  battery: {
    id: 'battery',
    name: 'Baterai Cadangan',
    category: 'consumable',
    description: `Baterai untuk senter dan kamera. Memulihkan ${ITEM_EFFECT.battery}% Baterai.`,
    effect: { battery: ITEM_EFFECT.battery },
  },
  'gate-key': {
    id: 'gate-key',
    name: 'Kunci Jalan Keluar',
    category: 'key',
    description: 'Kunci berkarat untuk membuka jalan pulang.',
  },
  'keeper-notes': {
    id: 'keeper-notes',
    name: 'Catatan Penjaga',
    category: 'evidence',
    description:
      '“Yang berjubah selalu mulai dengan berjalan. Kalau loncengnya berhenti, jangan menunggu. Putuskan pandangannya di balik pohon.”',
  },
  'old-rosary': {
    id: 'old-rosary',
    name: 'Rosario Tua',
    category: 'evidence',
    description:
      'Butir kayu yang aus, tergeletak di atas nisan. Dingin saat disentuh, padahal malam ini gerah.',
  },
}
