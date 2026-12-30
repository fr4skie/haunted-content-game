import { INVENTORY } from '../config/tuning'
import { ITEMS, type ItemId } from '../config/items'

export interface Slot {
  item: ItemId
  count: number
}

export type UseResult =
  | { ok: true; item: ItemId }
  | { ok: false; reason: 'empty' | 'not-usable' | 'health-full' | 'energy-full' | 'battery-full' }

export class Inventory {
  slots: (Slot | null)[] = Array.from({ length: INVENTORY.slots }, () => null)

  has(item: ItemId): boolean {
    return this.slots.some((s) => s?.item === item)
  }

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
    // The last empty slot is reserved for the key, so a full bag never softlocks.
    const emptyCount = this.slots.filter((s) => s === null).length
    if (item !== 'gate-key' && !this.has('gate-key') && emptyCount <= 1) return false
    this.slots[free] = { item, count: 1 }
    return true
  }

  use(
    index: number,
    status: { healthFull: boolean; energyFull: boolean; batteryFull: boolean },
  ): UseResult {
    const slot = this.slots[index]
    if (!slot) return { ok: false, reason: 'empty' }
    const effect = ITEMS[slot.item].effect
    if (!effect) return { ok: false, reason: 'not-usable' }
    if (effect.health && status.healthFull) return { ok: false, reason: 'health-full' }
    if (effect.energy && status.energyFull) return { ok: false, reason: 'energy-full' }
    if (effect.battery && status.batteryFull) return { ok: false, reason: 'battery-full' }
    slot.count--
    if (slot.count <= 0) this.slots[index] = null
    return { ok: true, item: slot.item }
  }
}
