import {
  BoxGeometry, BufferAttribute, type BufferGeometry, ConeGeometry, DoubleSide, Group,
  Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, PointLight, ShaderMaterial,
} from 'three'
import type { ItemId } from '../config/items'
import { clamp, createRng } from '../core/math'
import type { EvidenceTarget } from '../systems/recorder'
import { Colliders } from './colliders'
import { bamboo, frangipani, grassTuft } from './flora'
import { merge, part, surfaceMaterials, zoneSurfaces } from './kit'
import { missionItemGeometry, missionMarker } from './missionItems'
import * as props from './props'
import type { Interactable, Point, World, Zone } from './types'

const BOUND = 40
const SHORE = -26
const TREE: Point = { x: 4, z: -31 }

/** Kemampuan tambahan Map 02: kadar aroma Taru Menyan, 0 (jauh) sampai 1 (dekat). */
export interface Sanctuary {
  aroma(x: number, z: number): number
}
const aromaAt = (x: number, z: number) => {
  const t = clamp((22 - Math.hypot(x - TREE.x, z - TREE.z)) / 13)
  return t * t * (3 - 2 * t)
}

const ZONES: Zone[] = [
  { id: 'entrance', name: 'Jalur Desa', x: 0, z: 34, radius: 7 },
  { id: 'main', name: 'Permukiman', x: 0, z: 12, radius: 13 },
  { id: 'investigation', name: 'Kebun Bambu', x: 23, z: 8, radius: 9 },
  { id: 'hidden', name: 'Pondok Hutan', x: 28, z: -26, radius: 7 },
  { id: 'encounter', name: 'Taru Menyan', x: 4, z: -22, radius: 11 },
  { id: 'extraction', name: 'Dermaga', x: -23, z: 8, radius: 5 },
]

const PATHS: [number, number, number, number][] = [
  [0, 38, 0, 12], [0, 12, 4, -20], [0, 12, 23, 8], [23, 8, 28, -24],
  // Jalur tepi danau: memutari tebing kaldera lewat utara atau selatan.
  [-23.5, 8, -23, -7], [-23, -7, -15, -5], [-15, -5, -4, -3], [-4, -3, 0, 6],
  [-23.5, 8, -23, 20], [-23, 20, 0, 24],
]

const pathDistance = (x: number, z: number) =>
  Math.min(
    ...PATHS.map(([ax, az, bx, bz]) => {
      const dx = bx - ax
      const dz = bz - az
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))
      return Math.hypot(x - ax - dx * t, z - az - dz * t)
    }),
  )

const height = (x: number, z: number) =>
  x < SHORE ? -0.9 : 0.25 * Math.sin(x * 0.13) * Math.cos(z * 0.1)

/**
 * Map 02. Versi fiksi yang terinspirasi tradisi mepasah di Trunyan. Sema
 * digambarkan hening dan statis: bukan musuh, bukan benda yang bisa diambil.
 */
export function buildTrunyan(): World {
  const rng = createRng(2002)
  const group = new Group()
  const solid = new Colliders(BOUND)
  const matte = new MeshLambertMaterial({ vertexColors: true })

  const surfaces = surfaceMaterials()

  const add = (geo: BufferGeometry, x: number, z: number, yaw = 0, scale = 1) => {
    const mesh = new Mesh(geo, surfaces)
    mesh.position.set(x, height(x, z), z)
    mesh.rotation.y = yaw
    mesh.scale.setScalar(scale)
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }

  const ground = new PlaneGeometry(120, 120, 120, 120).rotateX(-Math.PI / 2)
  const pos = ground.getAttribute('position')
  const colors = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    pos.setY(i, height(x, z))
    const far = Math.hypot(x - TREE.x, z - TREE.z)
    const base = pathDistance(x, z) < 1.4 ? [0.27, 0.2, 0.13] : far < 12 ? [0.2, 0.2, 0.16] : [0.13, 0.22, 0.11]
    const dim = 1 - 0.4 * clamp((far - 14) / 24) // pinggiran lebih gelap
    colors.set(base.map((c) => c * dim), i * 3)
  }
  ground.setAttribute('color', new BufferAttribute(colors, 3))
  ground.computeVertexNormals()
  const floor = new Mesh(
    zoneSurfaces(ground, (x, _y, z) => (pathDistance(x, z) < 1.4 ? 'soil' : 'grass')),
    surfaces,
  )
  floor.receiveShadow = true
  group.add(floor)

  const lake = new Mesh(
    new PlaneGeometry(40, 120).rotateX(-Math.PI / 2),
    new MeshLambertMaterial({ color: 0x071318, side: DoubleSide }),
  )
  lake.position.set(SHORE - 20, -0.35, 0)
  group.add(lake)
  solid.box(SHORE - 8, 0, 8, BOUND, false)

  add(props.taruMenyan(rng), TREE.x, TREE.z)
  solid.circle(TREE.x, TREE.z, 2.4)

  // Ancak saji di sekeliling pohon. true = lapuk terbuka.
  const cages = [
    [-4, -30, 0.1, false], [-4.5, -34, -0.12, true], [-2, -27.5, -0.08, false],
    [10, -28, 0.12, true], [12, -32, -0.1, false], [10, -35.5, 0.08, false], [-9, -28, -0.14, true],
  ] as const
  for (const [x, z, yaw, open] of cages) {
    add(props.ancakSaji(rng, open), x, z, yaw)
    solid.box(x, z, 0.75, 1.2, false)
  }

  // Gerbang dan tembok rendah pembatas sema. Ujung tembok terbuka agar tidak buntu.
  add(props.mossGate(rng), 2.8, -10.5)
  for (const x of [0.8, 4.8]) solid.box(x, -10.5, 0.55, 0.55, true)
  const wall = (from: number, to: number) => {
    const stones = []
    for (let x = from; x <= to; x += 0.9) stones.push(props.rock(rng, x, -10.5, 0.55, 0.7 + rng() * 0.25))
    add(merge(stones), 0, 0).position.y = 0
    solid.box((from + to) / 2, -10.5, (to - from) / 2 + 0.4, 0.5, false)
  }
  wall(-11, 0)
  wall(5.6, 15)

  // Tebing kaldera di tepi jalur danau, dan dinding kaldera di tiga sisi peta.
  const cliff = []
  for (let z = -2; z <= 16; z += 1.5) cliff.push(props.rock(rng, -20, z, 1.3, 2.4 + rng() * 2))
  for (let i = -38; i <= 38; i += 3.6) {
    cliff.push(props.rock(rng, 41, i, 2.8, 5 + rng() * 4))
    if (i > SHORE) cliff.push(props.rock(rng, i, -41, 2.8, 5 + rng() * 4), props.rock(rng, i, 41, 2.8, 4 + rng() * 3))
  }
  add(merge(cliff), 0, 0).position.y = 0
  solid.box(-20, 7, 1.1, 9.8, true)

  const house = merge([
    part(new BoxGeometry(3.4, 2, 2.8), 0x5b4633, { p: [0, 1, 0] }, 0.1, rng, 'wood'),
    part(new ConeGeometry(3, 1.5, 4), 0x2f2a26, { p: [0, 2.75, 0], r: [0, Math.PI / 4, 0] }, 0.1, rng, 'wood'),
    part(new BoxGeometry(0.8, 1.3, 0.1), 0x1b140f, { p: [0, 0.65, 1.42] }, 0.05, rng, 'wood'),
  ])
  for (const [x, z] of [[-9, 20], [9, 22], [-10, 2], [10, 0], [-8, -8], [31, -29]] as const) {
    add(house, x, z)
    solid.box(x, z, 1.7, 1.4, true)
  }

  // Dermaga kayu dengan tiang tambat, dua perahu kecil.
  const planks = []
  for (let x = -4; x <= 4; x += 0.55)
    planks.push(part(new BoxGeometry(0.5, 0.12, 2.2), 0x4a3a2a, { p: [x, 0.08 + rng() * 0.03, 0] }, 0.18, rng, 'wood'))
  for (const x of [-4, -1.5, 1])
    for (const z of [-1.15, 1.15])
      planks.push(part(new BoxGeometry(0.2, 1.6, 0.2), 0x342a20, { p: [x, -0.25, z] }, 0.12, rng, 'wood'))
  add(merge(planks), -26, 8).position.y = 0
  const canoe = () =>
    merge([
      part(new BoxGeometry(2.6, 0.12, 0.8), 0x33251b, {}, 0.12, rng, 'wood'),
      ...[-0.42, 0.42].map((z) => part(new BoxGeometry(2.6, 0.34, 0.08), 0x3d2c20, { p: [0, 0.18, z] }, 0.12, rng, 'wood')),
      ...[-1, 1].map((s) =>
        part(new ConeGeometry(0.46, 0.9, 4), 0x3d2c20, { p: [s * 1.7, 0.16, 0], r: [0, 0, (-s * Math.PI) / 2], s: [1, 1, 0.9] }, 0.12, rng, 'wood')),
    ])
  const boat = add(canoe(), -28, 14, 0.3)
  boat.position.y = -0.2
  add(canoe(), -28.4, 10, -0.1).position.y = -0.22

  const lampMat = new MeshBasicMaterial({ color: 0xffc271 })
  const flameMat = new MeshBasicMaterial({ color: 0xff9a3c })
  const torches: Point[] = [{ x: 0.3, z: -9.4 }, { x: -1.5, z: -25.5 }, { x: 8.5, z: -30 }]
  const posts: Point[] = [{ x: -3, z: 10 }, { x: -22, z: 10 }]
  const lamps: Point[] = [...posts, ...torches]
  const flames: Mesh[] = []
  const lights = lamps.map((l, i) => {
    const torch = i >= posts.length
    add(torch ? props.torchPost(rng) : props.lampPost(rng), l.x, l.z)
    solid.circle(l.x, l.z, 0.14, false)
    const glass = new Mesh(torch ? props.torchFlame() : props.lampGlass(), torch ? flameMat : lampMat)
    glass.position.set(l.x + (torch ? 0 : 0.62), height(l.x, l.z) + (torch ? 1.88 : 2.8), l.z)
    if (torch) flames.push(glass)
    const light = new PointLight(0xffa94f, torch ? 9 : 18, torch ? 9 : 14, 1.5)
    light.position.copy(glass.position)
    group.add(glass, light)
    return light
  })

  // Kabut dingin rendah: dua lapis tipis. Menipis di sekitar Taru Menyan.
  const mistMat = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { time: { value: 0 } },
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: `
      uniform float time;
      varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz * 0.35;
        float n = sin(p.x + time * 0.21 + sin(p.y * 1.7)) * sin(p.y * 1.3 - time * 0.16 + sin(p.x * 0.9));
        float view = distance(vWorld, cameraPosition);
        float alpha = (0.13 + 0.11 * n) * smoothstep(0.8, 4.0, view) * (1.0 - smoothstep(18.0, 34.0, view));
        alpha *= mix(0.15, 1.0, smoothstep(8.0, 20.0, distance(vWorld.xz, vec2(${TREE.x.toFixed(1)}, ${TREE.z.toFixed(1)}))));
        gl_FragColor = vec4(0.16, 0.23, 0.26, alpha);
        #include <colorspace_fragment>
      }`,
  })
  const mistGeo = new PlaneGeometry(90, 90).rotateX(-Math.PI / 2)
  for (const y of [0.22, 0.55]) {
    const mist = new Mesh(mistGeo, mistMat)
    mist.position.y = y
    group.add(mist)
  }

  const still = (
    p: Point,
    spec: Omit<EvidenceTarget, 'locate'>,
  ): EvidenceTarget => ({
    ...spec,
    locate(out) {
      out.set(p.x, Math.max(0, height(p.x, p.z)) + 0.6, p.z)
      return true
    },
  })
  const shared = { minSec: 3, idealSec: 6, height: 0.8, ideal: [2.5, 10] as [number, number], maxDistance: 18 }
  const anomalies: EvidenceTarget[] = [
    still({ x: -27, z: 14 }, { ...shared, id: 'boat', name: 'Perahu bergoyang tanpa angin', kind: 'anomaly' }),
    still({ x: 24, z: 12 }, { ...shared, id: 'chime', name: 'Bambu berbunyi sendiri', kind: 'audio' }),
  ]

  const pickup = (
    id: string, item: ItemId, label: string, x: number, z: number, evidence = false,
  ): Interactable => {
    const object = new Group()
    const mesh = new Mesh(missionItemGeometry(item, rng), matte)
    mesh.castShadow = true
    mesh.receiveShadow = true
    object.add(mesh)
    if (item === 'battery' || item === 'gate-key') object.add(missionMarker())
    object.position.set(x, height(x, z) + 0.05, z)
    group.add(object)
    return { id, x, z, y: object.position.y, label, kind: 'item', item, evidence, taken: false, object }
  }
  const interactables: Interactable[] = [
    pickup('t-aid-1', 'first-aid', 'Ambil First Aid Kit', 3, 8),
    pickup('t-aid-2', 'first-aid', 'Ambil First Aid Kit', 20, -10),
    pickup('t-drink-1', 'energy-drink', 'Ambil Energy Drink', -14, 9),
    pickup('t-drink-2', 'energy-drink', 'Ambil Energy Drink', 3, -8),
    pickup('t-note-1', 'keeper-notes', 'Ambil Catatan Lama', 21, 5, true),
    pickup('t-note-2', 'keeper-notes', 'Ambil Catatan Pondok', 28, -25.5, true),
    pickup('t-gate-key', 'gate-key', 'Ambil Kunci', 4, -36.5),
    pickup('t-battery-1', 'battery', 'Ambil Baterai Cadangan', 1.5, 24),
    pickup('t-battery-2', 'battery', 'Ambil Baterai Cadangan', 13, 9.5),
    pickup('t-battery-3', 'battery', 'Ambil Baterai Cadangan', 26.5, -12),
    { id: 'exit', x: -24.5, z: 8, y: 1.2, label: 'Naik perahu di dermaga', kind: 'extraction', taken: false, object: null },
  ]

  const clear = (x: number, z: number) =>
    x > SHORE + 2 &&
    pathDistance(x, z) > 2.2 &&
    ZONES.every((q) => q.id === 'main' || Math.hypot(q.x - x, q.z - z) > q.radius * 0.7) &&
    interactables.every((i) => Math.hypot(i.x - x, i.z - z) > 2.5) &&
    solid.isFree(x, z, 1.4)
  const trees = [frangipani(rng), bamboo(rng)]
  for (let tries = 0, placed = 0; tries < 900 && placed < 60; tries++) {
    const x = rng() * 76 - 38
    const z = rng() * 76 - 38
    if (!clear(x, z)) continue
    add(trees[placed % 2]!, x, z, rng() * 6, 0.9 + rng() * 0.4)
    solid.circle(x, z, placed % 2 ? 0.9 : 0.35)
    placed++
  }
  const tuft = grassTuft(rng)
  const blades = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })
  for (let i = 0; i < 250; i++) {
    const x = rng() * 62 - 24
    const z = rng() * 76 - 38
    if (pathDistance(x, z) > 1.4) Object.assign(add(tuft, x, z, rng() * 6), { material: blades, castShadow: false })
  }

  const world: World & Sanctuary = {
    aroma: aromaAt,
    group,
    spawn: { x: -23.5, z: 8, yaw: -Math.PI / 2 },
    zones: ZONES,
    interactables,
    anomalies,
    spots: {
      signature: [{ x: 4, z: -26 }, { x: -3, z: -24 }, { x: 11, z: -24 }, { x: 1, z: -18 }, { x: 10, z: -16 }],
      // Shared "standing spots" for passive spirits.
      kuntilanak: [
        { x: -6, z: 14, lift: 0 }, { x: 16, z: 8, lift: 0 }, { x: 6, z: -6, lift: 0 }, { x: -16, z: 6, lift: 0 },
      ],
    },
    height,
    surface: (x, z) => (pathDistance(x, z) < 1.4 ? 'path' : 'grass'),
    resolve: (p, r) => solid.resolve(p, r),
    isFree: (x, z, r) => solid.isFree(x, z, r),
    sees: (ax, az, bx, bz) => solid.sees(ax, az, bx, bz),
    lampLight: (x, z) => clamp(1.1 - Math.min(...lamps.map((l) => Math.hypot(l.x - x, l.z - z))) / 9),
    update(_dt, time) {
      boat.rotation.z = Math.sin(time * 1.6) * 0.18
      mistMat.uniforms.time!.value = time
      lights.forEach((l, i) => {
        const torch = i >= posts.length
        l.intensity = (torch ? 9 : 18) + Math.sin(time * (torch ? 9 : 1.3) + i * 2) * (torch ? 1.2 : 2)
      })
      flames.forEach((f, i) => (f.scale.y = 1 + Math.sin(time * 11 + i * 3) * 0.18))
    },
    reset() {
      for (const i of interactables) {
        i.taken = false
        if (i.object) i.object.visible = true
      }
    },
  }
  return world
}
