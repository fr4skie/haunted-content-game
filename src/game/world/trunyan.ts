import {
  BoxGeometry, BufferAttribute, type BufferGeometry, ConeGeometry, DoubleSide, Group,
  Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, PointLight,
} from 'three'
import type { ItemId } from '../config/items'
import { clamp, createRng } from '../core/math'
import type { EvidenceTarget } from '../systems/recorder'
import { Colliders } from './colliders'
import { bamboo, banyan, frangipani, grassTuft } from './flora'
import { merge, part, surfaceMaterials, zoneSurfaces } from './kit'
import { missionItemGeometry, missionMarker } from './missionItems'
import * as props from './props'
import type { Interactable, Point, World, Zone } from './types'

const BOUND = 40
const SHORE = -26

const ZONES: Zone[] = [
  { id: 'entrance', name: 'Jalur Desa', x: 0, z: 34, radius: 7 },
  { id: 'main', name: 'Permukiman', x: 0, z: 12, radius: 13 },
  { id: 'investigation', name: 'Kebun Bambu', x: 23, z: 8, radius: 9 },
  { id: 'hidden', name: 'Pondok Hutan', x: 28, z: -26, radius: 7 },
  { id: 'encounter', name: 'Taru Menyan', x: 4, z: -22, radius: 11 },
  { id: 'extraction', name: 'Dermaga', x: -23, z: 8, radius: 5 },
]

const PATHS: [number, number, number, number][] = [
  [0, 38, 0, 12], [0, 12, 4, -20], [0, 12, -25, 8], [0, 12, 23, 8], [23, 8, 28, -24],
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

/** Map 02. A fictional village: it deliberately shows no burial practice or sacred object. */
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
    colors.set(pathDistance(x, z) < 1.4 ? [0.27, 0.2, 0.13] : [0.13, 0.22, 0.11], i * 3)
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
    new MeshLambertMaterial({ color: 0x14323a, side: DoubleSide }),
  )
  lake.position.set(SHORE - 20, -0.35, 0)
  group.add(lake)
  solid.box(SHORE - 8, 0, 8, BOUND, false)

  add(banyan(rng), 4, -31, 0, 1.6)
  solid.circle(4, -31, 3.8)

  const house = merge([
    part(new BoxGeometry(3.4, 2, 2.8), 0x5b4633, { p: [0, 1, 0] }, 0.1, rng, 'wood'),
    part(new ConeGeometry(3, 1.5, 4), 0x2f2a26, { p: [0, 2.75, 0], r: [0, Math.PI / 4, 0] }, 0.1, rng, 'wood'),
    part(new BoxGeometry(0.8, 1.3, 0.1), 0x1b140f, { p: [0, 0.65, 1.42] }, 0.05, rng, 'wood'),
  ])
  for (const [x, z] of [[-9, 20], [9, 22], [-10, 2], [10, 0], [-8, -8], [31, -29]] as const) {
    add(house, x, z)
    solid.box(x, z, 1.7, 1.4, true)
  }

  // Jetty and boats. The planks sit over the shore.
  const deck = merge([part(new BoxGeometry(8, 0.14, 2.2), 0x4a3a2a, { p: [0, 0.08, 0] }, 0.12, rng, 'wood')])
  const jetty = add(deck, -26, 8)
  jetty.position.y = 0
  const hull = merge([part(new BoxGeometry(3, 0.4, 0.9), 0x3d2c20, {}, 0.12, rng, 'wood')])
  const boat = add(hull, -28, 14, 0.3)
  boat.position.y = -0.2

  const lampMat = new MeshBasicMaterial({ color: 0xffc271 })
  const lamps: Point[] = [{ x: 2.4, z: 33 }, { x: -3, z: 10 }, { x: -22, z: 10 }]
  const lights = lamps.map((l) => {
    add(props.lampPost(rng), l.x, l.z)
    solid.circle(l.x, l.z, 0.14, false)
    const glass = new Mesh(props.lampGlass(), lampMat)
    glass.position.set(l.x + 0.62, height(l.x, l.z) + 2.8, l.z)
    const light = new PointLight(0xffa94f, 22, 16, 1.5)
    light.position.copy(glass.position)
    group.add(glass, light)
    return light
  })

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

  return {
    group,
    spawn: { x: 0, z: 37, yaw: 0 },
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
      lights.forEach((l, i) => (l.intensity = 22 + Math.sin(time * 1.3 + i) * 3))
    },
    reset() {
      for (const i of interactables) {
        i.taken = false
        if (i.object) i.object.visible = true
      }
    },
  }
}
