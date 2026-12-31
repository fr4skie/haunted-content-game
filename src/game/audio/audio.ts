import { clamp } from '../core/math'
import type { Settings } from '../core/save'

interface Spot {
  x: number
  y: number
  z: number
}

export type UiSound = 'hover' | 'select' | 'confirm' | 'back' | 'objective' | 'success'
export type Sfx =
  | 'camera-up'
  | 'camera-down'
  | 'rec-start'
  | 'rec-stop'
  | 'zoom'
  | 'torch'
  | 'interference'
  | 'pickup'
  | 'heal'
  | 'hit'
  | 'denied'
  | 'gate'
export type GhostSound =
  | 'bell'
  | 'drag'
  | 'pastor-warn'
  | 'attack'
  | 'hop'
  | 'giggle'
  | 'vanish'
  | 'shadow'
  | 'creak'
  | 'rustle'
  | 'knock'
export type MusicMode = 'none' | 'menu' | 'explore' | 'credits' | 'results'

const SCALE = [146.8, 155.6, 174.6, 220, 233.1, 293.7]

/** All sound is synthesised at runtime, so the game ships no audio files. */
export class AudioEngine {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private music!: GainNode
  private sfx!: GainNode
  private wind!: GainNode
  private crickets!: GainNode
  private natureBus!: GainNode
  private lake!: GainNode
  private lakeLevel: number | null = null
  private hushLeft = 0
  private bambooIn = 3
  private plopIn = 2
  private drone!: GainNode
  private droneFilter!: BiquadFilterNode
  private dread!: GainNode
  private noiseBuffer!: AudioBuffer
  private mode: MusicMode = 'none'
  private ambience = false
  private tension = 0
  private noteIn = 1
  private beatIn = 0
  private breathIn = 0
  private nightIn = 9
  private volumes = { master: 0.8, music: 0.6, sfx: 0.9 }

  /** Browsers only allow sound after a user gesture; call this from one. */
  unlock() {
    if (!this.ctx) {
      try {
        this.build(new AudioContext())
      } catch {
        return
      }
    }
    if (this.ctx?.state === 'suspended') void this.ctx.resume().catch(() => {})
  }

  setVolumes(s: Pick<Settings, 'master' | 'music' | 'sfx'>) {
    this.volumes = { master: s.master, music: s.music, sfx: s.sfx }
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.master.gain.setTargetAtTime(s.master, t, 0.05)
    this.music.gain.setTargetAtTime(s.music, t, 0.05)
    this.sfx.gain.setTargetAtTime(s.sfx, t, 0.05)
  }

  setMode(mode: MusicMode, ambience: boolean) {
    this.mode = mode
    this.ambience = ambience
    this.noteIn = 0.6
    this.tension = 0
    this.hushLeft = 0
    this.natureBus?.gain.cancelScheduledValues(0)
    this.natureBus?.gain.setValueAtTime(1, this.ctx?.currentTime ?? 0)
    this.applyMix()
  }

  get hushed() {
    return this.hushLeft > 0
  }

  /** Ambien danau dan bambu Map 02. null mematikannya, 1 berarti tepat di dermaga. */
  nature(lake: number | null) {
    if (lake === this.lakeLevel) return
    if (lake !== null && this.lakeLevel !== null && Math.abs(lake - this.lakeLevel) < 0.02) return
    this.lakeLevel = lake
    this.applyMix()
  }

  /** Suara alam berhenti seketika, lalu kembali perlahan. */
  hush(seconds: number) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.hushLeft = Math.max(this.hushLeft, seconds)
    const g = this.natureBus.gain
    g.cancelScheduledValues(t)
    g.setTargetAtTime(0, t, 0.02)
    g.setTargetAtTime(1, t + this.hushLeft, 0.8)
  }

  private applyMix() {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const muted = this.mode === 'none'
    this.drone.gain.setTargetAtTime(muted ? 0 : 0.075 + this.tension * 0.09, t, 0.8)
    this.droneFilter.frequency.setTargetAtTime(170 + this.tension * 420, t, 0.6)
    this.dread.gain.setTargetAtTime(this.tension > 0.35 ? this.tension * 0.05 : 0, t, 0.5)
    this.lake.gain.setTargetAtTime(
      this.ambience && this.lakeLevel !== null ? 0.16 * this.lakeLevel : 0,
      t,
      0.5,
    )
    this.wind.gain.setTargetAtTime(this.ambience ? 0.09 : 0, t, 1)
    // The insects fall silent when something is close.
    this.crickets.gain.setTargetAtTime(
      this.ambience ? 0.016 * (1 - clamp(this.tension * 1.6)) : 0,
      t,
      0.7,
    )
  }

  private build(ctx: AudioContext) {
    this.ctx = ctx
    const gain = (value: number, to: AudioNode) => {
      const g = ctx.createGain()
      g.gain.value = value
      g.connect(to)
      return g
    }
    const limiter = ctx.createDynamicsCompressor()
    limiter.connect(ctx.destination)
    this.master = gain(this.volumes.master, limiter)
    this.music = gain(this.volumes.music, this.master)
    this.sfx = gain(this.volumes.sfx, this.master)

    this.noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const data = this.noiseBuffer.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1

    const osc = (type: OscillatorType, freq: number, to: AudioNode | AudioParam) => {
      const o = ctx.createOscillator()
      o.type = type
      o.frequency.value = freq
      o.connect(to as AudioNode)
      o.start()
      return o
    }

    // Wind: looped noise through a slowly wandering filter.
    this.natureBus = gain(1, this.sfx)
    this.wind = gain(0, this.natureBus)
    const windFilter = ctx.createBiquadFilter()
    windFilter.type = 'bandpass'
    windFilter.frequency.value = 330
    windFilter.Q.value = 0.7
    windFilter.connect(this.wind)
    const windSource = ctx.createBufferSource()
    windSource.buffer = this.noiseBuffer
    windSource.loop = true
    windSource.connect(windFilter)
    windSource.start()
    osc('sine', 0.07, gain(190, windFilter.frequency as unknown as AudioNode))

    // Insects: two high tones pulsed at different rates.
    this.crickets = gain(0, this.natureBus)
    for (const [freq, rate] of [
      [4150, 13],
      [4720, 9.3],
    ] as const) {
      const pulse = gain(0.5, this.crickets)
      osc('sine', freq, pulse)
      osc('square', rate, gain(0.5, pulse.gain as unknown as AudioNode))
    }

    // Riak danau: noise teredam yang naik turun pelan.
    this.lake = gain(0, this.natureBus)
    const lap = gain(0.6, this.lake)
    const waterFilter = ctx.createBiquadFilter()
    waterFilter.type = 'lowpass'
    waterFilter.frequency.value = 480
    waterFilter.connect(lap)
    const water = ctx.createBufferSource()
    water.buffer = this.noiseBuffer
    water.loop = true
    water.connect(waterFilter)
    water.start(0, 0.7)
    osc('sine', 0.23, gain(0.35, lap.gain as unknown as AudioNode))
    osc('sine', 0.11, gain(160, waterFilter.frequency as unknown as AudioNode))

    // Low drone, plus a dissonant layer that fades in with danger.
    this.droneFilter = ctx.createBiquadFilter()
    this.droneFilter.type = 'lowpass'
    this.droneFilter.frequency.value = 170
    this.drone = gain(0, this.music)
    this.droneFilter.connect(this.drone)
    osc('sawtooth', 55, this.droneFilter)
    osc('sawtooth', 55.5, this.droneFilter)
    osc('triangle', 82.6, this.droneFilter)
    this.dread = gain(0, this.music)
    osc('sine', 311, this.dread)
    osc('sine', 329.5, this.dread)
    this.applyMix()
  }

  setListener(p: Spot, forward: Spot) {
    if (!this.ctx) return
    const l = this.ctx.listener
    if (l.positionX) {
      l.positionX.value = p.x
      l.positionY.value = p.y
      l.positionZ.value = p.z
      l.forwardX.value = forward.x
      l.forwardY.value = forward.y
      l.forwardZ.value = forward.z
    } else {
      l.setPosition(p.x, p.y, p.z)
      l.setOrientation(forward.x, forward.y, forward.z, 0, 1, 0)
    }
  }

  /** Runs every frame for scheduled notes, heartbeat and breathing. */
  update(dt: number, s?: { tension: number; heartbeat: boolean; breathless: boolean }) {
    if (!this.ctx || this.ctx.state !== 'running') return
    if (s && Math.abs(s.tension - this.tension) > 0.03) {
      this.tension += (s.tension - this.tension) * Math.min(1, dt * 3)
      this.applyMix()
    }

    if (this.mode !== 'none') {
      this.noteIn -= dt
      if (this.noteIn <= 0) {
        const calm = this.mode === 'explore'
        const f = SCALE[Math.floor(Math.random() * SCALE.length)]!
        this.gong(calm ? f / 2 : f, calm ? 0.035 : 0.075, this.music)
        if (!calm && Math.random() < 0.4) this.gong(f * 1.498, 0.03, this.music, 0.45)
        this.noteIn = calm ? 7 + Math.random() * 9 : 1.6 + Math.random() * 2.4
      }
    }
    if (this.hushLeft > 0) this.hushLeft -= dt
    if (this.ambience && this.hushLeft <= 0 && this.lakeLevel !== null) this.trunyanSounds(dt)
    if (this.ambience && this.hushLeft <= 0) {
      this.nightIn -= dt
      if (this.nightIn <= 0) {
        this.nightIn = 14 + Math.random() * 20
        if (this.tension < 0.3) {
          const far = this.panned({
            x: Math.random() * 60 - 30,
            y: 6,
            z: Math.random() * 60 - 30,
          }, this.natureBus)
          this.tone(far, 'sine', 430, 360, 0.35, 0.16)
          this.tone(far, 'sine', 400, 330, 0.6, 0.16, 0.5)
        }
      }
    }
    if (s?.heartbeat) {
      this.beatIn -= dt
      if (this.beatIn <= 0) {
        this.beatIn = 0.85 - this.tension * 0.3
        this.tone(this.sfx, 'sine', 62, 38, 0.16, 0.5)
        this.tone(this.sfx, 'sine', 54, 34, 0.16, 0.35, 0.18)
      }
    }
    if (s?.breathless) {
      this.breathIn -= dt
      if (this.breathIn <= 0) {
        this.breathIn = 1.1
        this.noise(this.sfx, 'bandpass', 900, 1500, 0.4, 0.07)
        this.noise(this.sfx, 'bandpass', 1100, 600, 0.45, 0.06, 0.5)
      }
    }
  }

  private trunyanSounds(dt: number) {
    this.plopIn -= dt
    if (this.plopIn <= 0) {
      this.plopIn = 1.5 + Math.random() * 3
      const level = 0.09 * this.lakeLevel!
      this.noise(this.natureBus, 'bandpass', 900, 300, 0.22, level)
      this.tone(this.natureBus, 'sine', 320, 190, 0.12, level * 0.5, 0.05)
    }
    this.bambooIn -= dt
    if (this.bambooIn <= 0) {
      this.bambooIn = 4 + Math.random() * 7
      const l = this.ctx!.listener
      const at = {
        x: (l.positionX?.value ?? 0) + Math.random() * 24 - 12,
        y: 3,
        z: (l.positionZ?.value ?? 0) + Math.random() * 24 - 12,
      }
      const out = this.panned(at, this.natureBus)
      this.tone(out, 'sawtooth', 150, 215, 0.7, 0.05)
      for (let i = 0; i < 3; i++) {
        this.tone(out, 'triangle', 640 - i * 70, 380, 0.05, 0.18, 0.5 + i * (0.12 + Math.random() * 0.15))
      }
    }
  }

  ui(name: UiSound) {
    if (!this.ctx) return
    const o = this.sfx
    if (name === 'hover') this.tone(o, 'triangle', 520, 500, 0.05, 0.035)
    if (name === 'select') this.tone(o, 'triangle', 330, 440, 0.1, 0.09)
    if (name === 'confirm') this.gong(220, 0.14, o)
    if (name === 'back') this.tone(o, 'triangle', 390, 250, 0.12, 0.08)
    if (name === 'objective') {
      this.tone(o, 'sine', 587, 587, 0.18, 0.08)
      this.tone(o, 'sine', 698, 698, 0.3, 0.08, 0.14)
    }
    if (name === 'success') {
      this.tone(o, 'triangle', 440, 440, 0.14, 0.09)
      this.tone(o, 'triangle', 587, 587, 0.14, 0.09, 0.11)
      this.tone(o, 'triangle', 880, 880, 0.35, 0.09, 0.22)
    }
  }

  play(name: Sfx) {
    if (!this.ctx) return
    const o = this.sfx
    switch (name) {
      case 'camera-up':
        this.noise(o, 'bandpass', 700, 1900, 0.16, 0.12)
        this.tone(o, 'square', 1800, 1800, 0.03, 0.03, 0.15)
        break
      case 'camera-down':
        this.noise(o, 'bandpass', 1700, 500, 0.18, 0.12)
        break
      case 'rec-start':
        this.tone(o, 'square', 1250, 1250, 0.07, 0.05)
        this.tone(o, 'square', 1250, 1250, 0.07, 0.05, 0.12)
        break
      case 'rec-stop':
        this.tone(o, 'square', 860, 860, 0.16, 0.05)
        break
      case 'zoom':
        this.tone(o, 'sawtooth', 190, 215, 0.09, 0.03)
        break
      case 'torch':
        this.noise(o, 'highpass', 2600, 2600, 0.03, 0.16)
        break
      case 'interference':
        this.noise(o, 'highpass', 1800, 4200, 0.35, 0.05)
        this.tone(o, 'square', 90, 118, 0.3, 0.025)
        break
      case 'pickup':
        this.tone(o, 'triangle', 420, 640, 0.13, 0.11)
        this.noise(o, 'bandpass', 1500, 900, 0.1, 0.08)
        break
      case 'heal':
        this.tone(o, 'sine', 392, 523, 0.35, 0.11)
        break
      case 'hit':
        this.noise(o, 'lowpass', 900, 120, 0.4, 0.5)
        this.tone(o, 'sine', 130, 42, 0.4, 0.5)
        break
      case 'denied':
        this.tone(o, 'triangle', 190, 160, 0.16, 0.1)
        break
      case 'gate':
        this.tone(o, 'sawtooth', 240, 310, 0.9, 0.035)
        this.noise(o, 'bandpass', 480, 260, 1, 0.12, 0.2)
        break
    }
  }

  footstep(surface: 'grass' | 'path', running: boolean) {
    if (!this.ctx) return
    const level = running ? 0.17 : 0.09
    const vary = 0.85 + Math.random() * 0.3
    if (surface === 'grass') {
      this.noise(this.sfx, 'bandpass', 1500 * vary, 700, 0.15, level)
    } else {
      this.noise(this.sfx, 'lowpass', 620 * vary, 180, 0.11, level * 2)
    }
  }

  at(name: GhostSound, p: Spot) {
    if (!this.ctx) return
    const o = this.panned(p)
    switch (name) {
      case 'bell':
        this.gong(311, 0.55, o)
        this.gong(294, 0.45, o, 1.3)
        break
      case 'drag':
        this.noise(o, 'bandpass', 420, 240, 0.5, 0.3)
        break
      case 'pastor-warn':
        this.tone(o, 'sawtooth', 58, 128, 1.3, 0.55)
        this.noise(o, 'bandpass', 240, 1300, 1.3, 0.5)
        break
      case 'attack':
        this.noise(o, 'bandpass', 2300, 380, 0.45, 0.8)
        this.tone(o, 'sawtooth', 370, 84, 0.45, 0.4)
        break
      case 'hop':
        this.tone(o, 'sine', 95, 40, 0.18, 0.9)
        this.noise(o, 'lowpass', 520, 140, 0.13, 0.45)
        break
      case 'giggle':
        for (let i = 0; i < 9; i++) {
          const f = 940 - i * 34 + Math.random() * 50
          this.tone(o, 'triangle', f, f * 0.8, 0.12, 0.3 * (1 - i * 0.07), i * 0.135)
        }
        break
      case 'vanish':
        this.noise(o, 'bandpass', 1500, 200, 0.8, 0.4)
        break
      case 'shadow':
        this.noise(o, 'lowpass', 180, 420, 1.2, 0.5)
        break
      case 'creak':
        this.tone(o, 'sawtooth', 205, 262, 0.4, 0.09)
        this.tone(o, 'sawtooth', 250, 196, 0.45, 0.08, 0.6)
        break
      case 'rustle':
        for (let i = 0; i < 5; i++) {
          this.noise(o, 'bandpass', 1100 + i * 260, 700, 0.16, 0.55, i * (0.24 - i * 0.02))
        }
        break
      case 'knock':
        for (let i = 0; i < 3; i++) {
          this.tone(o, 'sine', 210, 120, 0.09, 0.8, i * 0.34)
          this.noise(o, 'lowpass', 700, 260, 0.06, 0.4, i * 0.34)
        }
        break
    }
  }

  private panned(p: Spot, to: AudioNode = this.sfx): AudioNode {
    const panner = this.ctx!.createPanner()
    panner.panningModel = 'equalpower'
    panner.distanceModel = 'inverse'
    panner.refDistance = 5
    panner.rolloffFactor = 1.1
    panner.positionX.value = p.x
    panner.positionY.value = p.y
    panner.positionZ.value = p.z
    panner.connect(to)
    return panner
  }

  private envelope(level: number, dur: number, to: AudioNode, at: number) {
    const g = this.ctx!.createGain()
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(Math.max(level, 0.0002), at + Math.min(0.02, dur / 4))
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    g.connect(to)
    return g
  }

  private tone(
    to: AudioNode,
    type: OscillatorType,
    from: number,
    end: number,
    dur: number,
    level: number,
    delay = 0,
  ) {
    const at = this.ctx!.currentTime + delay
    const o = this.ctx!.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(from, at)
    o.frequency.exponentialRampToValueAtTime(end, at + dur)
    o.connect(this.envelope(level, dur, to, at))
    o.start(at)
    o.stop(at + dur + 0.02)
  }

  private noise(
    to: AudioNode,
    type: BiquadFilterType,
    from: number,
    end: number,
    dur: number,
    level: number,
    delay = 0,
  ) {
    const at = this.ctx!.currentTime + delay
    const source = this.ctx!.createBufferSource()
    source.buffer = this.noiseBuffer
    source.loop = true
    const filter = this.ctx!.createBiquadFilter()
    filter.type = type
    filter.frequency.setValueAtTime(from, at)
    filter.frequency.exponentialRampToValueAtTime(end, at + dur)
    source.connect(filter)
    filter.connect(this.envelope(level, dur, to, at))
    source.start(at, Math.random())
    source.stop(at + dur + 0.02)
  }

  private gong(freq: number, level: number, to: AudioNode, delay = 0) {
    this.tone(to, 'sine', freq, freq * 0.998, 3.2, level, delay)
    this.tone(to, 'sine', freq * 2.76, freq * 2.75, 1.7, level * 0.4, delay)
    this.tone(to, 'sine', freq * 5.4, freq * 5.38, 0.7, level * 0.18, delay)
  }

  dispose() {
    void this.ctx?.close().catch(() => {})
    this.ctx = null
  }
}
