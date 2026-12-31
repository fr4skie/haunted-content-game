import {
  AdditiveBlending, AnimationMixer, Box3, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color,
  ConeGeometry, CylinderGeometry, DataTexture, Float32BufferAttribute, Group, IcosahedronGeometry,
  LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, Points, PointsMaterial, SkinnedMesh,
  SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3, type Material,
} from 'three'
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { GhostId } from '../config/ghosts'
import { createRng, type Rng } from '../core/math'
import { box, merge, part } from '../world/kit'

export interface GhostModel {
  root: Group
  /** Named moving parts used by the animation code. */
  parts: Record<string, Mesh>
  setOpacity(value: number): void
}

type V3 = [number, number, number]
type Add = (name: string, geo: BufferGeometry, y?: number, x?: number, z?: number) => Mesh
type Eyes = (parent: Mesh, y: number, z: number, dx: number, color: number, r?: number) => void
type Builder = (add: Add, rng: Rng, eyes: Eyes) => void

/** Model eksternal per hantu. Untuk menambah hantu lain, cukup tambahkan satu baris. */
export const GLB_MODELS: Partial<Record<GhostId, string>> = {
  kuntilanak: '/models/ghosts/kuntilanak.glb',
  pocong: '/models/ghosts/pocong.glb',
  'pocong-lawang': '/models/ghosts/pocong.glb',
}

/** Tinggi akhir model .glb dalam meter. */
const GLB_HEIGHT = 1.8

/** Koreksi arah hadap (radian) bila model tidak menghadap +Z. Contoh: { pocong: Math.PI } */
const GLB_YAW: Partial<Record<GhostId, number>> = {
  kuntilanak: Math.PI / 2,
}


/** Material pengganti: mesh prosedural tidak digambar, tetapi tetap bisa kena raycast. */
const HIDDEN = new MeshBasicMaterial({ visible: false })

const loader = new GLTFLoader()
const glbCache = new Map<string, Promise<GLTF>>()

/** Satu URL hanya diunduh sekali, termasuk bila dipakai beberapa hantu. */
function loadGlb(url: string): Promise<GLTF> {
  let request = glbCache.get(url)
  if (!request) {
    request = loader.loadAsync(url).catch((error: unknown) => {
      glbCache.delete(url) // Boleh dicoba lagi pada pemanggilan berikutnya.
      throw error
    })
    glbCache.set(url, request)
  }
  return request
}

/** Kloning, samakan tinggi, taruh di tengah, dan tempelkan alas model di y = 0. */
function prepareGlb(gltf: GLTF, yaw: number, castShadow: boolean) {
  const model = cloneSkinned(gltf.scene)
  const turned = new Group()
  turned.rotation.y = yaw
  turned.add(model)
  turned.updateMatrixWorld(true)

  // precise = true agar pose tulang pada SkinnedMesh ikut dihitung.
  const bounds = new Box3().setFromObject(turned, true)
  const size = bounds.getSize(new Vector3())
  const center = bounds.getCenter(new Vector3())
  const scale = size.y > 0 ? GLB_HEIGHT / size.y : 1

  const holder = new Group()
  holder.scale.setScalar(scale)
  holder.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale)
  holder.add(turned)

  const materials: { mat: Material; opacity: number; alphaTest: number }[] = []
  // Material dikloning per hantu supaya opasitas tiap hantu tidak saling memengaruhi.
  const own = (source: Material) => {
    const mat = source.clone()
    mat.transparent = true
    materials.push({ mat, opacity: source.opacity, alphaTest: source.alphaTest })
    return mat
  }

  model.traverse((node) => {
    if (!(node instanceof Mesh)) return
    node.material = Array.isArray(node.material) ? node.material.map(own) : own(node.material)
    node.castShadow = castShadow
    node.receiveShadow = true
    // Raycast memakai mesh prosedural yang jauh lebih ringan.
    node.raycast = () => {}
    // Bounds SkinnedMesh tidak selalu mengikuti animasi, jadi jangan di-cull.
    if (node instanceof SkinnedMesh) node.frustumCulled = false
  })

  const clip = gltf.animations.find((a) => /idle/i.test(a.name)) ?? gltf.animations[0]
  const mixer = clip ? new AnimationMixer(model) : null
  if (mixer && clip) mixer.clipAction(clip).play()

  return { holder, materials, mixer }
}

/** Soft round sprite for the mist, generated once. */
const mistMap = (() => {
  const n = 32
  const data = new Uint8Array(n * n * 4)
  for (let i = 0; i < n * n; i++) {
    const d = Math.hypot((i % n) - 15.5, Math.floor(i / n) - 15.5) / 15.5
    data.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - d) ** 2)], i * 4)
  }
  const tex = new DataTexture(data, n, n)
  tex.needsUpdate = true
  return tex
})()

/** Cloth with vertical folds and a torn hem. The lathe seam faces backwards. */
function drape(profile: [number, number][], folds = 9, depth = 0.13) {
  const geo = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), 40, Math.PI)
  const pos = geo.getAttribute('position')
  const low = profile[0]![1]
  const high = profile[profile.length - 1]![1]
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const a = Math.atan2(x, z)
    const t = 1 - (y - low) / (high - low)
    const k = 1 + depth * t * (Math.sin(a * folds + y * 2) + 0.4 * Math.sin(a * folds * 2 - y * 5))
    const tear = i % profile.length === 0 ? Math.abs(Math.sin(a * 7) * Math.sin(a * 3)) * 0.14 : 0
    pos.setXYZ(i, x * k, y + tear, z * k)
  }
  geo.computeVertexNormals()
  return geo
}

const tube = (points: V3[], radius: number, segments = 8) =>
  new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), segments, radius, 4)

/** Hanging strands around the sides and back of a head, face left open. */
function hair(rng: Rng, color: number, count: number, length: number, y: number) {
  const out: BufferGeometry[] = []
  for (let i = 0; i < count; i++) {
    const a = 0.6 + (i / (count - 1)) * (Math.PI * 2 - 1.2)
    const s = Math.sin(a)
    const c = Math.cos(a)
    const len = length * (0.7 + rng() * 0.5)
    out.push(part(tube([
      [s * 0.04, y + 0.17, c * 0.04],
      [s * 0.16, y + 0.06, c * 0.14],
      [s * (0.18 + rng() * 0.08), y - len * 0.5, c * 0.17],
      [s * (0.13 + rng() * 0.15), y - len, c * 0.15 + (rng() - 0.5) * 0.12],
    ], 0.008 + rng() * 0.008), color, {}, 0.25, rng))
  }
  return out
}

/** Upper arm, forearm and four long fingers, hanging from the shoulder pivot. */
function arm(rng: Rng, sleeve: number, skin: number, len: number, thick: number) {
  return merge([
    part(drape([[thick * 1.5, -len], [thick, -len * 0.55], [thick * 0.8, 0.02]], 5, 0.18), sleeve, {}, 0.12, rng),
    part(tube([[0, -len * 0.7, 0], [0, -len - 0.08, 0.02]], thick * 0.35), skin, {}, 0.08, rng),
    ...[-1.5, -0.5, 0.5, 1.5].map((f) =>
      part(tube([
        [f * 0.014, -len - 0.07, 0.02],
        [f * 0.028, -len - 0.18, 0.035],
        [f * 0.032, -len - 0.26, 0.09],
      ], 0.008), skin, {}, 0.06, rng),
    ),
  ])
}

const face = (rng: Rng, color: number, y: number, z = 0.01) => [
  part(new IcosahedronGeometry(0.14, 2), color, { p: [0, y, z], s: [0.85, 1.15, 0.9] }, 0.05, rng),
  ...[-0.047, 0.047].map((x) =>
    part(new SphereGeometry(0.032, 8, 6), 0x050303, { p: [x, y + 0.025, z + 0.11], s: [1, 0.8, 0.5] }, 0, rng),
  ),
  part(new SphereGeometry(0.035, 8, 6), 0x120505, { p: [0, y - 0.075, z + 0.1], s: [1, 1.3, 0.4] }, 0, rng),
]

const shroud = (soil: number): Builder => (add, rng, eyes) => {
  const CLOTH = 0xb9b29a
  const body = add('body', merge([
    part(drape([[0.03, 0.02], [0.17, 0.08], [0.15, 0.22], [0.23, 0.55], [0.28, 1], [0.3, 1.3],
      [0.2, 1.47], [0.19, 1.62], [0.16, 1.76], [0.06, 1.85]], 7, 0.07), CLOTH, {}, 0.22, rng),
    part(drape([[0.13, 1.84], [0.04, 1.9], [0.02, 1.95], [0.09, 2.04]], 6, 0.3), CLOTH, {}, 0.18, rng),
    ...([[1.85, 0.065], [1.47, 0.215], [0.95, 0.29], [0.2, 0.17]] as const).map(([y, r]) =>
      part(new TorusGeometry(r, 0.022, 6, 20), 0x756b52, { p: [0, y, 0], r: [Math.PI / 2, 0, 0] }, 0.15, rng),
    ),
    ...face(rng, 0x8f937e, 1.63, 0.08),
    part(new SphereGeometry(0.11, 8, 6), soil, { p: [0.04, 0.5, 0.18], s: [1, 1.6, 0.35] }, 0.3, rng),
    part(new SphereGeometry(0.08, 8, 6), soil, { p: [-0.1, 1.15, 0.24], s: [0.8, 1.4, 0.3] }, 0.3, rng),
  ]))
  eyes(body, 1.655, 0.21, 0.047, 0xc4d67a)
}

const shade: Builder = (add, rng, eyes) => {
  const body = add('body', merge([
    part(drape([[0.3, 0.05], [0.14, 0.6], [0.17, 1.2], [0.26, 1.72], [0.07, 1.98]], 7, 0.3), 0x030506, {}, 0, rng),
    part(new IcosahedronGeometry(0.13, 2), 0x030506, { p: [0, 2.13, 0], s: [0.82, 1.3, 0.85] }, 0, rng),
    ...[-1, 1].map((s) =>
      part(tube([[s * 0.2, 1.75, 0], [s * 0.36, 1.25, 0.02], [s * 0.3, 0.75, 0.05], [s * 0.34, 0.4, 0.12]], 0.035, 12), 0x030506, {}, 0, rng),
    ),
  ]))
  eyes(body, 2.15, 0.112, 0.04, 0xd8e4e0, 0.011)
}

const wisp = (color: number): Builder => (add, rng, eyes) => {
  const body = add('body', merge([
    ...[0, 1, 2, 3, 4].map((i) =>
      part(tube([0, 1, 2, 3, 4, 5, 6].map((j): V3 => {
        const a = j * 0.9 + i * 1.26
        const r = 0.34 - j * 0.035
        return [Math.sin(a) * r, 0.25 + j * 0.22 + i * 0.04, Math.cos(a) * r]
      }), 0.014, 24), color, {}, 0.15, rng),
    ),
    part(drape([[0.22, 0.7], [0.13, 1.2], [0.11, 1.45], [0.02, 1.68]], 6, 0.4), color, {}, 0.2, rng),
  ]))
  eyes(body, 1.45, 0.13, 0.045, 0x8fe8d8, 0.012)
}

const BUILDERS: Record<GhostId, Builder> = {
  pastor(add, rng, eyes) {
    const ROBE = 0x2b2e30
    const body = add('body', merge([
      part(drape([[0.52, 0.02], [0.4, 0.35], [0.29, 0.85], [0.26, 1.05], [0.31, 1.35], [0.24, 1.5], [0.11, 1.57]], 11), ROBE, {}, 0.18, rng),
      part(drape([[0.45, 1.12], [0.36, 1.38], [0.15, 1.56]], 8, 0.09), 0x1d2022, {}, 0.12, rng),
      part(new CylinderGeometry(0.285, 0.295, 0.11, 20), 0x17191a, { p: [0, 1.02, 0] }, 0.05, rng),
      part(new CylinderGeometry(0.115, 0.125, 0.09, 16, 1, true), 0xc9c4b0, { p: [0, 1.6, 0] }, 0.1, rng),
      // Torn neck stump.
      part(new SphereGeometry(0.1, 12, 6), 0x2a0606, { p: [0, 1.6, 0], s: [1, 0.35, 1] }, 0.3, rng),
      part(tube([[0.02, 1.6, 0], [0.04, 1.7, 0.01], [0, 1.74, 0.03]], 0.018), 0x8d8a78, {}, 0.1, rng),
      ...Array.from({ length: 19 }, (_, i) => {
        const a = Math.PI * (0.08 + (i / 18) * 0.84)
        return part(new SphereGeometry(0.02, 8, 6), 0x9c7046, { p: [Math.cos(a) * 0.17, 1.42 - Math.sin(a) * 0.38, 0.3] }, 0.1, rng)
      }),
      part(box(0.045, 0.26, 0.03), 0xb0935a, { p: [0, 0.94, 0.34] }, 0.05, rng),
      part(box(0.15, 0.045, 0.03), 0xb0935a, { p: [0, 0.99, 0.34] }, 0.05, rng),
    ]))
    eyes(body, 1.64, 0.07, 0.035, 0x9c1c10, 0.012)
    for (const s of [-1, 1]) add(s < 0 ? 'armL' : 'armR', arm(rng, ROBE, 0xa9aa98, 0.72, 0.085), 1.43, s * 0.34)
  },

  kuntilanak(add, rng, eyes) {
    const CLOTH = 0xd5d4c6
    add('body', merge([
      part(drape([[0.5, 0], [0.37, 0.4], [0.24, 0.95], [0.19, 1.12], [0.24, 1.36], [0.08, 1.5]], 10, 0.18), CLOTH, {}, 0.16, rng),
      part(new CylinderGeometry(0.05, 0.06, 0.14, 10), 0xbfc2b2, { p: [0, 1.53, 0] }, 0.05, rng),
    ]))
    const head = add('head', merge([
      ...face(rng, 0xd9dccb, 0.1),
      part(new SphereGeometry(0.165, 16, 8, 0, Math.PI * 2, 0, 1.3), 0x12100f, { p: [0, 0.13, -0.025] }, 0.3, rng),
      ...hair(rng, 0x12100f, 44, 1.05, 0.11),
    ]), 1.58)
    eyes(head, 0.125, 0.142, 0.047, 0xff3b26, 0.01)
    for (const s of [-1, 1]) add(s < 0 ? 'armL' : 'armR', arm(rng, CLOTH, 0xc4c8b6, 0.6, 0.065), 1.36, s * 0.24)
  },

  pocong: shroud(0x6d5f49),
  'pocong-lawang': shroud(0x4a2a20),
  shadow: shade,
  corridor: shade,

  /** Genderuwo: hunched, broad and hairy. */
  stalker(add, rng, eyes) {
    const FUR = 0x0b0807
    const body = add('body', merge([
      part(new IcosahedronGeometry(0.4, 2), FUR, { p: [0, 1.4, 0], s: [1.15, 1.05, 0.8] }, 0.3, rng),
      part(drape([[0.3, 0.7], [0.27, 1], [0.36, 1.3]], 12, 0.2), FUR, {}, 0.3, rng),
      part(new IcosahedronGeometry(0.19, 2), FUR, { p: [0, 1.8, 0.18], s: [1, 0.95, 1] }, 0.2, rng),
      ...[-1, 1].flatMap((s) => [
        part(tube([[s * 0.18, 0.9, 0], [s * 0.26, 0.5, 0.1], [s * 0.22, 0.04, 0]], 0.12), FUR, {}, 0.2, rng),
        part(tube([[s * 0.4, 1.6, 0], [s * 0.66, 1.15, 0.08], [s * 0.56, 0.62, 0.22]], 0.1, 12), FUR, {}, 0.2, rng),
        ...[-1, 0, 1].map((f) =>
          part(new ConeGeometry(0.022, 0.2, 5), 0x1c1512, { p: [s * 0.56 + f * 0.05, 0.52, 0.25], r: [Math.PI, 0, 0] }, 0, rng),
        ),
        part(new ConeGeometry(0.018, 0.08, 5), 0x8a8068, { p: [s * 0.05, 1.71, 0.37] }, 0, rng),
      ]),
      ...Array.from({ length: 70 }, () => {
        const a = rng() * Math.PI * 2
        return part(new ConeGeometry(0.03, 0.16 + rng() * 0.16, 4), FUR, {
          p: [Math.sin(a) * 0.45, 1.05 + rng() * 0.65, Math.cos(a) * 0.31],
          r: [Math.PI + Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.3],
        }, 0.3, rng)
      }),
    ]))
    eyes(body, 1.83, 0.37, 0.065, 0xff2a12, 0.018)
  },

  /** Penjaga fiktif Map 02: jubah serat daun kering berlapis dan topeng kayu purba. */
  leluhur(add, rng, eyes) {
    const LEAVES = [0x6a5530, 0x55441f, 0x7a6236, 0x463719] as const
    const WOOD = 0x5a3d22
    const HOLE = 0x070403
    /** Satu lingkar helai daun yang menggantung dan sedikit mengembang. */
    const tier = (y: number, radius: number, count: number, length: number) =>
      Array.from({ length: count }, (_, i) => {
        const a = ((i + rng() * 0.6) / count) * Math.PI * 2
        const len = length * (0.75 + rng() * 0.5)
        const leaf = new ConeGeometry(0.05, len, 3, 1, true).scale(1, 1, 0.25).rotateY(a)
        return part(leaf, LEAVES[i % LEAVES.length]!, {
          p: [Math.sin(a) * radius, y - len / 2, Math.cos(a) * radius],
          r: [Math.PI - Math.cos(a) * 0.22, 0, -Math.sin(a) * 0.22],
        }, 0.25, rng)
      })

    add('body', merge([
      part(drape([[0.34, 0.04], [0.26, 0.9], [0.3, 1.55], [0.12, 1.9]], 11, 0.2), 0x2c2313, {}, 0.2, rng),
      ...tier(1.95, 0.16, 26, 0.42),
      ...tier(1.7, 0.3, 36, 0.52),
      ...tier(1.35, 0.3, 36, 0.55),
      ...tier(1.0, 0.33, 38, 0.56),
      ...tier(0.65, 0.36, 40, 0.58),
    ]))
    const head = add('head', merge([
      // Bidang pahatan sengaja kasar agar terlihat seperti kayu tua.
      part(new IcosahedronGeometry(0.2, 1), WOOD, { s: [0.82, 1.4, 0.55] }, 0.18, rng),
      part(box(0.28, 0.05, 0.07), 0x3d2815, { p: [0, 0.08, 0.1] }, 0.1, rng),
      part(box(0.045, 0.17, 0.07), 0x4a321b, { p: [0, -0.02, 0.12] }, 0.1, rng),
      ...[-0.065, 0.065].map((x) =>
        part(new SphereGeometry(0.038, 8, 6), HOLE, { p: [x, 0.035, 0.095], s: [1.2, 0.7, 0.5] }, 0, rng),
      ),
      part(box(0.13, 0.025, 0.03), HOLE, { p: [0, -0.15, 0.095] }, 0, rng),
      ...[-0.1, -0.03, 0.05, 0.11].map((x) =>
        part(tube([[x, 0.24, 0.05], [x * 0.9, 0.05, 0.11], [x * 1.1, -0.2, 0.06]], 0.004), 0x2a1a0c, {}, 0.05, rng),
      ),
      ...tier(0.34, 0.14, 22, 0.3),
    ]), 2.12, 0, 0.06)
    eyes(head, 0.035, 0.115, 0.065, 0x8a6a2a, 0.008)
    for (const s of [-1, 1]) add(s < 0 ? 'armL' : 'armR', arm(rng, 0x463719, WOOD, 0.82, 0.075), 1.72, s * 0.36)
  },

  lost(add, rng, eyes) {
    const body = add('body', merge([
      part(drape([[0.36, 0.1], [0.24, 0.7], [0.2, 1.05], [0.23, 1.35], [0.08, 1.5]], 8, 0.22), 0xdfe3d8, {}, 0.1, rng),
      ...face(rng, 0xcfd8cc, 1.63, 0),
      ...hair(rng, 0x6f776f, 18, 0.45, 1.64),
    ]))
    eyes(body, 1.655, 0.13, 0.047, 0x9fd8ff)
  },

  noni(add, rng, eyes) {
    const GOWN = 0xe4e3da
    const SKIN = 0xd5d8cc
    const body = add('body', merge([
      part(drape([[0.66, 0.02], [0.48, 0.35], [0.24, 0.9], [0.16, 1.05], [0.24, 1.36], [0.09, 1.52]], 13), GOWN, {}, 0.12, rng),
      part(drape([[0.56, 0.3], [0.36, 0.7], [0.18, 1.04]], 9, 0.12), 0xc9c8bd, {}, 0.12, rng),
      part(new TorusGeometry(0.175, 0.03, 6, 24), 0x55202a, { p: [0, 1.06, 0], r: [Math.PI / 2, 0, 0] }, 0.08, rng),
      ...face(rng, SKIN, 1.68),
      part(new SphereGeometry(0.16, 16, 8, 0, Math.PI * 2, 0, 1.3), 0x5a4326, { p: [0, 1.72, -0.02] }, 0.2, rng),
      part(new IcosahedronGeometry(0.09, 2), 0x5a4326, { p: [0, 1.76, -0.17] }, 0.25, rng),
      ...hair(rng, 0x5a4326, 16, 0.55, 1.68),
    ]))
    eyes(body, 1.705, 0.14, 0.047, 0xff6a3a, 0.01)
    for (const s of [-1, 1]) add(s < 0 ? 'armL' : 'armR', arm(rng, GOWN, SKIN, 0.62, 0.06), 1.4, s * 0.26)
  },

  whisper: wisp(0x9fbfb8),
  echo: wisp(0xaab4d0),
}

/** Faces +Z, feet at y = 0. */
export function buildGhost(id: GhostId): GhostModel {
  const rng = createRng(id.length * 977 + id.charCodeAt(0))
  const dark = id === 'shadow' || id === 'stalker' || id === 'corridor'
  const faint = id === 'whisper' || id === 'echo'
  const peak = { shadow: 0.9, stalker: 0.9, corridor: 0.9, lost: 0.6, whisper: 0.14, echo: 0.1, noni: 0.92 } as Partial<Record<GhostId, number>>
  const time = { value: 0 }
  const material = new MeshStandardMaterial({
    vertexColors: true,
    roughness: dark ? 1 : 0.88,
    metalness: 0,
    transparent: true,
    opacity: 0,
    depthWrite: !faint,
    emissive: dark ? 0x000000 : id === 'pastor' ? 0x070c0b : 0x151c1a,
  })
  const rim = new Color(dark ? 0x10201d : 0x49645e)
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time
    shader.uniforms.uRim = { value: rim }
    shader.vertexShader = 'uniform float uTime;\nattribute float sway;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      transformed.x += sin(uTime * 1.7 + position.y * 6.0 + position.z * 9.0) * sway * 0.04;
      transformed.z += cos(uTime * 1.3 + position.y * 5.0 + position.x * 8.0) * sway * 0.04;`,
    )
    shader.fragmentShader = 'uniform vec3 uRim;\n' + shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      totalEmissiveRadiance += uRim * pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 3.0);`,
    )
  }

  const root = new Group()
  const parts: Record<string, Mesh> = {}
  const add: Add = (name, geo, y = 0, x = 0, z = 0) => {
    const pos = geo.getAttribute('position')
    const sway = new Float32Array(pos.count)
    const anchor = name === 'body' ? 1 : 0
    for (let i = 0; i < pos.count; i++) {
      sway[i] = faint ? 0.8 : Math.min(1, Math.max(0, anchor - pos.getY(i)))
    }
    geo.setAttribute('sway', new BufferAttribute(sway, 1))
    const mesh = new Mesh(geo, material)
    mesh.position.set(x, y, z)
    mesh.castShadow = !dark && !faint
    root.add(mesh)
    parts[name] = mesh
    return mesh
  }

  const glows: { mat: MeshBasicMaterial; base: Color }[] = []
  const eyeMeshes: Mesh[] = []
  const eyes: Eyes = (parent, y, z, dx, color, r = 0.013) => {
    const mat = new MeshBasicMaterial({ color, transparent: true, opacity: 0, toneMapped: false })
    glows.push({ mat, base: new Color(color) })
    for (const s of [-1, 1]) {
      const eye = new Mesh(new SphereGeometry(r, 8, 6), mat)
      eye.position.set(s * dx, y, z)
      parent.add(eye)
      eyeMeshes.push(eye)
    }
  }
  BUILDERS[id](add, rng, eyes)

  const cloud: number[] = []
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2
    const r = 0.2 + rng() * 0.45
    cloud.push(Math.sin(a) * r, rng() * (i < 16 ? 0.6 : 1.8), Math.cos(a) * r)
  }
  const mistMat = new PointsMaterial({
    map: mistMap,
    color: dark ? 0x1d2a28 : 0x7f9a94,
    size: 0.75,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    ...(dark ? {} : { blending: AdditiveBlending }),
  })
  const mistGeo = new BufferGeometry()
  mistGeo.setAttribute('position', new Float32BufferAttribute(cloud, 3))
  const mist = new Points(mistGeo, mistMat)
  // Mist is decoration only, so it never blocks a raycast.
  mist.raycast = () => {}
  root.add(mist)

  let glb: ReturnType<typeof prepareGlb> | null = null
  let opacity = 0

  const applyGlbOpacity = () => {
    if (!glb) return
    const alpha = opacity * (peak[id] ?? 1)
    for (const m of glb.materials) {
      m.mat.opacity = m.opacity * alpha
      // Ambang alpha ikut turun agar model cutout tidak hilang mendadak saat memudar.
      if (m.alphaTest > 0) m.mat.alphaTest = Math.max(0.001, m.alphaTest * alpha)
    }
  }

  // Self-contained idle motion, so roster.ts needs no changes.
  // Dipasang di mist karena mesh prosedural bisa disembunyikan setelah .glb dimuat.
  let last = performance.now() / 1000
  mist.onBeforeRender = () => {
    const t = performance.now() / 1000
    glb?.mixer?.update(Math.min(0.1, t - last))
    last = t
    time.value = t
    mist.rotation.y = t * 0.15
    mist.position.y = Math.sin(t * 0.8) * 0.05
    const blink = Math.sin(t * 0.73) > 0.985 ? 0.1 : 1
    for (const g of glows) g.mat.color.copy(g.base).multiplyScalar(blink * (0.8 + Math.sin(t * 2.3) * 0.2))
  }

  // Model prosedural tampil dulu, lalu diganti setelah .glb siap. Bila gagal, tetap prosedural.
  const url = GLB_MODELS[id]
  if (url) {
    loadGlb(url)
      .then((gltf) => {
        glb = prepareGlb(gltf, GLB_YAW[id] ?? 0, !dark && !faint)
        applyGlbOpacity()
        // Objek parts.body dan parts.head tetap sama, hanya tampilannya yang disembunyikan.
        for (const mesh of Object.values(parts)) mesh.material = HIDDEN
        for (const eye of eyeMeshes) eye.visible = false
        // Menempel pada body agar ikut gerakan yang diatur roster.ts.
        parts.body!.add(glb.holder)
      })
      .catch((error: unknown) => {
        console.warn(`Gagal memuat ${url}, memakai model prosedural.`, error)
      })
  }

  root.visible = false
  return {
    root,
    parts,
    setOpacity(value) {
      opacity = value
      material.opacity = value * (peak[id] ?? 1)
      mistMat.opacity = value * (faint ? 0.05 : dark ? 0.22 : 0.07)
      for (const g of glows) g.mat.opacity = value * (faint ? 0.3 : 0.85)
      applyGlbOpacity()
      root.visible = value > 0.01
    },
  }
}
