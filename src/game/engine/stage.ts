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
  PCFSoftShadowMap,
  PerspectiveCamera,
  REVISION,
  Scene,
  SphereGeometry,
  SpotLight,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
  HalfFloatType,
} from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import type { Settings } from '../core/save'
import { clamp, damp, lerp } from '../core/math'
import { box, merge, part } from '../world/kit'

/** Warna cahaya dan exposure, sama untuk semua map. */
const NIGHT = {
  normal: { sky: 0x9fc4cf, ground: 0x2b352c, moon: 0xb9d6e6, exposure: 1.15 },
  vision: { sky: 0xa8ffc0, ground: 0x4c8a5c, moon: 0xb8ffcc, exposure: 1.35 },
}

/**
 * Atmosfer gelap pekat untuk seluruh map. Sumber terang utama adalah senter
 * dan Night Vision. Interior (objek bernama 'indoor', Lawang Sewu) memakai
 * kabut lebih tipis agar lorong dekat tetap terbaca.
 * skyTint meredupkan kubah langit supaya warnanya menyatu dengan kabut.
 */
const ATMOSPHERE = {
  outdoor: {
    normal: { fog: 0x0c1316, density: 0.075, hemi: 0.26, moonI: 0.2, skyTint: [0.53, 0.35, 0.35] },
    vision: { fog: 0x1d4a30, density: 0.052, hemi: 3.6, moonI: 1.3, skyTint: null },
  },
  indoor: {
    normal: { fog: 0x0c0a08, density: 0.055, hemi: 0.2, moonI: 0.04, skyTint: [0.53, 0.16, 0.1] },
    vision: { fog: 0x1d4a30, density: 0.04, hemi: 3.2, moonI: 0.3, skyTint: null },
  },
} as const

/** Kabut sudah menutup pandangan sebelum jarak ini, jadi sisanya tidak digambar. */
const DRAW_DISTANCE = 46
const SKY_RADIUS = 40
const MOON_OFFSET = new Vector3(-30, 46, -40)

/** Vignette and film grain, applied after tone mapping. */
const HorrorShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    vision: { value: 0 },
    raise: { value: 0 },
    stifle: { value: 0 },
    relief: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float time, vision, raise, stifle, relief;
    varying vec2 vUv;
    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }
    void main() {
      // Distorsi napas sesak, hanya terasa di tepi layar.
      vec2 edge = vUv - 0.5;
      vec2 warp = edge * sin(vUv.y * 17.0 + time * 1.8) * 0.012 * stifle * dot(edge, edge) * 4.0;
      vec3 c = texture2D(tDiffuse, vUv + warp).rgb;
      float d = distance(vUv, vec2(0.5));
      float strength = mix(0.55, 0.35, vision) + raise * 0.15 + stifle * 0.3 - relief * 0.25;
      c *= 1.0 - smoothstep(0.32 - stifle * 0.1, 0.78, d) * strength;
      float n = hash(gl_FragCoord.xy + fract(time) * 917.0) - 0.5;
      c += n * mix(0.035, 0.09, vision) * (1.0 + stifle * 1.6 - relief * 0.6);
      float scan = 0.96 + 0.04 * sin(gl_FragCoord.y * 1.6);
      c = mix(c, c * vec3(0.9, 1.06, 0.92) * scan, vision);
      gl_FragColor = vec4(c, 1.0);
    }`,
}

/** Renderer, camera, sky and lights. Knows nothing about gameplay. */
export class Stage {
  readonly scene = new Scene()
  readonly camera = new PerspectiveCamera(50, 1, 0.06, DRAW_DISTANCE)
  private renderer: WebGLRenderer
  private fog = new FogExp2(ATMOSPHERE.outdoor.normal.fog, ATMOSPHERE.outdoor.normal.density)
  private hemi = new HemisphereLight(NIGHT.normal.sky, NIGHT.normal.ground, ATMOSPHERE.outdoor.normal.hemi)
  private moon = new DirectionalLight(NIGHT.normal.moon, ATMOSPHERE.outdoor.normal.moonI)
  private torch = new SpotLight(0xffecc8, 0, 38, 0.46, 0.65, 1.3)
  private skyMat = new MeshBasicMaterial({
    vertexColors: true,
    side: BackSide,
    fog: false,
    depthWrite: false,
  })
  private sky: Mesh
  private viewModel: Group
  private recLight = new MeshBasicMaterial({ color: 0x3a1512 })
  private raise = 0
  private brightness = 1
  private scale = 1
  private nightVision = false
  private composer: EffectComposer
  private bloom = new UnrealBloomPass(new Vector2(1, 1), 0.35, 0.4, 0.8)
  private horror = new ShaderPass(HorrorShader)
  private post = true
  private pixelCap = 2
  private reducedMotion = false
  private aroma: number | null = null
  constructor(private canvas: HTMLCanvasElement, settings: Settings) {
    this.renderer = new WebGLRenderer({
      canvas,
      // Smoothing comes from the multisampled composer target instead.
      antialias: false,
      powerPreference: 'high-performance',
    })
    this.renderer.toneMapping = ACESFilmicToneMapping
    this.renderer.shadowMap.enabled = true
    // r182 removed PCFSoftShadowMap: from there on PCFShadowMap is the soft filter.
    this.renderer.shadowMap.type = Number(REVISION) < 182 ? PCFSoftShadowMap : PCFShadowMap
    this.scene.fog = this.fog
    this.camera.rotation.order = 'YXZ'
    this.moon.position.copy(MOON_OFFSET)
    this.torch.shadow.radius = 4

    // Starts ahead of the held camera so it never overexposes it.
    this.torch.position.set(0.12, -0.12, -0.95)
    this.torch.target.position.set(0, -0.6, -12)
    this.torch.shadow.camera.near = 0.3
    this.torch.shadow.bias = -0.002
    this.torch.shadow.normalBias = 0.03
    this.viewModel = this.buildViewModel()
    this.camera.add(this.torch, this.torch.target, this.viewModel)
    this.sky = this.buildSky()
    this.scene.add(this.camera, this.hemi, this.moon, this.sky)

    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType })
    this.composer = new EffectComposer(this.renderer, target)
    this.composer.addPass(new RenderPass(this.scene, this.camera))
    this.composer.addPass(this.bloom)
    this.composer.addPass(new OutputPass())
    this.composer.addPass(this.horror)
    this.applySettings(settings)
  }

  applySettings(s: Settings) {
    this.brightness = s.brightness
    this.scale = s.renderScale
    // Bulan terlalu redup untuk membentuk bayangan, hanya senter yang memakainya.
    this.torch.castShadow = s.quality !== 'low'
    const high = s.quality === 'high'
    const size = high ? 1024 : 512
    if (this.torch.shadow.mapSize.x !== size) {
      this.torch.shadow.mapSize.set(size, size)
      this.torch.shadow.map?.dispose()
      this.torch.shadow.map = null
    }
    this.pixelCap = high ? 1.75 : s.quality === 'medium' ? 1.25 : 1
    this.reducedMotion = s.reducedMotion
    // Low quality renders straight to the canvas, with no post-processing cost.
    this.post = s.quality !== 'low'
    const samples = high ? 4 : 2
    for (const rt of [this.composer.renderTarget1, this.composer.renderTarget2]) {
      if (rt.samples === samples) continue
      rt.samples = samples
      rt.dispose()
    }
    this.setNightVision(this.nightVision)
    this.resize()
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth
    const h = this.canvas.clientHeight || window.innerHeight
    // Read here too, so moving to a screen with another DPI is picked up.
    const ratio = Math.min(window.devicePixelRatio || 1, this.pixelCap) * this.scale
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(w, h, false)
    this.composer.setPixelRatio(ratio)
    this.composer.setSize(w, h)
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
    this.hemi.color.setHex(n.sky)
    this.hemi.groundColor.setHex(n.ground)
    this.moon.color.setHex(n.moon)
    this.applyAtmosphere()
    this.renderer.toneMappingExposure = n.exposure * this.brightness
    // Night vision brightens everything, so only the hottest pixels may bloom.
    this.bloom.threshold = on ? 1.6 : 0.8
    this.bloom.strength = on ? 0.45 : 0.35
    this.horror.uniforms.vision.value = on ? 1 : 0
  }

  /** Kadar aroma Taru Menyan (0..1). null untuk map tanpa mekanik ini. */
  setAroma(aroma: number | null) {
    this.aroma = aroma
    this.horror.uniforms.stifle.value = aroma === null ? 0 : 1 - aroma
    this.horror.uniforms.relief.value = aroma ?? 0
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
    if (!this.post) {
      this.renderer.render(this.scene, this.camera)
      return
    }
    this.horror.uniforms.time.value = this.reducedMotion ? 0 : (performance.now() / 1000) % 100
    this.horror.uniforms.raise.value = this.raise
    this.composer.render()
  }

  /** Dihitung tiap frame karena pergantian map bisa terjadi kapan saja. */
  private applyAtmosphere() {
    const place = this.scene.getObjectByName('indoor') ? ATMOSPHERE.indoor : ATMOSPHERE.outdoor
    const a = this.nightVision ? place.vision : place.normal
    this.fog.color.setHex(a.fog)
    this.fog.density = a.density
    this.hemi.intensity = a.hemi
    this.moon.intensity = a.moonI
    if (this.aroma !== null) {
      const k = this.aroma
      const vision = this.nightVision
      this.fog.density *= lerp(vision ? 1.1 : 1.22, vision ? 0.8 : 0.6, k)
      this.hemi.intensity *= vision ? 1 : lerp(0.85, 1.2, k)
      this.moon.intensity *= lerp(1, 0.4, k) // tajuk menghalangi bulan
    }
    if (a.skyTint) this.skyMat.color.setRGB(a.skyTint[0], a.skyTint[1], a.skyTint[2])
    else this.skyMat.color.set(0x86ffb0).multiplyScalar(2.4)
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

  /** Langit malam polos tanpa piringan bulan. */
  private buildSky() {
    const geo = new SphereGeometry(SKY_RADIUS, 24, 14)
    const pos = geo.getAttribute('position')
    const colors = new Float32Array(pos.count * 3)
    const horizon = new Color(0x14252a)
    const zenith = new Color(0x0a1118)
    const c = new Color()
    for (let i = 0; i < pos.count; i++) {
      c.copy(horizon).lerp(zenith, clamp((pos.getY(i) / SKY_RADIUS) * 1.7))
      c.toArray(colors, i * 3)
    }
    geo.setAttribute('color', new BufferAttribute(colors, 3))
    const dome = new Mesh(geo, this.skyMat)
    dome.renderOrder = -2
    return dome
  }

  dispose() {
    for (const pass of this.composer.passes) pass.dispose()
    this.composer.dispose()
    this.torch.dispose()
    this.moon.dispose()
    for (const root of [this.sky, this.viewModel]) {
      root.traverse((o) => {
        if (!(o instanceof Mesh)) return
        o.geometry.dispose()
        for (const m of [o.material].flat()) m.dispose()
      })
    }
    this.renderer.dispose()
  }
}
