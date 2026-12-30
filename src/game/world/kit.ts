import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Euler,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  RepeatWrapping,
  SRGBColorSpace,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Rng } from '../core/math'

export interface Place {
  p?: [number, number, number]
  r?: [number, number, number]
  s?: [number, number, number] | number
}

/** Urutan ini adalah materialIndex pada geometry.groups. */
export const SURFACES = [
  'plain', 'soil', 'stone', 'plaster', 'brick', 'tile', 'wood', 'iron', 'bark',
  'grass', 'bamboo', 'leaf', // selalu tambahkan di akhir
] as const
export type Surface = (typeof SURFACES)[number]

/* ---------------- Tekstur prosedural ---------------- */

const SIZE = 256

/** Hash deterministik, sehingga tidak mengganggu urutan rng level. */
const hash = (x: number, y: number) => {
  const h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  const m = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((m ^ (m >>> 16)) >>> 0) / 4294967295
}

/** Value noise yang bisa diulang (seamless). u dan v dalam rentang 0..1. */
function noise(u: number, v: number, px: number, py = px) {
  const x = u * px
  const y = v * py
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = (x - ix) ** 2 * (3 - 2 * (x - ix))
  const fy = (y - iy) ** 2 * (3 - 2 * (y - iy))
  const at = (a: number, b: number) => hash(a % px, b % py)
  const top = at(ix, iy) * (1 - fx) + at(ix + 1, iy) * fx
  const bottom = at(ix, iy + 1) * (1 - fx) + at(ix + 1, iy + 1) * fx
  return top * (1 - fy) + bottom * fy
}

const fbm = (u: number, v: number, p: number) =>
  noise(u, v, p) * 0.55 + noise(u, v, p * 2) * 0.3 + noise(u, v, p * 4) * 0.15

/** Retakan tipis mengikuti garis tengah noise. */
const crack = (u: number, v: number, p: number) =>
  Math.max(0, 1 - Math.abs(fbm(u, v, p) - 0.5) * 45)

const step = (lo: number, hi: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)))
  return t * t * (3 - 2 * t)
}

type Texel = [r: number, g: number, b: number, height: number, rough: number]

interface Recipe {
  /** Ukuran satu ulangan tekstur dalam meter. */
  tile: number
  bump: number
  metal: number
  paint: (u: number, v: number) => Texel
}

const gray = (c: number, height: number, rough: number): Texel => [c, c, c, height, rough]

// Warna dibuat terang karena dikalikan dengan vertex color.
const RECIPES: Record<Exclude<Surface, 'plain'>, Recipe> = {
  soil: {
    tile: 2, bump: 3, metal: 0,
    paint: (u, v) => {
      const n = fbm(u, v, 8)
      const grit = noise(u, v, 96)
      const grass = step(0.52, 0.68, fbm(u, v, 5))
      const c = 165 + n * 80 + grit * 30
      return [c - grass * 55, c, c - grass * 70 - 8, n * 0.6 + grit * 0.4, 0.95]
    },
  },
  stone: {
    tile: 2, bump: 3, metal: 0,
    paint: (u, v) => {
      const n = fbm(u, v, 6)
      const k = crack(u, v, 4)
      const c = 185 + n * 70 + noise(u, v, 128) * 20 - k * 90
      return gray(c, n - k * 0.6, 0.78 + n * 0.2)
    },
  },
  plaster: {
    tile: 2, bump: 2, metal: 0,
    paint: (u, v) => {
      const n = fbm(u, v, 7)
      const k = crack(u, v, 3)
      const moss = step(0.55, 0.7, fbm(u, v, 4)) * noise(u, v, 48)
      const c = 215 + n * 35 - k * 100
      return [c - moss * 130, c - moss * 55, c - moss * 150, n * 0.3 - k * 0.5 + moss * 0.3 + 0.4,
        0.82 + moss * 0.18]
    },
  },
  brick: {
    tile: 1, bump: 4, metal: 0,
    paint: (u, v) => {
      const row = Math.floor(v * 8)
      const x = u * 4 + (row % 2) * 0.5
      const mortar = x % 1 < 0.06 || (v * 8) % 1 < 0.12
      const n = fbm(u, v, 16)
      if (mortar) return gray(150 + n * 40, 0.1 + n * 0.15, 0.97)
      const c = 180 + hash(Math.floor(x) % 4, row) * 55 + n * 30
      return [c, c - 8, c - 14, 0.75 + n * 0.25, 0.85]
    },
  },
  tile: {
    // Tegel kolonial 20 x 20 cm: wajik terakota dan krem, nat tipis
    tile: 0.8, bump: 1.5, metal: 0,
    paint: (u, v) => {
      const x = (u * 4) % 1
      const y = (v * 4) % 1
      const n = fbm(u, v, 12)
      if (x < 0.03 || y < 0.03) return gray(80 + n * 40, 0.1, 0.95)
      const odd = (Math.floor(u * 4) + Math.floor(v * 4)) % 2 === 1
      const d = Math.abs(x - 0.5) + Math.abs(y - 0.5)
      const corner = Math.min(x, 1 - x) + Math.min(y, 1 - y) < 0.24
      const rgb = d < 0.14 ? [75, 80, 74]
        : d < 0.34 ? (odd ? [176, 92, 66] : [118, 128, 108])
        : corner ? [96, 70, 56] : [232, 218, 184]
      const wear = n * 34 - crack(u, v, 3) * 60
      return [rgb[0]! + wear, rgb[1]! + wear, rgb[2]! + wear, 0.8, 0.32 + n * 0.45]
    },
  },
  wood: {
    tile: 1, bump: 2.5, metal: 0,
    paint: (u, v) => {
      const grain = noise(u, v, 48, 3) * 0.7 + noise(u, v, 96, 8) * 0.3
      const gap = (u * 4) % 1 < 0.035 ? 1 : 0
      const rot = step(0.58, 0.75, fbm(u, v, 5))
      const c = 165 + grain * 90 - gap * 90 - rot * 55
      return [c, c - 6, c - 14, grain * 0.8 - gap * 0.6, 0.72 + rot * 0.25]
    },
  },
  iron: {
    tile: 0.8, bump: 1.5, metal: 0.4,
    paint: (u, v) => {
      const rust = step(0.45, 0.65, fbm(u, v, 6))
      const pit = noise(u, v, 64)
      const c = 200 + pit * 40
      return [c + rust * 15, c - rust * 80, c - rust * 140, 0.5 + rust * pit * 0.5,
        0.4 + rust * 0.55]
    },
  },
  bark: {
    tile: 0.9, bump: 7, metal: 0,
    paint: (u, v) => {
      const warp = (noise(u, v, 6) - 0.5) * 0.08
      const ridge = 1 - Math.abs(noise((u + warp + 1) % 1, v, 14, 3) - 0.5) * 2
      const n = fbm(u, v, 24)
      const groove = step(0.82, 0.98, ridge)
      const h = (1 - groove) * 0.7 + n * 0.3
      return gray(110 + h * 145 - groove * 35, h, 0.93)
    },
  },
  grass: {
    tile: 2, bump: 3, metal: 0,
    paint: (u, v) => {
      const blade = Math.max(noise(u, v, 96, 24), noise(u, v, 24, 96))
      const n = fbm(u, v, 8)
      const c = 105 + blade * 130 + n * 45
      return [c * 0.93, c, c * 0.8, blade * 0.7 + n * 0.3, 0.96]
    },
  },
  bamboo: {
    // Satu ruas tiap 45 cm
    tile: 0.45, bump: 3, metal: 0,
    paint: (u, v) => {
      const streak = noise(u, v, 40, 2)
      const node = 1 - step(0.02, 0.07, Math.abs(v - 0.5))
      const scar = 1 - step(0.005, 0.02, Math.abs(v - 0.59))
      const c = 190 + streak * 50 + node * 30 - scar * 120
      return [c, c, c - 30, 0.4 + node * 0.6 - scar * 0.3, 0.55 + node * 0.3]
    },
  },
  leaf: {
    tile: 1, bump: 1, metal: 0,
    paint: (u, v) => {
      const mid = 1 - step(0.01, 0.04, Math.abs(u - 0.5))
      const vein = 1 - step(0.05, 0.14, Math.abs(((v - Math.abs(u - 0.5) * 0.7 + 1) * 7) % 1 - 0.5))
      const c = 185 + fbm(u, v, 8) * 55 + mid * 45 + vein * 18
      return [c - 8, c, c - 22, 0.4 + mid * 0.5, 0.8]
    },
  },
}

function bake({ tile, paint }: Recipe) {
  const canvases = [0, 1, 2].map(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = SIZE
    return canvas
  })
  const contexts = canvases.map((c) => c.getContext('2d')!)
  const images = contexts.map((c) => c.createImageData(SIZE, SIZE))
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [r, g, b, h, rough] = paint(x / SIZE, y / SIZE)
      const i = (y * SIZE + x) * 4
      images[0].data.set([r, g, b, 255], i)
      images[1].data.set([h * 255, h * 255, h * 255, 255], i)
      images[2].data.set([rough * 255, rough * 255, rough * 255, 255], i)
    }
  }
  const [map, bumpMap, roughnessMap] = canvases.map((canvas, i) => {
    contexts[i].putImageData(images[i], 0, 0)
    const texture = new CanvasTexture(canvas)
    texture.wrapS = texture.wrapT = RepeatWrapping
    texture.repeat.setScalar(1 / tile)
    texture.anisotropy = 8
    return texture
  })
  map.colorSpace = SRGBColorSpace
  return { map, bumpMap, roughnessMap }
}

/* ---------------- Cache material ---------------- */

let cache: MeshStandardMaterial[] | null = null

function createMaterial(surface: Surface) {
  if (surface === 'plain') {
    return new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 })
  }
  const recipe = RECIPES[surface]
  const material = new MeshStandardMaterial({
    ...bake(recipe),
    vertexColors: true,
    bumpScale: recipe.bump,
    roughness: 1, // nilai akhir diambil dari roughnessMap
    metalness: recipe.metal,
  })
  material.color.setScalar(1.25) // kompensasi penggelapan dari color map
  material.name = surface
  return material
}

/**
 * Array material bersama untuk semua prop: new Mesh(geo, surfaceMaterials()).
 * Dibuat sekali saja. Panggil saat loading agar tidak tersendat di game.
 */
export function surfaceMaterials(): MeshStandardMaterial[] {
  cache ??= SURFACES.map(createMaterial)
  return cache
}

/** Hanya saat game ditutup total, bukan saat ganti level. */
export function disposeSurfaces() {
  cache?.forEach((m) => {
    m.map?.dispose()
    m.bumpMap?.dispose()
    m.roughnessMap?.dispose()
    m.dispose()
  })
  cache = null
}

/* ---------------- Geometri ---------------- */

const matrix = new Matrix4()
const color = new Color()
const UP = new Vector3(0, 1, 0)

/** UV proyeksi kotak dalam satuan meter. Serat mengikuti sisi terpanjang. */
function boxUv(geo: BufferGeometry) {
  const pos = geo.getAttribute('position')
  geo.computeBoundingBox()
  const size = geo.boundingBox!.getSize(new Vector3()).toArray()
  const long = size.indexOf(Math.max(...size))
  const uv = new Float32Array(pos.count * 2)
  const a = new Vector3()
  const b = new Vector3()
  const c = new Vector3()
  const normal = new Vector3()
  for (let i = 0; i < pos.count; i += 3) {
    a.fromBufferAttribute(pos, i)
    b.fromBufferAttribute(pos, i + 1)
    c.fromBufferAttribute(pos, i + 2)
    normal.subVectors(b, a).cross(c.clone().sub(a))
    const n = normal.toArray().map(Math.abs)
    const dominant = n.indexOf(Math.max(...n))
    let [s, t] = [0, 1, 2].filter((k) => k !== dominant)
    if (s === long || (t !== long && s === 1)) [s, t] = [t, s]
    for (let v = 0; v < 3; v++) {
      uv[(i + v) * 2] = pos.getComponent(i + v, s)
      uv[(i + v) * 2 + 1] = pos.getComponent(i + v, t)
    }
  }
  geo.setAttribute('uv', new BufferAttribute(uv, 2))
}

/** Mengganti jenis permukaan sebuah part (sebelum di-merge). */
export function skin(surface: Surface, geo: BufferGeometry): BufferGeometry {
  for (const group of geo.groups) group.materialIndex = SURFACES.indexOf(surface)
  return geo
}

/**
 * Makes a flat-shaded, vertex-coloured part. All parts share one attribute
 * layout (position, uv, normal, color), so they can be merged.
 */
export function part(
  source: BufferGeometry,
  hex: number,
  place: Place = {},
  vary = 0.08,
  rng: Rng = Math.random,
  surface: Surface = 'plain',
): BufferGeometry {
  const geo = source.index ? source.toNonIndexed() : source.clone()
  source.dispose()
  for (const name of Object.keys(geo.attributes)) {
    if (name !== 'position') geo.deleteAttribute(name)
  }
  const { p = [0, 0, 0], r = [0, 0, 0], s = 1 } = place
  const scale = typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s)
  // Skala dulu, lalu UV, baru rotasi: tekstur ikut arah objek.
  geo.scale(scale.x, scale.y, scale.z)
  boxUv(geo)
  geo.applyMatrix4(
    matrix.compose(
      new Vector3(...p),
      new Quaternion().setFromEuler(new Euler(...r)),
      new Vector3(1, 1, 1),
    ),
  )
  geo.computeVertexNormals()
  const count = geo.getAttribute('position').count
  const colors = new Float32Array(count * 3)
  for (let i = 0; i < count; i += 3) {
    color.set(hex).multiplyScalar(1 + (rng() - 0.5) * 2 * vary)
    for (let v = 0; v < 3; v++) color.toArray(colors, (i + v) * 3)
  }
  geo.setAttribute('color', new BufferAttribute(colors, 3))
  geo.clearGroups()
  geo.addGroup(0, count, SURFACES.indexOf(surface))
  return geo
}

/** Menggabungkan part, satu group (draw call) per jenis permukaan. */
export function merge(parts: BufferGeometry[]): BufferGeometry {
  const buckets: BufferGeometry[][] = SURFACES.map(() => [])
  for (const source of parts) {
    for (const { start, count, materialIndex = 0 } of source.groups) {
      const piece = new BufferGeometry()
      for (const [name, attr] of Object.entries(source.attributes)) {
        const n = attr.itemSize
        const data = (attr.array as Float32Array).slice(start * n, (start + count) * n)
        piece.setAttribute(name, new BufferAttribute(data, n))
      }
      buckets[materialIndex].push(piece)
    }
    source.dispose()
  }
  const pieces = buckets.flat()
  const merged = mergeGeometries(pieces)
  let start = 0
  buckets.forEach((bucket, index) => {
    const count = bucket.reduce((sum, g) => sum + g.getAttribute('position').count, 0)
    if (count) merged.addGroup(start, count, index)
    start += count
  })
  pieces.forEach((g) => g.dispose())
  return merged
}

export const box = (w: number, h: number, d: number) => new BoxGeometry(w, h, d)

/** A tapered cylinder running between two points. Smooth normals, UV in metres. */
export function limb(
  a: Vector3,
  b: Vector3,
  r1: number,
  r2: number,
  hex: number,
  rng: Rng,
  sides = 5,
  surface: Surface = 'plain',
): BufferGeometry {
  const dir = new Vector3().subVectors(b, a)
  const length = dir.length()
  const source = new CylinderGeometry(r2, r1, length, sides, 1)
  const tile = surface === 'plain' ? 1 : RECIPES[surface].tile
  // Jumlah ulangan keliling dibulatkan agar sambungan tekstur tidak terlihat.
  const around = Math.max(1, Math.round((Math.PI * (r1 + r2)) / tile)) * tile
  const uv = source.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * around, uv.getY(i) * length)
  const geo = source.toNonIndexed()
  source.dispose()
  geo.applyQuaternion(new Quaternion().setFromUnitVectors(UP, dir.normalize()))
  geo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
  const count = geo.getAttribute('position').count
  const colors = new Float32Array(count * 3)
  // Satu warna per batang supaya tidak belang kotak-kotak.
  color.set(hex).multiplyScalar(0.92 + rng() * 0.16)
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3)
  geo.setAttribute('color', new BufferAttribute(colors, 3))
  geo.clearGroups()
  geo.addGroup(0, count, SURFACES.indexOf(surface))
  return geo
}

/**
 * Rimbun dari helai daun kecil di dalam elipsoid. Tiap helai digambar dua sisi
 * dengan normal mengarah ke luar, sehingga pencahayaannya lembut.
 */
export function leaves(
  centre: Vector3,
  radius: [number, number, number],
  count: number,
  length: number,
  width: number,
  hex: number,
  rng: Rng,
): BufferGeometry {
  const position: number[] = []
  const normal: number[] = []
  const uvs: number[] = []
  const colors: number[] = []
  const n = new Vector3()
  const along = new Vector3()
  const side = new Vector3()
  const at = new Vector3()
  for (let i = 0; i < count; i++) {
    n.set(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize()
    const reach = 0.55 + rng() * 0.45
    at.set(n.x * radius[0], n.y * radius[1], n.z * radius[2]).multiplyScalar(reach).add(centre)
    n.y += 0.6
    n.normalize()
    along.set(rng() - 0.5, rng() - 0.8, rng() - 0.5).cross(n).normalize()
    side.crossVectors(n, along).multiplyScalar(width / 2)
    along.multiplyScalar((length * (0.75 + rng() * 0.5)) / 2)
    const base = at.clone().sub(along)
    const tip = at.clone().add(along)
    const left = at.clone().sub(side)
    const right = at.clone().add(side)
    color.set(hex).multiplyScalar(0.75 + rng() * 0.5)
    const corners = [[base, 0.5, 0], [right, 1, 0.5], [tip, 0.5, 1], [left, 0, 0.5]] as const
    for (const c of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) {
      const [p, u, v] = corners[c]!
      position.push(p.x, p.y, p.z)
      normal.push(n.x, n.y, n.z)
      uvs.push(u, v)
      colors.push(color.r, color.g, color.b)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  geo.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geo.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3))
  geo.addGroup(0, position.length / 3, SURFACES.indexOf('leaf'))
  return geo
}

/** Moves vertices by position-based noise; shared corners stay welded. */
export function roughen(geo: BufferGeometry, amount: number, seed = 1) {
  const pos = geo.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const n = (k: number) =>
      (Math.sin((x * 12.9 + y * 78.2 + z * 37.7 + k + seed) * 3.1) * 43.7) % 1
    pos.setXYZ(i, x + n(1) * amount, y + n(2) * amount, z + n(3) * amount)
  }
  return geo
}

export function zoneSurfaces(
  geo: BufferGeometry,
  pick: (x: number, y: number, z: number) => Surface,
): BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo.clone()
  const pos = g.getAttribute('position')
  const count = pos.count
  g.clearGroups()
  const buckets = new Map<number, number[]>()
  for (let i = 0; i < count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3
    const cy = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3
    const idx = Math.max(0, SURFACES.indexOf(pick(cx, cy, cz)))
    let arr = buckets.get(idx)
    if (!arr) { arr = []; buckets.set(idx, arr) }
    arr.push(i, i + 1, i + 2)
  }
  const newPos = new Float32Array(count * 3)
  const norm = g.getAttribute('normal')
  const newNorm = norm ? new Float32Array(count * 3) : null
  // UV diproyeksikan dari posisi (meter), jadi 1 ulangan = recipe.tile meter.
  const newUv = new Float32Array(count * 2)
  const a = new Vector3()
  const b = new Vector3()
  const c = new Vector3()
  let cursor = 0
  for (const [matIdx, indices] of [...buckets.entries()].sort((a, b) => a[0] - b[0])) {
    const start = cursor
    for (const v of indices) {
      newPos[cursor * 3] = pos.getX(v)
      newPos[cursor * 3 + 1] = pos.getY(v)
      newPos[cursor * 3 + 2] = pos.getZ(v)
      if (newNorm && norm) {
        newNorm[cursor * 3] = norm.getX(v)
        newNorm[cursor * 3 + 1] = norm.getY(v)
        newNorm[cursor * 3 + 2] = norm.getZ(v)
      }
      cursor++
    }
    for (let i = 0; i < indices.length; i += 3) {
      a.fromBufferAttribute(pos, indices[i]!)
      b.fromBufferAttribute(pos, indices[i + 1]!).sub(a)
      c.fromBufferAttribute(pos, indices[i + 2]!).sub(a)
      b.cross(c)
      const nx = Math.abs(b.x)
      const ny = Math.abs(b.y)
      const nz = Math.abs(b.z)
      const [s, t] = ny >= nx && ny >= nz ? [0, 2] : nx >= nz ? [2, 1] : [0, 1]
      for (let k = 0; k < 3; k++) {
        const v = indices[i + k]!
        newUv[(start + i + k) * 2] = pos.getComponent(v, s!)
        newUv[(start + i + k) * 2 + 1] = pos.getComponent(v, t!)
      }
    }
    g.addGroup(start, indices.length, matIdx)
  }
  g.setAttribute('position', new BufferAttribute(newPos, 3))
  if (newNorm) g.setAttribute('normal', new BufferAttribute(newNorm, 3))
  g.setAttribute('uv', new BufferAttribute(newUv, 2))
  return g
}
