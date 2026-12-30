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
    tile: 1.5, bump: 3, metal: 0,
    paint: (u, v) => {
      const n = fbm(u, v, 6)
      const k = crack(u, v, 4)
      const c = 185 + n * 70 + noise(u, v, 128) * 20 - k * 90
      return gray(c, n - k * 0.6, 0.78 + n * 0.2)
    },
  },
  plaster: {
    tile: 2.5, bump: 2, metal: 0,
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
    // Tegel kolonial bermotif wajik
    tile: 1.2, bump: 1.5, metal: 0,
    paint: (u, v) => {
      const x = (u * 4) % 1
      const y = (v * 4) % 1
      const grout = x < 0.025 || y < 0.025
      const n = fbm(u, v, 12)
      const k = crack(u, v, 3)
      if (grout) return gray(95 + n * 40, 0.15, 0.95)
      const d = Math.abs(x - 0.5) + Math.abs(y - 0.5)
      const base = d < 0.2 ? 130 : d < 0.34 ? 245 : 195
      return gray(base + n * 30 - k * 80, 0.8 - k * 0.5, 0.35 + n * 0.4)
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
    tile: 0.9, bump: 4, metal: 0,
    paint: (u, v) => {
      const ridge = 1 - Math.abs(noise(u, v, 16, 3) - 0.5) * 2
      const n = fbm(u, v, 24)
      const h = (1 - ridge * ridge) * 0.7 + n * 0.3
      return gray(130 + h * 110, h, 0.93)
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
    texture.anisotropy = 4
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

/** A tapered cylinder running between two points. */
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
  const geo = new CylinderGeometry(r2, r1, dir.length(), sides, 1)
  const q = new Quaternion().setFromUnitVectors(UP, dir.clone().normalize())
  const e = new Euler().setFromQuaternion(q)
  const mid = new Vector3().addVectors(a, b).multiplyScalar(0.5)
  return part(geo, hex, { p: mid.toArray(), r: [e.x, e.y, e.z] }, 0.1, rng, surface)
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
  const uv = g.getAttribute('uv')
  const newNorm = norm ? new Float32Array(count * 3) : null
  const newUv = uv ? new Float32Array(count * 2) : null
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
      if (newUv && uv) {
        newUv[cursor * 2] = uv.getX(v)
        newUv[cursor * 2 + 1] = uv.getY(v)
      }
      cursor++
    }
    g.addGroup(start, indices.length, matIdx)
  }
  g.setAttribute('position', new BufferAttribute(newPos, 3))
  if (newNorm) g.setAttribute('normal', new BufferAttribute(newNorm, 3))
  if (newUv) g.setAttribute('uv', new BufferAttribute(newUv, 2))
  return g
}
