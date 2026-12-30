export class Emitter<Events extends object> {
  private handlers = new Map<keyof Events, Set<(payload: never) => void>>()

  on<K extends keyof Events>(event: K, fn: (payload: Events[K]) => void) {
    const set = this.handlers.get(event) ?? new Set()
    set.add(fn as (payload: never) => void)
    this.handlers.set(event, set)
    return () => {
      set.delete(fn as (payload: never) => void)
    }
  }

  emit<K extends keyof Events>(event: K, payload: Events[K]) {
    this.handlers
      .get(event)
      ?.forEach((fn) => (fn as (payload: Events[K]) => void)(payload))
  }

  clear() {
    this.handlers.clear()
  }
}
