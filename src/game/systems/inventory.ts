import { INVENTORY } from '../config/tuning'
import { ITEMS, type ItemId } from '../config/items'

export interface Slot {
  item: ItemId
  count: number
}

export type UseResult =
  | { ok: true; item: ItemId }
  | { ok: false; reason: 'empty' | 'not-usable' | 'health-full' | 'energy-full' }

export class Inventory {
  slots: (Slot | null)[] = Array.from({ length: INVENTORY.slots }, () => null)

  add(item: ItemId): boolean {
    const stack = this.slots.find(
      (s) => s?.item === item && s.count < INVENTORY.stackLimit,
    )
    if (stack) {
      stack.count++
      return true
    }
    const free = this.slots.indexOf(null)
    if (free < 0) return false
    this.slots[free] = { item, count: 1 }
    return true
  }

  use(
    index: number,
    status: { healthFull: boolean; energyFull: boolean },
  ): UseResult {
    const slot = this.slots[index]
    if (!slot) return { ok: false, reason: 'empty' }
    const effect = ITEMS[slot.item].effect
    if (!effect) return { ok: false, reason: 'not-usable' }
    if (effect.health && status.healthFull) return { ok: false, reason: 'health-full' }
    if (effect.energy && status.energyFull) return { ok: false, reason: 'energy-full' }
    slot.count--
    if (slot.count <= 0) this.slots[index] = null
    return { ok: true, item: slot.item }
  }
}
