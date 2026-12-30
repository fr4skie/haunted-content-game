import { ITEM_EFFECT } from './tuning'

export type ItemId = 'first-aid' | 'energy-drink' | 'keeper-notes' | 'old-rosary'

export interface ItemDef {
  id: ItemId
  name: string
  category: 'consumable' | 'evidence'
  description: string
  effect?: { health?: number; energy?: number }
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
