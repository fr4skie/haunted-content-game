import { Emitter } from './emitter'

export type Action =
  | 'interact'
  | 'inventory'
  | 'record'
  | 'camera'
  | 'flashlight'
  | 'nightVision'
  | 'pause'

interface InputEvents {
  action: Action
  zoom: number
  lockLost: void
}

const KEY_ACTIONS: Record<string, Action> = {
  KeyE: 'interact',
  KeyI: 'inventory',
  KeyF: 'flashlight',
  KeyN: 'nightVision',
  Escape: 'pause',
}

/**
 * Turns device events into abstract actions so touch controls can be added
 * later without changing gameplay code.
 */
export class Input {
  readonly events = new Emitter<InputEvents>()
  enabled = false
  private keys = new Set<string>()
  private lookX = 0
  private lookY = 0
  private abort = new AbortController()
  private retry: ReturnType<typeof setTimeout> | undefined

  constructor(private canvas: HTMLCanvasElement) {
    const opts = { signal: this.abort.signal }
    window.addEventListener('keydown', this.onKeyDown, opts)
    window.addEventListener('keyup', (e) => this.keys.delete(e.code), opts)
    window.addEventListener('blur', () => this.keys.clear(), opts)
    document.addEventListener('mousemove', this.onMove, opts)
    canvas.addEventListener('mousedown', this.onMouseDown, opts)
    canvas.addEventListener('contextmenu', (e) => e.preventDefault(), opts)
    canvas.addEventListener('wheel', this.onWheel, { ...opts, passive: false })
    document.addEventListener(
      'pointerlockchange',
      () => {
        if (!this.locked) this.events.emit('lockLost', undefined)
      },
      opts,
    )
  }

  get locked() {
    return document.pointerLockElement === this.canvas
  }

  /**
   * Browsers refuse pointer lock for about a second after Escape, and some
   * embeds refuse it always. Retry once; mouse look works without it anyway.
   */
  lock(canRetry = true) {
    if (this.locked) return
    clearTimeout(this.retry)
    const refused = () => {
      if (!canRetry) return
      this.retry = setTimeout(() => {
        if (this.enabled) this.lock(false)
      }, 1400)
    }
    try {
      const result = this.canvas.requestPointerLock() as unknown
      if (result instanceof Promise) result.catch(refused)
    } catch {
      refused()
    }
  }

  unlock() {
    clearTimeout(this.retry)
    if (this.locked) document.exitPointerLock()
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.enabled) return
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault()
    this.keys.add(e.code)
    const action = KEY_ACTIONS[e.code]
    if (action && !e.repeat) this.events.emit('action', action)
  }

  private onMove = (e: MouseEvent) => {
    if (!this.enabled) return
    // Some browsers report one huge jump when the lock starts.
    if (Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return
    this.lookX += e.movementX
    this.lookY += e.movementY
  }

  private onMouseDown = (e: MouseEvent) => {
    if (!this.enabled) return
    this.lock()
    if (e.button === 0) this.events.emit('action', 'record')
    if (e.button === 2) this.events.emit('action', 'camera')
  }

  private onWheel = (e: WheelEvent) => {
    if (!this.enabled) return
    e.preventDefault()
    this.events.emit('zoom', e.deltaY < 0 ? 1 : -1)
  }

  move() {
    const has = (code: string) => (this.keys.has(code) ? 1 : 0)
    return {
      x: has('KeyD') - has('KeyA'),
      z: has('KeyS') - has('KeyW'),
      sprint: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
    }
  }

  takeLook() {
    const look = { x: this.lookX, y: this.lookY }
    this.lookX = 0
    this.lookY = 0
    return look
  }

  reset() {
    this.keys.clear()
    this.takeLook()
  }

  dispose() {
    this.unlock()
    this.abort.abort()
    this.events.clear()
  }
}
