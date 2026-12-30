import {
  AdditiveBlending,
  BufferAttribute,
  type BufferGeometry,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
} from 'three'
import { clamp, createRng, type Rng } from '../core/math'
import type { ItemId } from '../config/items'
import type { EvidenceTarget } from '../systems/recorder'
import { Colliders } from './colliders'
import { backdropTree, bamboo, banyan, frangipani, grassTuft } from './flora'
import { box, merge, part, surfaceMaterials, zoneSurfaces } from './kit'
import { missionItemGeometry } from './missionItems'
import * as props from './props'
import type { Interactable, Point, World, Zone } from './types'

const BOUND = 44

const ZONES: Zone[] = [
  { id: 'entrance', name: 'Gerbang Selatan', x: 0, z: 38, radius: 8 },
  { id: 'main', name: 'Blok Tengah', x: 0, z: 12, radius: 14 },
  { id: 'investigation', name: 'Makam Lama', x: -25, z: 3, radius: 10 },
  { id: 'hidden', name: 'Pos Penjaga Lama', x: -32, z: -29, radius: 7 },
  { id: 'encounter', name: 'Beringin Tua', x: 8, z: -27, radius: 12 },
  { id: 'extraction', name: 'Gerbang Timur', x: 41, z: 5, radius: 5 },
]

const PATHS: [number, number][][] = [
  [[0, 44], [0, 28], [-3, 14], [2, 2], [6, -10], [8, -24]],
  [[-3, 14], [-16, 7], [-24, 2]],
  [[-24, 2], [-31, -12], [-31, -25]],
  [[2, 2], [18, 3], [44, 5]],
]

const pathDistance = (x: number, z: number) => {
  let best = Infinity
  for (const line of PATHS) {
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1]!
      const [bx, bz] = line[i]!
      const dx = bx - ax
      const dz = bz - az
      const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t))
    }
  }
  return best
}

const height = (x: number, z: number) =>
  0.32 * Math.sin(x * 0.11) * Math.cos(z * 0.09) + 0.12 * Math.sin(x * 0.27 + z * 0.21)

const LAMPS: Point[] = [
  { x: 2.6, z: 38 },
  { x: 4.6, z: 4.4 },
  { x: 39, z: 8 },
]
const LANTERN: Point = { x: 3.4, z: 25 }
const SWING: Point = { x: -19.5, z: 11.5 }
const KNOCK: Point = { x: 17, z: -7 }
const KUNTILANAK_SPOTS = [
  { x: -16, z: -4, lift: 0.35 },
  { x: -33.5, z: 9, lift: 0.35 },
  { x: 13, z: 14, lift: 0.35 },
  { x: -22, z: -13, lift: 0.35 },
]

/** Map 01, TPU Jeruk Purut: a compact, fictionalised tutorial level. */
export function buildCemetery(): World {
  const rng = createRng(1908)
  const group = new Group()
  const solid = new Colliders(BOUND)
  const matte = new MeshLambertMaterial({ vertexColors: true })
  const surfaces = surfaceMaterials()
  const blades = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })

  const addMesh = (geo: BufferGeometry, x: number, z: number, yaw = 0, lift = 0) => {
    const mesh = new Mesh(geo, surfaces)
    mesh.position.set(x, height(x, z) + lift, z)
    mesh.rotation.y = yaw
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }

  group.add(buildGround(surfaces, rng))

  // Landmarks -------------------------------------------------------------
  addMesh(banyan(rng), 8, -35)
  solid.circle(8, -35, 2.5)
  addMesh(props.pavilion(rng), -27, 3)
  for (const x of [-28.9, -25.1])
    for (const z of [1.1, 4.9]) solid.circle(x, z, 0.16, false)
  addMesh(props.keeperHut(rng), -35, -32)
  solid.box(-35, -32, 1.6, 1.4, true)
  addMesh(props.table(rng), -31.4, -29.5)
  solid.box(-31.4, -29.5, 0.6, 0.35)
  addMesh(props.motorbike(rng), -3.2, 40.5, 0.5)
  solid.circle(-3.2, 40.5, 0.7, false)
  addMesh(props.gate(rng), 0, 44.6)
  addMesh(props.gate(rng), 44.6, 5, Math.PI / 2)
  buildWalls(addMesh, rng)

  // Lamps -----------------------------------------------------------------
  const glow = new MeshBasicMaterial({ color: 0xffc271 })
  for (const lamp of LAMPS) {
    addMesh(props.lampPost(rng), lamp.x, lamp.z)
    solid.circle(lamp.x, lamp.z, 0.14, false)
    const glass = new Mesh(props.lampGlass(), glow)
    glass.position.set(lamp.x + 0.62, height(lamp.x, lamp.z) + 2.8, lamp.z)
    group.add(glass)
    const light = new PointLight(0xffa94f, 26, 17, 1.5)
    light.position.copy(glass.position)
    group.add(light)
  }

  // Anomalies -------------------------------------------------------------
  addMesh(props.lampPost(rng), LANTERN.x, LANTERN.z, Math.PI)
  solid.circle(LANTERN.x, LANTERN.z, 0.14, false)
  const lanternMat = new MeshBasicMaterial({ color: 0x9fe0c0 })
  const lantern = new Mesh(props.lampGlass(), lanternMat)
  lantern.position.set(
    LANTERN.x - 0.62,
    height(LANTERN.x, LANTERN.z) + 2.8,
    LANTERN.z,
  )
  const lanternLight = new PointLight(0x9fe0c0, 14, 12, 1.5)
  lanternLight.position.copy(lantern.position)
  group.add(lantern, lanternLight)

  addMesh(props.swingFrame(rng), SWING.x, SWING.z, 0.5)
  const swing = addMesh(props.swingSeat(rng), SWING.x, SWING.z, 0.5, 2.8)
  swing.rotation.order = 'YXZ'
  solid.circle(SWING.x, SWING.z, 0.5, false)

  const still = (
    p: Point,
    lift: number,
    spec: Omit<EvidenceTarget, 'locate'>,
  ): EvidenceTarget => ({
    ...spec,
    locate(out) {
      out.set(p.x, height(p.x, p.z) + lift, p.z)
      return true
    },
  })
  const anomalies: EvidenceTarget[] = [
    still({ x: lantern.position.x, z: LANTERN.z }, 2.6, {
      id: 'lantern',
      name: 'Lentera menyala sendiri',
      kind: 'anomaly',
      minSec: 3,
      idealSec: 6,
      height: 0.4,
      ideal: [2.5, 10],
      maxDistance: 18,
    }),
    still(SWING, 0.4, {
      id: 'swing',
      name: 'Ayunan bergerak sendiri',
      kind: 'anomaly',
      minSec: 3,
      idealSec: 6,
      height: 1,
      ideal: [2.5, 10],
      maxDistance: 18,
    }),
    still(KNOCK, 0, {
      id: 'knock',
      name: 'Ketukan tanpa sumber',
      kind: 'audio',
      minSec: 4,
      idealSec: 8,
      height: 0.4,
      ideal: [0, 6],
      maxDistance: 10,
    }),
  ]

  // Pickups ---------------------------------------------------------------
  const pickup = (
    id: string,
    item: ItemId,
    label: string,
    x: number,
    z: number,
    lift = 0,
    evidence = false,
  ): Interactable => {
    const object = new Group()
    const mesh = new Mesh(missionItemGeometry(item, rng), matte)
    mesh.castShadow = true
    mesh.receiveShadow = true
    const marker = new Mesh(
      new PlaneGeometry(0.7, 0.7).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({
        color: evidence ? 0x8fd6bd : 0xd99a3d,
        transparent: true,
        opacity: 0.16,
        blending: AdditiveBlending,
        depthWrite: false,
      }),
    )
    marker.position.y = 0.012
    object.add(mesh, marker)
    object.position.set(x, height(x, z) + lift + 0.02, z)
    group.add(object)
    return { id, x, z, y: object.position.y, label, kind: 'item', item, evidence, taken: false, object }
  }
  const interactables: Interactable[] = [
    pickup('aid-1', 'first-aid', 'Ambil First Aid Kit', 4.4, 13),
    pickup('aid-2', 'first-aid', 'Ambil First Aid Kit', -28.6, -26),
    pickup('drink-1', 'energy-drink', 'Ambil Energy Drink', -11.5, 11.4),
    pickup('drink-2', 'energy-drink', 'Ambil Energy Drink', 21, 0.6),
    pickup('drink-3', 'energy-drink', 'Ambil Energy Drink', 3.4, -11),
    pickup('gate-key', 'gate-key', 'Ambil Kunci', -36.5, -35.5),
    pickup('battery-1', 'battery', 'Ambil Baterai Cadangan', -0.6, 20),
    pickup('battery-2', 'battery', 'Ambil Baterai Cadangan', -16, 8.5),
    pickup('battery-3', 'battery', 'Ambil Baterai Cadangan', 7.8, -15),
    pickup('notes', 'keeper-notes', 'Ambil Catatan Penjaga', -31.4, -29.4, 0.78, true),
    pickup('rosary', 'old-rosary', 'Ambil Rosario Tua', -27, 3.4, 0.17, true),
    {
      id: 'exit',
      x: 43.4,
      z: 5,
      y: height(43.4, 5) + 1.2,
      label: 'Keluar lewat gerbang timur',
      kind: 'extraction',
      taken: false,
      object: null,
    },
  ]

  // Scatter ---------------------------------------------------------------
  const reserved: (Point & { r: number })[] = [
    { x: 0, z: 40, r: 6 },
    { x: 8, z: -28, r: 11 },
    { x: -27, z: 3, r: 4.4 },
    { x: -33, z: -30, r: 5.5 },
    { x: 41, z: 5, r: 4.5 },
    { ...SWING, r: 2.8 },
    { ...LANTERN, r: 1.6 },
    ...KUNTILANAK_SPOTS.map((k) => ({ ...k, r: 1.8 })),
    ...LAMPS.map((l) => ({ ...l, r: 1.5 })),
    ...interactables.map((i) => ({ x: i.x, z: i.z, r: 1.6 })),
  ]
  const clearOf = (x: number, z: number, margin: number) =>
    pathDistance(x, z) > 1.3 + margin &&
    reserved.every((k) => Math.hypot(k.x - x, k.z - z) > k.r + margin * 0.4)

  const kinds = props.graves(rng)
  const gravePlaces: Placement[][] = kinds.map(() => [])
  for (let gx = -40; gx <= 40; gx += 2.9) {
    for (let gz = -40; gz <= 38; gz += 4) {
      const x = gx + rng() * 0.5
      const z = gz + rng() * 0.8
      if (rng() < 0.27 || !clearOf(x, z, 0.9)) continue
      gravePlaces[Math.floor(rng() * kinds.length)]!.push({
        x,
        z,
        yaw: (rng() - 0.5) * 0.08,
        scale: 0.94 + rng() * 0.14,
      })
      solid.box(x, z, 0.5, 0.98)
      reserved.push({ x, z, r: 1.05 })
    }
  }
  kinds.forEach((geo, i) => group.add(instances(geo, surfaces, gravePlaces[i]!)))

  const treeKinds = [frangipani(rng), frangipani(rng), frangipani(rng)]
  const treePlaces: Placement[][] = treeKinds.map(() => [])
  for (let tries = 0, placed = 0; tries < 900 && placed < 46; tries++) {
    const x = rng() * 82 - 41
    const z = rng() * 82 - 41
    if (!clearOf(x, z, 0.6)) continue
    const scale = 0.95 + rng() * 0.45
    treePlaces[placed % 3]!.push({ x, z, yaw: rng() * 6.28, scale })
    solid.circle(x, z, 0.32 * scale)
    reserved.push({ x, z, r: 2 })
    placed++
  }
  treeKinds.forEach((geo, i) => group.add(instances(geo, surfaces, treePlaces[i]!)))

  // Bamboo screens the hidden zone from the main path.
  const bambooPlaces: Placement[] = [
    [-26, -20], [-23.5, -23], [-24, -27], [-37, -21], [-40, -25], [-26, -33],
    [30, -30], [33, -27], [35, 30], [-36, 30], [-33, 33],
  ].map(([x, z]) => ({ x: x!, z: z!, yaw: rng() * 6, scale: 0.9 + rng() * 0.3 }))
  bambooPlaces.forEach((b) => solid.circle(b.x, b.z, 1.05))
  group.add(instances(bamboo(rng), surfaces, bambooPlaces))

  const ring: Placement[] = []
  for (let i = 0; i < 66; i++) {
    const a = (i / 66) * Math.PI * 2
    const r = 51 + rng() * 9
    // Square off the ring so it hugs the walls.
    const k = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)))
    const reach = Math.min(r * k, 68)
    ring.push({
      x: Math.cos(a) * reach,
      z: Math.sin(a) * reach,
      yaw: rng() * 6,
      scale: 0.9 + rng() * 0.6,
    })
  }
  group.add(instances(backdropTree(rng), surfaces, ring, false))

  const tufts: Placement[] = []
  for (let i = 0; i < 1100; i++) {
    const x = rng() * 86 - 43
    const z = rng() * 86 - 43
    if (pathDistance(x, z) < 1.2) continue
    tufts.push({ x, z, yaw: rng() * 6, scale: 0.8 + rng() * 0.9 })
  }
  group.add(instances(grassTuft(rng), blades, tufts, false))

  return {
    group,
    spawn: { x: 0, z: 41, yaw: 0 },
    zones: ZONES,
    interactables,
    anomalies,
    spots: {
      signature: [
        { x: 8, z: -29.5 },
        { x: 1.5, z: -29 },
        { x: 15, z: -29 },
        { x: 4, z: -24 },
        { x: 13, z: -22 },
      ],
      kuntilanak: KUNTILANAK_SPOTS,
    },
    height,
    surface: (x, z) => (pathDistance(x, z) < 1.4 ? 'path' : 'grass'),
    resolve: (p, r) => solid.resolve(p, r),
    isFree: (x, z, r) => solid.isFree(x, z, r),
    sees: (ax, az, bx, bz) => solid.sees(ax, az, bx, bz),
    lampLight(x, z) {
      const nearest = Math.min(
        ...[...LAMPS, LANTERN].map((l) => Math.hypot(l.x - x, l.z - z)),
      )
      return clamp(1.1 - nearest / 9)
    },
    update(_dt, time) {
      // Slow, smooth pulse: never a strobe.
      const pulse = 0.55 + 0.45 * Math.sin(time * 1.7) * Math.sin(time * 0.6 + 1)
      lanternLight.intensity = 14 * pulse
      lanternMat.color.setHex(0x9fe0c0).multiplyScalar(0.25 + pulse * 0.75)
      swing.rotation.x = Math.sin(time * 1.9) * 0.42
      for (const item of interactables) {
        const marker = item.object?.children[1] as Mesh | undefined
        if (marker) {
          ;(marker.material as MeshBasicMaterial).opacity =
            0.14 + 0.08 * Math.sin(time * 2.4)
        }
      }
    },
    reset() {
      for (const i of interactables) {
        i.taken = false
        if (i.object) i.object.visible = true
      }
    },
  }
}

interface Placement extends Point {
  yaw: number
  scale: number
}

function instances(
  geo: BufferGeometry,
  material: Material | Material[],
  places: Placement[],
  shadows = true,
) {
  const mesh = new InstancedMesh(geo, material, places.length)
  const dummy = new Object3D()
  places.forEach((p, i) => {
    dummy.position.set(p.x, height(p.x, p.z), p.z)
    dummy.rotation.y = p.yaw
    dummy.scale.setScalar(p.scale)
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
  })
  mesh.castShadow = shadows
  mesh.receiveShadow = shadows
  mesh.computeBoundingSphere()
  return mesh
}

function buildGround(material: Material[], rng: Rng) {
  const plane = new PlaneGeometry(140, 140, 112, 112).rotateX(-Math.PI / 2)
  const pos = plane.getAttribute('position')
  for (let i = 0; i < pos.count; i++) pos.setY(i, height(pos.getX(i), pos.getZ(i)))
  // Normal dihitung selagi masih terindeks agar tanah mulus, bukan per segitiga.
  plane.computeVertexNormals()
  const geo = plane.toNonIndexed()
  plane.dispose()
  const p = geo.getAttribute('position')
  const colors = new Float32Array(p.count * 3)
  const soil = new Color(0x9c8264)
  const grass = new Color(0x718a5c)
  const dry = new Color(0x8c8a68)
  const c = new Color()
  for (let i = 0; i < p.count; i++) {
    // Tetap ambil satu angka acak per segitiga agar tata letak level tidak bergeser.
    if (i % 3 === 0) rng()
    const x = p.getX(i)
    const z = p.getZ(i)
    const patch = clamp(0.5 + 0.5 * Math.sin(x * 0.31 + Math.sin(z * 0.23) * 2))
    c.copy(grass).lerp(dry, patch * 0.7)
    c.lerp(soil, clamp(1.6 - pathDistance(x, z) / 1.25))
    c.multiplyScalar(0.94 + 0.08 * Math.sin(x * 0.9 + z * 0.4) * Math.sin(z * 0.7))
    c.toArray(colors, i * 3)
  }
  geo.setAttribute('color', new BufferAttribute(colors, 3))
  const textured = zoneSurfaces(geo, (x, _y, z) => (pathDistance(x, z) < 1.4 ? 'soil' : 'grass'))
  const mesh = new Mesh(textured, material)
  mesh.receiveShadow = true
  return mesh
}

function buildWalls(
  addMesh: (geo: BufferGeometry, x: number, z: number, yaw?: number) => Mesh,
  rng: Rng,
) {
  // Each side is a list of [centre, length], leaving gaps for the gates.
  const full: [number, number][] = [[0, 90]]
  const south: [number, number][] = [[-23.7, 43], [23.7, 43]]
  const east: [number, number][] = [[-21.2, 48], [26.2, 38]]
  const run = (segments: [number, number][], place: (t: number) => Point, yaw: number) => {
    for (const [centre, length] of segments) {
      const pieces: BufferGeometry[] = [
        part(box(length, 2.3, 0.3), 0x8a8d7e, { p: [0, 0.9, 0] }, 0.08, rng, 'plaster'),
        part(box(length, 0.14, 0.46), 0x6e746a, { p: [0, 2.1, 0] }, 0.05, rng, 'stone'),
      ]
      for (let x = -length / 2; x <= length / 2; x += 4.3) {
        pieces.push(part(box(0.42, 2.5, 0.46), 0x7b8074, { p: [x, 1, 0] }, 0.08, rng, 'brick'))
      }
      const at = place(centre)
      addMesh(merge(pieces), at.x, at.z, yaw)
    }
  }
  run(full, (t) => ({ x: t, z: -45 }), 0)
  run(full, (t) => ({ x: -45, z: t }), Math.PI / 2)
  run(south, (t) => ({ x: t, z: 45 }), 0)
  // Rotated a quarter turn, a piece runs along z, so centres map directly.
  run(east, (t) => ({ x: 45, z: t }), Math.PI / 2)
}
