import {
  BufferAttribute, type BufferGeometry, Color, CylinderGeometry, Group,
  IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry,
  PointLight, TorusGeometry,
} from 'three'
import type { ItemId } from '../config/items'
import { clamp, createRng, type Rng } from '../core/math'
import type { EvidenceTarget } from '../systems/recorder'
import { Colliders } from './colliders'
import {
  box, merge, part as basePart, skin, surfaceMaterials, zoneSurfaces, type Surface,
} from './kit'
import { missionItemGeometry, missionMarker } from './missionItems'
import * as props from './props'
import type { Interactable, Point, World, Zone } from './types'

const BOUND = 40
const DEPTH = -2.4
/** Ceiling height of the ground floor. */
const ROOF = 6.2

const ZONES: Zone[] = [
  { id: 'entrance', name: 'Lobi Depan', x: 0, z: 34, radius: 6 },
  { id: 'main', name: 'Lorong Seribu Pintu', x: 0, z: 10, radius: 13 },
  { id: 'investigation', name: 'Ruang Bawah Tanah', x: 24, z: -18, radius: 10 },
  { id: 'hidden', name: 'Ruang Arsip', x: -26, z: -27, radius: 7 },
  { id: 'encounter', name: 'Aula Utama', x: 0, z: -22, radius: 11 },
  { id: 'extraction', name: 'Gerbang Samping', x: -24, z: 12, radius: 5 },
]

/** Flat ground, a sunken basement, and one ramp leading down into it. */
const height = (x: number, z: number) => {
  if (x >= 14 && x <= 34 && z >= -30 && z <= -6) return DEPTH
  if (x >= 20 && x <= 28 && z > -6 && z < 2) return (DEPTH * (2 - z)) / 8
  return 0
}

/** Straight walls as [x1, z1, x2, z2, baseY]. */
const WALLS: [number, number, number, number, number][] = [
  // Facade and main corridor, with a gap on each side at z 8..16.
  [-18, 28, -2.5, 28, 0], [2.5, 28, 18, 28, 0],
  [-5, 16, -5, 28, 0], [-5, -10, -5, 8, 0], [5, 16, 5, 28, 0], [5, -10, 5, 8, 0],
  // Great hall. The west gap leads to the archive.
  [-12, -10, -3, -10, 0], [3, -10, 12, -10, 0], [-12, -34, 12, -34, 0],
  [12, -34, 12, -10, 0], [-12, -34, -12, -30, 0], [-12, -23, -12, -10, 0],
  // Archive room.
  [-32, -33, -20, -33, 0], [-32, -33, -32, -21, 0], [-32, -21, -23, -21, 0],
  // Basement and ramp.
  [14, -30, 14, -6, DEPTH], [34, -30, 34, -6, DEPTH], [14, -30, 34, -30, DEPTH],
  [14, -6, 20, -6, DEPTH], [28, -6, 34, -6, DEPTH], [20, -6, 20, 2, DEPTH], [28, -6, 28, 2, DEPTH],
]

/**
 * Outer brick shell as [x1, z1, x2, z2, inward yaw]. It closes every walkable area.
 * The only opening is the side gate (x -26.5, z 8..16).
 */
const SHELL: [number, number, number, number, number][] = [
  [-26.5, 39, 34, 39, Math.PI],
  [34, -6, 34, 39, -Math.PI / 2],
  [-26.5, -21, -26.5, 0, Math.PI / 2],
  [-26.5, 0, -26.5, 8, Math.PI / 2],
  [-26.5, 16, -26.5, 26, Math.PI / 2],
  [-26.5, 26, -26.5, 39, Math.PI / 2],
  // Seals the back of the archive passage and the slot beside the basement.
  [-20, -33, -12, -33, 0],
  [12, -30, 14, -30, 0],
]

const PLASTER = 0xaaa28c
const TRIM = 0xd0c8ae
const BRICK = 0x7e4332
const IRON = 0x2b3132
const WOOD = 0x4a3323
const PAPER = 0xcfc5a6

type Vec = [number, number, number]

/** Jenis permukaan ditentukan dari warna dasar. Warna lain tetap polos. */
const SKINS: Record<number, Surface> = {
  [PLASTER]: 'plaster',
  [TRIM]: 'plaster',
  [BRICK]: 'brick',
  [IRON]: 'iron',
  [WOOD]: 'wood',
  0x3f2c1e: 'wood', // daun pintu
  0x1c130d: 'wood',
  0x6a5a44: 'wood',
  0x4a4036: 'stone', // dinding bawah tanah
  0x6b665c: 'stone', // balok beton
  0x5a4a3a: 'iron', // pipa
  0x8c7a4a: 'iron', // ujung pagar
}

const part = (...args: Parameters<typeof basePart>) =>
  skin(SKINS[args[1]] ?? 'plain', basePart(...args))

/** Salinan material yang diredupkan untuk interior. Teksturnya tetap dipakai bersama. */
let indoorCache: ReturnType<typeof surfaceMaterials> | null = null
const indoorMaterials = () =>
  (indoorCache ??= surfaceMaterials().map((material) => {
    const copy = material.clone()
    copy.color.multiply(new Color(0xa39c92))
    return copy
  }))

const block = (rng: Rng, hex: number, size: Vec, p: Vec, r: Vec = [0, 0, 0]) =>
  part(box(...size), hex, { p, r }, 0.1, rng)

/** Turns a set of parts built at the origin, then moves them into place. */
const at = (parts: BufferGeometry[], x: number, y: number, z: number, yaw = 0) =>
  parts.map((g) => g.rotateY(yaw).translate(x, y, z))

/** Half ring in the XY plane, bulging upward. */
const arch = (rng: Rng, hex: number, radius: number, tube: number, y: number, rise = 1) =>
  part(new TorusGeometry(radius, tube, 4, 14, Math.PI), hex, { p: [0, y, 0], s: [1, rise, 1] }, 0.08, rng)

/** Tall arched window facing +Z. The pane is returned apart so it can glow. */
function colonialWindow(rng: Rng, x: number, z: number, yaw: number) {
  const frame = [
    ...[-0.62, 0, 0.62].map((dx) => block(rng, TRIM, [0.09, 2.3, 0.1], [dx, 2, 0.05])),
    ...[0.85, 1.9, 3.15].map((y) => block(rng, TRIM, [1.4, 0.09, 0.1], [0, y, 0.05])),
    block(rng, TRIM, [1.7, 0.18, 0.3], [0, 0.75, 0.08]),
    arch(rng, TRIM, 0.64, 0.08, 3.15),
  ]
  const pane = [
    block(rng, 0xffffff, [1.2, 2.3, 0.03], [0, 2, 0]),
    part(new CylinderGeometry(0.6, 0.6, 0.03, 10, 1, false, Math.PI / 2, Math.PI), 0xffffff,
      { p: [0, 3.15, 0], r: [Math.PI / 2, 0, 0] }, 0, rng),
  ]
  return { frame: at(frame, x, 0, z, yaw), pane: at(pane, x, 0, z, yaw) }
}

/** Round column with a square base and capital. */
const column = (rng: Rng, h: number) => [
  block(rng, TRIM, [1.2, 0.35, 1.2], [0, 0.17, 0]),
  part(new CylinderGeometry(0.4, 0.5, h - 0.6, 10), PLASTER, { p: [0, h / 2, 0] }, 0.08, rng),
  block(rng, TRIM, [1.15, 0.28, 1.15], [0, h - 0.14, 0]),
]

/** Shut double door with a dim transom light, facing +Z. */
function shutDoor(rng: Rng, x: number, z: number, yaw: number) {
  const frame = [
    block(rng, 0x3f2c1e, [1.5, 3.1, 0.1], [0, 1.55, 0.02]),
    block(rng, 0x1c130d, [0.06, 3, 0.14], [0, 1.55, 0.02]),
    ...[-0.85, 0.85].map((dx) => block(rng, TRIM, [0.18, 3.9, 0.18], [dx, 1.95, 0.03])),
    ...[3.2, 3.9].map((y) => block(rng, TRIM, [1.9, 0.14, 0.2], [0, y, 0.03])),
  ]
  const pane = [block(rng, 0xffffff, [1.5, 0.5, 0.03], [0, 3.55, 0])]
  return { frame: at(frame, x, 0, z, yaw), pane: at(pane, x, 0, z, yaw) }
}

/** Archive shelf facing +Z, with untidy files. */
function shelf(rng: Rng) {
  const parts = [-0.95, 0.95].map((x) => block(rng, WOOD, [0.09, 2.3, 0.5], [x, 1.15, 0]))
  for (const y of [0.15, 0.85, 1.55, 2.25]) {
    parts.push(block(rng, WOOD, [2, 0.07, 0.5], [0, y, 0]))
    if (y > 2) continue
    for (let x = -0.8; x < 0.85; x += 0.17) {
      if (rng() < 0.3) continue
      const h = 0.3 + rng() * 0.22
      const hex = [0x6d3b2c, 0x3f5148, PAPER, 0x54462f][Math.floor(rng() * 4)]!
      parts.push(block(rng, hex, [0.12, h, 0.34], [x, y + h / 2, 0], [0, 0, (rng() - 0.5) * 0.3]))
    }
  }
  return parts
}

const chair = (rng: Rng) => [
  block(rng, WOOD, [0.5, 0.07, 0.5], [0, 0.48, 0]),
  block(rng, WOOD, [0.5, 0.6, 0.06], [0, 0.82, -0.22]),
  ...[-0.2, 0.2].flatMap((x) => [-0.2, 0.2].map((z) => block(rng, WOOD, [0.06, 0.48, 0.06], [x, 0.24, z]))),
]

/** Loose bricks and plaster. Low enough to need no collider. */
const rubble = (rng: Rng) =>
  Array.from({ length: 16 }, () => {
    const p: Vec = [(rng() - 0.5) * 1.8, 0.07, (rng() - 0.5) * 1.4]
    return block(rng, rng() < 0.5 ? BRICK : PLASTER, [0.15 + rng() * 0.3, 0.1 + rng() * 0.15, 0.2], p, [rng() * 0.5, rng() * 3, rng() * 0.5])
  })

/** Map 03. A fictional, stylised take on the building. It makes no historical claim. */
export function buildLawangSewu(): World {
  const rng = createRng(3003)
  const group = new Group()
  const solid = new Colliders(BOUND)
  // Stage looks for this name to switch to stuffy indoor fog and light.
  group.name = 'indoor'
  // The tint dulls every surface, so the flashlight matters.
  const matte = new MeshLambertMaterial({ vertexColors: true, color: 0xa39c92 })

  const surfaces = indoorMaterials()

  const add = (geo: BufferGeometry, shadow = true) => {
    const mesh = new Mesh(geo, surfaces)
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }

  const plane = new PlaneGeometry(96, 96, 96, 96).rotateX(-Math.PI / 2)
  const flat = plane.getAttribute('position')
  for (let i = 0; i < flat.count; i++) flat.setY(i, height(flat.getX(i), flat.getZ(i)))
  const ground = plane.toNonIndexed()
  plane.dispose()
  ground.computeVertexNormals()
  const pos = ground.getAttribute('position')
  const colors = new Float32Array(pos.count * 3)
  const tint = new Color()
  for (let i = 0; i < pos.count; i += 6) {
    let x = 0
    for (let v = 0; v < 6; v++) x += pos.getX(i + v) / 6
    // Warna rata. Motif ubin berasal dari tekstur, bukan kotak 1 meter.
    tint.set(x < -26.5 ? 0x4a5443 : 0xb4a88e).multiplyScalar(0.96 + rng() * 0.08)
    for (let v = 0; v < 6; v++) tint.toArray(colors, (i + v) * 3)
  }
  ground.setAttribute('color', new BufferAttribute(colors, 3))
  add(
    zoneSurfaces(ground, (x, y, _z) => {
      if (x < -26.5) return 'soil' // halaman luar
      return y < -0.01 ? 'stone' : 'tile' // ramp dan bawah tanah dari batu
    }),
    false,
  )

  const walls: BufferGeometry[] = []
  for (const [x1, z1, x2, z2, base] of WALLS) {
    const x = (x1 + x2) / 2
    const z = (z1 + z2) / 2
    const w = Math.abs(x2 - x1) + 0.6
    const d = Math.abs(z2 - z1) + 0.6
    // Ramp and stair-mouth walls run up to the roof, the rest of the basement stays low.
    const h = base < 0 ? (Math.min(z1, z2) >= -6 ? ROOF - base : 3) : ROOF
    walls.push(part(box(w, h, d), base < 0 ? 0x4a4036 : 0xaaa28c, { p: [x, base + h / 2, z] }, 0.08, rng))
    solid.box(x, z, w / 2, d / 2, true)
  }

  // A thousand-doors feel: tall shuttered doors along both sides of every corridor wall.
  const doorAt = (x: number, z: number) => {
    for (const face of [-0.34, 0.34]) {
      walls.push(
        part(box(0.08, 3, 1.15), 0x3f2c1e, { p: [x + face, 1.5, z] }, 0.12, rng),
        part(box(0.1, 2.8, 0.05), 0x1c130d, { p: [x + face, 1.5, z] }, 0.05, rng),
        part(box(0.1, 0.5, 1.15), 0x6a5a44, { p: [x + face, 3.4, z] }, 0.08, rng),
      )
    }
  }
  for (const x of [-5, 5]) {
    for (let z = 26.5; z > -9; z -= 1.8) if (z < 7.5 || z > 16.5) doorAt(x, z)
  }
  const panes: BufferGeometry[] = []
  const put = (parts: BufferGeometry[], x: number, z: number, yaw = 0, y = height(x, z)) =>
    walls.push(...at(parts, x, y, z, yaw))

  // Corridor: arched door heads, pilasters and vaulting arches.
  for (const x of [-5, 5])
    for (let z = 26.5; z > -9; z -= 1.8)
      if (z < 7.5 || z > 16.5)
        for (const face of [-0.38, 0.38]) put([arch(rng, TRIM, 0.6, 0.08, 0)], x + face, z, Math.PI / 2, 3.65)
  for (const z of [25.6, 22, 18.4, 7.6, 4, 0.4, -3.2, -6.8]) {
    for (const x of [-4.5, 4.5]) {
      put([
        block(rng, TRIM, [0.4, 0.4, 0.4], [0, 0.2, 0]),
        block(rng, PLASTER, [0.28, 3.4, 0.28], [0, 2.1, 0]),
        block(rng, TRIM, [0.45, 0.2, 0.45], [0, 3.85, 0]),
      ], x, z)
      solid.circle(x, z, 0.2, false)
    }
    put([arch(rng, TRIM, 4.5, 0.16, 3.9, 0.45)], 0, z)
  }

  // Tall windows on the facade and around the great hall.
  const windows: Vec[] = [
    ...[-15, -11.5, -8, -4.8, 4.8, 8, 11.5, 15].map((x): Vec => [x, 28.33, 0]),
    ...[-8, -4, 4, 8].map((x): Vec => [x, -33.68, 0]),
    ...[-15, -22, -29].map((z): Vec => [11.68, z, -Math.PI / 2]),
  ]
  for (const [x, z, yaw] of windows) {
    const w = colonialWindow(rng, x, z, yaw)
    walls.push(...w.frame)
    panes.push(...w.pane)
  }

  // Outer shell: thick brick, mortar courses, then alternating doors and frosted windows.
  for (const [x1, z1, x2, z2, yaw] of SHELL) {
    const cx = (x1 + x2) / 2
    const cz = (z1 + z2) / 2
    const len = Math.hypot(x2 - x1, z2 - z1)
    const w = Math.abs(x2 - x1) + 0.6
    const d = Math.abs(z2 - z1) + 0.6
    walls.push(part(box(w, ROOF, d), BRICK, { p: [cx, ROOF / 2, cz] }, 0.12, rng))
    solid.box(cx, cz, w / 2, d / 2, true)
    for (let y = 0.5; y < ROOF; y += 0.5)
      walls.push(...at([block(rng, 0x4a2a22, [len, 0.035, 0.02], [0, y, 0.305])], cx, 0, cz, yaw))
    const count = Math.floor(len / 3.2)
    for (let i = 0; i < count; i++) {
      const t = (i + 0.5) / count
      const make = i % 2 ? shutDoor : colonialWindow
      const o = make(rng, x1 + (x2 - x1) * t + Math.sin(yaw) * 0.34, z1 + (z2 - z1) * t + Math.cos(yaw) * 0.34, yaw)
      walls.push(...o.frame)
      panes.push(...o.pane)
    }
  }
  // Brick above the side gate and above the stair mouth.
  walls.push(
    block(rng, BRICK, [0.6, ROOF - 5.7, 8], [-26.5, (ROOF + 5.7) / 2, 12]),
    block(rng, BRICK, [8, ROOF - 0.6, 0.6], [24, (ROOF + 0.6) / 2, -6]),
  )

  // Entrance arch, cornice and two corner turrets.
  put([arch(rng, TRIM, 2.6, 0.3, 3.4), block(rng, TRIM, [36.8, 0.3, 0.9], [0, 6.1, 0])], 0, 28, 0, 0)
  put([block(rng, PLASTER, [36, 1.8, 0.55], [0, 5.1, 0])], 0, 28, 0, 0)
  for (const x of [-18.6, 18.6]) {
    put([
      part(new CylinderGeometry(1.3, 1.4, 7.6, 8), PLASTER, { p: [0, 3.8, 0] }, 0.08, rng),
      part(new CylinderGeometry(0, 1.7, 2.2, 8), BRICK, { p: [0, 8.7, 0] }, 0.1, rng),
    ], x, 28)
    solid.circle(x, 28, 1.4)
  }

  // Side gate: brick piers, tall iron leaves, boundary wall.
  const gate: BufferGeometry[] = []
  for (const z of [-3.4, 3.4]) {
    for (let y = 0; y < 13; y++) gate.push(block(rng, BRICK, [0.95, 0.28, 0.95], [0, 0.15 + y * 0.3, z]))
    gate.push(block(rng, TRIM, [1.2, 0.25, 1.2], [0, 4.05, z]))
    solid.box(-26.5, 12 + z, 0.55, 0.55, true)
  }
  for (let z = -2.75; z <= 2.8; z += 0.34) {
    const h = 3.5 - Math.abs(z) * 0.25
    gate.push(
      block(rng, IRON, [0.08, h, 0.08], [0, h / 2 + 0.1, z]),
      part(new CylinderGeometry(0, 0.09, 0.25, 4), 0x8c7a4a, { p: [0, h + 0.22, z] }, 0.05, rng),
    )
  }
  for (const y of [0.35, 1.5, 2.6]) gate.push(block(rng, IRON, [0.12, 0.1, 5.8], [0, y, 0]))
  gate.push(...at([arch(rng, IRON, 3.3, 0.09, 4.1, 0.45)], 0, 0, 0, Math.PI / 2))
  put(gate, -26.5, 12)
  solid.box(-26.5, 12, 0.25, 2.9, false)
  // Stone threshold that marks the way out.
  put([skin('stone', block(rng, TRIM, [2.6, 0.05, 5.4], [0, 0.02, 0]))], -25, 12)

  // Archive room and hall corners.
  const shelves: Vec[] = [
    [-29.5, -32.3, 0], [-25, -32.3, 0], [-31.3, -25, Math.PI / 2],
    [-10.6, -33.2, 0], [10.6, -33.2, 0], [-11.3, -13, Math.PI / 2], [24, -29.3, 0],
  ]
  for (const [x, z, yaw] of shelves) {
    put(shelf(rng), x, z, yaw)
    solid.box(x, z, yaw ? 0.3 : 1, yaw ? 1 : 0.3, true)
  }
  for (const [x, z, yaw] of [[-24, -24, 0.3], [-9.5, -20, 1.4], [16.5, -10, -0.4]] as const) {
    const desk = add(props.table(rng))
    desk.position.set(x, height(x, z), z)
    desk.rotation.y = yaw
    solid.circle(x, z, 0.65, false)
    put(chair(rng), x + 0.3, z + 1.1, Math.PI + yaw)
  }
  for (const [x, z] of [[-10, -31], [10, -11.5], [32, -9], [-30, -23], [16, 24]] as const) put(rubble(rng), x, z, rng() * 6)
  for (const [x, z] of [[-27, -27], [-23, -28], [-6, -14], [2, 9], [-1, -5], [26, -18]] as const) {
    put(Array.from({ length: 7 }, () =>
      block(rng, PAPER, [0.22, 0.01, 0.3], [(rng() - 0.5) * 1.6, 0.02 + rng() * 0.02, (rng() - 0.5) * 1.6], [0, rng() * 6, 0]),
    ), x, z)
  }

  // Ramp: step edges and handrails. The walking surface stays a smooth ramp.
  for (let z = 1.5; z > -6; z -= 0.8) put([skin('stone', block(rng, TRIM, [7.4, 0.05, 0.16], [0, 0.03, 0]))], 24, z)
  for (const x of [20.45, 27.55]) {
    put([block(rng, IRON, [0.09, 0.09, 8.35], [0, 0, 0], [-Math.atan(-DEPTH / 8), 0, 0])], x, -2, 0, DEPTH / 2 + 0.95)
    for (let z = 1; z > -6; z -= 1.75) put([block(rng, IRON, [0.07, 0.95, 0.07], [0, 0.47, 0])], x, z)
  }

  // Basement beams, pipes and a puddle under the drip.
  for (let z = -27; z < -6; z += 4.5) put([block(rng, WOOD, [20, 0.22, 0.3], [0, 0, 0])], 24, z, 0, 0.45)
  for (const y of [-0.5, -0.15]) put([block(rng, 0x5a4a3a, [0.14, 0.14, 22], [0, 0, 0])], 33.55, -18, 0, y)
  put([part(new CylinderGeometry(1.1, 1.1, 0.02, 12), 0x14201f, { p: [0, 0.02, 0] }, 0.05, rng)], 31, -16)

  // Hanging lamps. Only the hall chandelier casts real light, to spare the GPU.
  const bulbs: BufferGeometry[] = []
  for (const [x, z] of [[0, 34], [0, 20], [0, 2], [0, -22], [-16, 12], [16, 12], [-16, -8], [-26, -27]] as const) {
    put([
      block(rng, IRON, [0.04, ROOF - 3.9, 0.04], [0, (ROOF + 3.9) / 2, 0]),
      part(new TorusGeometry(0.45, 0.04, 4, 10), IRON, { p: [0, 3.9, 0], r: [Math.PI / 2, 0, 0] }, 0.05, rng),
    ], x, z, 0, 0)
    for (const [dx, dz] of [[-0.45, 0], [0.45, 0], [0, -0.45], [0, 0.45]] as const)
      bulbs.push(part(new IcosahedronGeometry(0.07, 0), 0xffffff, { p: [x + dx, 4, z + dz] }, 0, rng))
  }

  add(merge(walls))
  group.add(
    new Mesh(merge(panes), new MeshBasicMaterial({ color: 0x25353a })),
    new Mesh(merge(bulbs), new MeshBasicMaterial({ color: 0x8a6a38 })),
  )
  const chandelier = new PointLight(0xc99a55, 16, 17, 1.5)
  chandelier.position.set(0, 3.7, -22)

  // Green lanterns on the gate piers, visible from the corridor gap.
  const exitGlow = new MeshBasicMaterial({ color: 0x9fe0c0 })
  for (const z of [8.6, 15.4]) {
    const lantern = new Mesh(props.lampGlass(), exitGlow)
    lantern.position.set(-26.5, 4.45, z)
    lantern.scale.setScalar(2)
    group.add(lantern)
  }
  const exitLight = new PointLight(0x9fe0c0, 22, 16, 1.5)
  exitLight.position.set(-24.8, 3.6, 12)
  group.add(chandelier, exitLight)

  // Ceilings, as [x1, x2, z1, z2, y]. West of x -26.5 stays open: that is the way out.
  // `fixed` = rng tetap, supaya detail tambahan tidak menggeser angka acak level.
  const fixed = () => 0.5
  const slabs = [
    [-26.5, 34, -21, 39, ROOF, 0x8f8672, 'plaster'],
    [-32, 34, -34, -21, ROOF, 0x8f8672, 'plaster'],
    [14, 34, -30, -6, 0.6, 0x6a645a, 'stone'], // Low basement ceiling.
  ] as const
  for (const [x1, x2, z1, z2, y, hex, surface] of slabs) {
    const plane = new PlaneGeometry(x2 - x1, z2 - z1).rotateX(Math.PI / 2)
    const p: Vec = [(x1 + x2) / 2, y, (z1 + z2) / 2]
    add(merge([basePart(plane, hex, { p }, 0, fixed, surface)]), false)
  }

  // Kasau kayu rapat di antara balok utama, plus lis papan memanjang.
  const trim: BufferGeometry[] = []
  for (let z = -33.5; z < 39; z += 0.9) {
    const x1 = z < -21 ? -32 : -26.5
    trim.push(block(fixed, WOOD, [34 - x1, 0.1, 0.12], [(x1 + 34) / 2, ROOF - 0.05, z]))
  }
  for (let x = -24; x < 34; x += 2.6)
    trim.push(block(fixed, 0x3f2c1e, [0.08, 0.05, 73], [x, ROOF - 0.12, 2.5]))

  // Lis atap bertingkat di puncak setiap dinding.
  const edges = [
    ...WALLS.filter((w) => w[4] === 0).map(([x1, z1, x2, z2]) => [x1, z1, x2, z2] as const),
    ...SHELL.map(([x1, z1, x2, z2]) => [x1, z1, x2, z2] as const),
  ]
  for (const [x1, z1, x2, z2] of edges) {
    const w = Math.abs(x2 - x1) + 0.6
    const d = Math.abs(z2 - z1) + 0.6
    for (const [drop, high, out] of [[0.52, 0.07, 0.1], [0.42, 0.13, 0.22], [0.31, 0.09, 0.4]] as const)
      trim.push(block(fixed, TRIM, [w + out, high, d + out], [(x1 + x2) / 2, ROOF - drop, (z1 + z2) / 2]))
  }
  add(merge(trim), false)

  // Roof beams: crosswise timber every 3.6 m, carried by concrete girders.
  const beams: BufferGeometry[] = []
  for (let z = -32; z < 39; z += 3.6) {
    const x1 = z < -21 ? -32 : -26.5
    beams.push(block(rng, WOOD, [34 - x1, 0.3, 0.28], [(x1 + 34) / 2, ROOF - 0.15, z]))
  }
  for (const x of [-16, -5, 5, 16]) beams.push(block(rng, 0x6b665c, [0.4, 0.22, 73], [x, ROOF - 0.11, 2.5]))
  add(merge(beams), false)

  // Pillars break line of sight, so the player can escape a chase.
  for (const [x, z] of [[-7, -18], [7, -18], [-7, -27], [7, -27], [20, -14], [28, -22]] as const) {
    const base = height(x, z)
    const pillar = add(merge(column(rng, base < 0 ? 3 : ROOF)))
    pillar.position.set(x, base, z)
    solid.box(x, z, 0.6, 0.6, true)
  }

  // One loose door that swings on its own.
  const loose = add(merge([block(rng, WOOD, [1.1, 2.9, 0.1], [0.55, 1.45, 0])]))
  loose.position.set(-4.6, 0, -2)

  const lampMat = new MeshBasicMaterial({ color: 0xd8c48a })
  const lamps: Point[] = [{ x: 3.6, z: 31 }, { x: -3.6, z: 4 }, { x: 10, z: -12 }, { x: 18, z: -26 }, { x: -22, z: 15 }]
  const lights = lamps.map((l) => {
    const post = add(props.lampPost(rng))
    post.position.set(l.x, height(l.x, l.z), l.z)
    solid.circle(l.x, l.z, 0.14, false)
    const glass = new Mesh(props.lampGlass(), lampMat)
    // The basement lamp hangs lower so it stays under the ceiling.
    const y = height(l.x, l.z) + (height(l.x, l.z) < 0 ? 2.3 : 2.8)
    if (height(l.x, l.z) < 0) post.scale.y = 0.8
    glass.position.set(l.x + 0.62, y, l.z)
    const light = new PointLight(0xe0b566, 20, 15, 1.5)
    light.position.copy(glass.position)
    group.add(glass, light)
    return light
  })

  const still = (p: Point, spec: Omit<EvidenceTarget, 'locate'>): EvidenceTarget => ({
    ...spec,
    locate(out) {
      out.set(p.x, height(p.x, p.z) + 0.8, p.z)
      return true
    },
  })
  const shared = { minSec: 3, idealSec: 6, height: 0.8, ideal: [2.5, 10] as [number, number], maxDistance: 18 }
  const anomalies: EvidenceTarget[] = [
    still({ x: -4, z: -2 }, { ...shared, id: 'door', name: 'Pintu berayun sendiri', kind: 'anomaly' }),
    still({ x: 31, z: -16 }, { ...shared, id: 'drip', name: 'Tetesan air berirama', kind: 'audio' }),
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
    pickup('l-aid-1', 'first-aid', 'Ambil First Aid Kit', 3, 3),
    pickup('l-aid-2', 'first-aid', 'Ambil First Aid Kit', 17, -27),
    pickup('l-drink-1', 'energy-drink', 'Ambil Energy Drink', -14, 12),
    pickup('l-drink-2', 'energy-drink', 'Ambil Energy Drink', 9, -31),
    pickup('l-note-1', 'keeper-notes', 'Ambil Catatan Penjaga', 31, -27, true),
    pickup('l-note-2', 'keeper-notes', 'Ambil Arsip Lama', -28, -29, true),
    pickup('l-gate-key', 'gate-key', 'Ambil Kunci', 32.3, -24),
    pickup('l-battery-1', 'battery', 'Ambil Baterai Cadangan', -2, 19),
    pickup('l-battery-2', 'battery', 'Ambil Baterai Cadangan', -16, 9),
    pickup('l-battery-3', 'battery', 'Ambil Baterai Cadangan', 24, -9),
    { id: 'exit', x: -25, z: 12, y: 1.2, label: 'Keluar lewat gerbang samping', kind: 'extraction', taken: false, object: null },
  ]

  return {
    group,
    spawn: { x: 0, z: 37, yaw: 0 },
    zones: ZONES,
    interactables,
    anomalies,
    spots: {
      signature: [{ x: 0, z: -30 }, { x: -9, z: -24 }, { x: 9, z: -24 }, { x: 0, z: -17 }, { x: 9, z: -14 }],
      kuntilanak: [],
    },
    height,
    surface: () => 'path',
    resolve: (p, r) => solid.resolve(p, r),
    isFree: (x, z, r) => solid.isFree(x, z, r),
    sees: (ax, az, bx, bz) => solid.sees(ax, az, bx, bz),
    lampLight: (x, z) => clamp(1.1 - Math.min(...lamps.map((l) => Math.hypot(l.x - x, l.z - z))) / 9),
    update(_dt, time) {
      loose.rotation.y = 0.5 + Math.sin(time * 0.9) * 0.45
      chandelier.intensity = 16 + Math.sin(time * 2.3) * 3
      exitLight.intensity = 22 + Math.sin(time * 1.6) * 4
      lights.forEach((l, i) => (l.intensity = 20 + Math.sin(time * 7 + i * 3) * 2))
    },
    reset() {
      for (const i of interactables) {
        i.taken = false
        if (i.object) i.object.visible = true
      }
    },
  }
}
