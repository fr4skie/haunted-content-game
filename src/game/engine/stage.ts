import {
  ACESFilmicToneMapping,
  BackSide,
  BufferAttribute,
  Color,
  CylinderGeometry,
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Scene,
  SphereGeometry,
  SpotLight,
  WebGLRenderer,
} from 'three'
import type { Settings } from '../core/save'
import { clamp, damp, lerp } from '../core/math'
import { box, merge, part } from '../world/kit'

const NIGHT = {
  normal: { fog: 0x14252a, sky: 0x9fc4cf, ground: 0x2b352c, moon: 0xb9d6e6, hemi: 1.9, moonI: 1.4, exposure: 1.1 },
  vision: { fog: 0x1d4a30, sky: 0xa8ffc0, ground: 0x4c8a5c, moon: 0xb8ffcc, hemi: 5.2, moonI: 2.6, exposure: 1.35 },
}

/** Renderer, camera, sky and lights. Knows nothing about gameplay. */
export class Stage {
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(50, 1, 0.06, 150)
  private renderer: WebGLRenderer
  private fog = new FogExp2(NIGHT.normal.fog, 0.034)
  private hemi = new HemisphereLight(NIGHT.normal.sky, NIGHT.normal.ground, 1.9)
  private moon = new DirectionalLight(NIGHT.normal.moon, 1.4)
  private torch = new SpotLight(0xffecc8, 0, 38, 0.46, 0.65, 1.3)
  private skyMat = new MeshBasicMaterial({
    vertexColors: true,
    side: BackSide,
    fog: false,
    depthWrite: false,
  })
  private sky = new Group()
  private viewModel: Group
  private recLight = new MeshBasicMaterial({ color: 0x3a1512 })
  private raise = 0
  private brightness = 1
  private scale = 1
  private nightVision = false

  constructor(private canvas: HTMLCanvasElement, settings: Settings) {
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: settings.quality !== 'low',
      powerPreference: 'high-performance',
    })
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = PCFShadowMap
    this.scene.fog = this.fog
    this.camera.rotation.order = 'YXZ'
    this.moon.position.set(-30, 46, -40)

    // Starts ahead of the held camera so it never overexposes it.
    this.torch.position.set(0.12, -0.12, -0.95)
    this.torch.target.position.set(0, -0.6, -12)
    this.torch.shadow.camera.near = 0.3
    this.torch.shadow.bias = -0.002
    this.torch.shadow.normalBias = 0.03
    this.viewModel = this.buildViewModel()
    this.camera.add(this.torch, this.torch.target, this.viewModel)
    this.buildSky()
    this.scene.add(this.camera, this.hemi, this.moon, this.sky)
    this.applySettings(settings)
  }

  applySettings(s: Settings) {
    this.brightness = s.brightness
    this.scale = s.renderScale
    const shadow = s.quality !== 'low'
    this.torch.castShadow = shadow
    const size = s.quality === 'high' ? 1024 : 512
    if (this.torch.shadow.mapSize.x !== size) {
      this.torch.shadow.mapSize.set(size, size)
      this.torch.shadow.map?.dispose()
      this.torch.shadow.map = null
    }
    const cap = s.quality === 'high' ? 2 : s.quality === 'medium' ? 1.25 : 1
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap) * this.scale)
    this.setNightVision(this.nightVision)
    this.resize()
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth
    const h = this.canvas.clientHeight || window.innerHeight
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / Math.max(h, 1)
    this.camera.updateProjectionMatrix()
  }

  setFov(fov: number) {
    if (Math.abs(this.camera.fov - fov) < 0.01) return
    this.camera.fov = fov
    this.camera.updateProjectionMatrix()
  }

  setNightVision(on: boolean) {
    this.nightVision = on
    const n = on ? NIGHT.vision : NIGHT.normal
    this.fog.color.setHex(n.fog)
    this.fog.density = on ? 0.03 : 0.034
    this.hemi.color.setHex(n.sky)
    this.hemi.groundColor.setHex(n.ground)
    this.hemi.intensity = n.hemi
    this.moon.color.setHex(n.moon)
    this.moon.intensity = n.moonI
    this.skyMat.color.set(on ? 0x86ffb0 : 0xffffff).multiplyScalar(on ? 2.4 : 1)
    this.renderer.toneMappingExposure = n.exposure * this.brightness
  }

  setTorch(on: boolean) {
    // Intensity rather than visibility, so toggling never recompiles shaders.
    this.torch.intensity = on ? 58 : 0
  }

  /** Animates the held camera between hip and eye. Returns the raise amount. */
  updateViewModel(dt: number, s: { visible: boolean; raised: boolean; recording: boolean; bob: number }) {
    this.raise += ((s.raised ? 1 : 0) - this.raise) * damp(11, dt)
    this.viewModel.visible = s.visible && this.raise < 0.86
    const t = clamp(this.raise)
    this.viewModel.position.set(
      lerp(0.31, 0, t),
      lerp(-0.27, -0.03, t) + Math.sin(s.bob) * 0.008,
      lerp(-0.62, -0.36, t),
    )
    this.viewModel.rotation.set(lerp(0.1, 0, t), lerp(0.22, 0, t), 0)
    this.recLight.color.setHex(s.recording ? 0xff4a36 : 0x3a1512)
    return this.raise
  }

  render() {
    this.sky.position.copy(this.camera.position)
    this.applyAtmosphere()
    this.renderer.render(this.scene, this.camera)
  }

  /** Recomputed every frame, so outdoor maps get their normal values back. */
  private applyAtmosphere() {
    const indoor = this.scene.getObjectByName('indoor') !== undefined
    const nv = this.nightVision
    const n = nv ? NIGHT.vision : NIGHT.normal
    this.fog.color.setHex(indoor && !nv ? 0x0c0a08 : n.fog)
    this.fog.density = indoor ? (nv ? 0.033 : 0.05) : nv ? 0.03 : 0.034
    this.hemi.intensity = n.hemi * (indoor ? (nv ? 0.85 : 0.45) : 1)
    // The moon casts no shadows, so it would shine through the ceiling.
    this.moon.intensity = n.moonI * (indoor ? 0.15 : 1)
  }

  private buildViewModel() {
    const group = new Group()
    const shell = new MeshLambertMaterial({ vertexColors: true })
    const body = new Mesh(
      merge([
        part(box(0.1, 0.115, 0.2), 0x4b5454, {}, 0.05),
        part(box(0.104, 0.03, 0.15), 0x2a3030, { p: [0, 0.03, 0] }, 0.04),
        part(new CylinderGeometry(0.042, 0.048, 0.09, 9), 0x22282a, { p: [0, 0.004, -0.14], r: [Math.PI / 2, 0, 0] }, 0.05),
        part(box(0.05, 0.03, 0.09), 0x30383a, { p: [0, 0.072, -0.03] }, 0.05),
        part(box(0.012, 0.085, 0.12), 0x343c3e, { p: [-0.1, 0.004, 0.03], r: [0, 0.5, 0] }, 0.04),
        // Hand and sleeve.
        part(box(0.05, 0.1, 0.12), 0xb98a68, { p: [0.068, -0.025, 0.01] }, 0.05),
        part(box(0.085, 0.09, 0.3), 0x5a4038, { p: [0.09, -0.1, 0.17], r: [0.35, 0.12, 0] }, 0.08),
      ]),
      shell,
    )
    const rec = new Mesh(box(0.012, 0.012, 0.006), this.recLight)
    rec.position.set(0.03, 0.05, 0.102)
    group.add(body, rec)
    return group
  }

  private buildSky() {
    const geo = new SphereGeometry(120, 24, 14)
    const pos = geo.getAttribute('position')
    const colors = new Float32Array(pos.count * 3)
    const horizon = new Color(NIGHT.normal.fog)
    const zenith = new Color(0x0a1118)
    const c = new Color()
    for (let i = 0; i < pos.count; i++) {
      c.copy(horizon).lerp(zenith, clamp((pos.getY(i) / 120) * 1.7))
      c.toArray(colors, i * 3)
    }
    geo.setAttribute('color', new BufferAttribute(colors, 3))
    const dome = new Mesh(geo, this.skyMat)
    dome.renderOrder = -2

    const halo = (radius: number, hex: number, opacity: number) => {
      const disc = new Mesh(
        new SphereGeometry(radius, 14, 10),
        new MeshBasicMaterial({
          color: hex,
          fog: false,
          transparent: true,
          opacity,
          depthWrite: false,
        }),
      )
      disc.position.set(-34, 46, -92)
      disc.renderOrder = -1
      return disc
    }
    this.sky.add(dome, halo(9.5, 0x6f97a3, 0.1), halo(6.6, 0x8fb3bb, 0.14), halo(4.2, 0xdfe8dc, 1))
  }

  dispose() {
    this.renderer.dispose()
  }
}
